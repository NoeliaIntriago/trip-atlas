-- Home: where trips start and end, so a trip to one place still counts the way there and back.

-- 1. One home per person. Its own table, because profiles can be read by anyone
--    (for public profiles later) and a home must never be. Only you can see or change yours.
create table public.homes (
  user_id    uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (length(name) between 1 and 200),
  lat        double precision not null check (lat between -90 and 90),
  lng        double precision not null check (lng between -180 and 180),
  updated_at timestamptz not null default now()
);
alter table public.homes enable row level security;
create policy "own home only" on public.homes
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Signed-in people only; visitors get no access at all.
grant select, insert, update, delete on public.homes to authenticated;

-- 2. Each trip says whether it left from home and came back (most do).
alter table public.trips add column from_home boolean not null default true;

-- 3. save_trip stores it.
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
    insert into public.trips (title, slug, description, start_date, end_date, is_public, from_home)
    values (
      p_trip ->> 'title', v_slug, nullif(p_trip ->> 'description', ''),
      nullif(p_trip ->> 'start_date', '')::date, nullif(p_trip ->> 'end_date', '')::date,
      coalesce((p_trip ->> 'is_public')::boolean, false),
      coalesce((p_trip ->> 'from_home')::boolean, true))
    returning id into v_id;
  else
    update public.trips set
      title       = p_trip ->> 'title',
      slug        = v_slug,
      description = nullif(p_trip ->> 'description', ''),
      start_date  = nullif(p_trip ->> 'start_date', '')::date,
      end_date    = nullif(p_trip ->> 'end_date', '')::date,
      is_public   = coalesce((p_trip ->> 'is_public')::boolean, false),
      from_home   = coalesce((p_trip ->> 'from_home')::boolean, true)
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
