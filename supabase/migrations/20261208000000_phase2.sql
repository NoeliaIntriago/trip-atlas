-- Phase 2: departure dates, profile setup, invite-only sign-up.

-- 1. Each stop gets a departure date next to its arrival date.
alter table public.stops
  add column departed_on date,
  add constraint stops_departed_after_arrived
    check (departed_on is null or arrived_on is null or departed_on >= arrived_on);

-- 2. Profile setup: distance units, and when the person finished (or skipped)
--    the "Completa tu perfil" step, so it is shown only once.
alter table public.profiles
  add column units text not null default 'km' check (units in ('km', 'mi')),
  add column onboarded_at timestamptz;

-- People who already have an account have used the app: don't send them through setup.
update public.profiles set onboarded_at = now() where onboarded_at is null;

grant update (units, onboarded_at) on public.profiles to authenticated;

-- 3. Invite-only sign-up. Only emails in this list can create an account.
--    Add a row in Supabase (Table Editor → invites) to invite someone.
--    Existing accounts are not affected.
create table public.invites (
  email      text primary key check (email = lower(email) and position('@' in email) > 1),
  note       text,
  created_at timestamptz not null default now()
);
-- No policies and no grants: the list can't be read or changed through the app's API,
-- only from the Supabase dashboard.
alter table public.invites enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.invites where email = lower(new.email)) then
    raise exception 'not invited' using errcode = '42501', hint = 'trip_atlas_not_invited';
  end if;
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), ''),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

-- 4. save_trip stores the departure date too.
create or replace function public.save_trip(p_trip jsonb, p_stops jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id   uuid := nullif(p_trip ->> 'id', '')::uuid;
  v_uid  uuid := auth.uid();
  v_slug text;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  v_slug := public.slugify(p_trip ->> 'title');
  if exists (select 1 from public.trips
             where user_id = v_uid and slug = v_slug and id is distinct from v_id) then
    v_slug := v_slug || '-' || substr(md5(random()::text), 1, 5);
  end if;

  if v_id is null then
    insert into public.trips (title, slug, description, start_date, end_date, is_public)
    values (
      p_trip ->> 'title', v_slug, nullif(p_trip ->> 'description', ''),
      nullif(p_trip ->> 'start_date', '')::date, nullif(p_trip ->> 'end_date', '')::date,
      coalesce((p_trip ->> 'is_public')::boolean, false))
    returning id into v_id;
  else
    update public.trips set
      title       = p_trip ->> 'title',
      slug        = v_slug,
      description = nullif(p_trip ->> 'description', ''),
      start_date  = nullif(p_trip ->> 'start_date', '')::date,
      end_date    = nullif(p_trip ->> 'end_date', '')::date,
      is_public   = coalesce((p_trip ->> 'is_public')::boolean, false)
    where id = v_id and user_id = v_uid;
    if not found then
      raise exception 'trip not found' using errcode = 'P0002';
    end if;
  end if;

  -- replace the stop list: keep ids that are still present, drop the rest
  delete from public.stops s
  where s.trip_id = v_id
    and s.id not in (
      select (e ->> 'id')::uuid from jsonb_array_elements(p_stops) e
      where nullif(e ->> 'id', '') is not null);

  insert into public.stops (id, trip_id, position, place_name, region, country, country_code, lat, lng,
                            arrived_on, departed_on, notes)
  select
    coalesce(nullif(e ->> 'id', '')::uuid, gen_random_uuid()),
    v_id,
    (ord - 1)::int,
    e ->> 'place_name',
    nullif(e ->> 'region', ''),
    nullif(e ->> 'country', ''),
    upper(nullif(e ->> 'country_code', '')),
    (e ->> 'lat')::double precision,
    (e ->> 'lng')::double precision,
    nullif(e ->> 'arrived_on', '')::date,
    nullif(e ->> 'departed_on', '')::date,
    nullif(e ->> 'notes', '')
  from jsonb_array_elements(p_stops) with ordinality as x(e, ord)
  on conflict (id) do update set
    position     = excluded.position,
    place_name   = excluded.place_name,
    region       = excluded.region,
    country      = excluded.country,
    country_code = excluded.country_code,
    lat          = excluded.lat,
    lng          = excluded.lng,
    arrived_on   = excluded.arrived_on,
    departed_on  = excluded.departed_on,
    notes        = excluded.notes
  where public.stops.trip_id = v_id; -- never move another trip's stop

  return v_id;
end;
$$;

-- 5. Is a username free? Callable by signed-in people; reveals only yes/no.
create function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_username ~ '^[a-z0-9_]{3,30}$'
     and not exists (select 1 from public.profiles
                     where username = p_username and id is distinct from auth.uid());
$$;
revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
