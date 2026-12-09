-- Excursions: you leave a base stop and come back to it, for a day or several
-- (Cuenca → Ingapirca → Gualaceo → Chordeleg → Cuenca). The base is one stop; the places
-- of the excursion are stops that point to their excursion.

create table public.excursions (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  base_stop_id uuid not null,
  left_on      date,
  back_on      date,
  name         text check (char_length(name) <= 120),
  created_at   timestamptz not null default now(),
  check (back_on is null or left_on is null or back_on >= left_on),
  unique (id, trip_id),
  -- The base is a stop of the same trip. Checked at the end of the save, so a new base
  -- stop can be saved in the same call.
  foreign key (base_stop_id, trip_id) references public.stops (id, trip_id)
    on delete cascade deferrable initially deferred
);
create index excursions_trip_idx on public.excursions (trip_id);

alter table public.stops add column excursion_id uuid;
alter table public.stops add constraint stops_excursion_same_trip
  foreign key (excursion_id, trip_id) references public.excursions (id, trip_id)
  on delete set null (excursion_id) deferrable initially deferred;
create index stops_excursion_idx on public.stops (excursion_id) where excursion_id is not null;

alter table public.excursions enable row level security;
create policy "read excursions of visible trips" on public.excursions
  for select using (exists (
    select 1 from public.trips t
    where t.id = trip_id and (t.is_public or t.user_id = (select auth.uid()))));
create policy "write excursions of own trips" on public.excursions
  for all using (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

grant select on public.excursions to anon, authenticated;
grant insert, update, delete on public.excursions to authenticated;

-- save_trip now takes the excursions too. Each stop may carry "excursion_id", the id of an
-- excursion in p_excursions (ids are made in the browser, so new ones can be linked).
drop function public.save_trip(jsonb, jsonb);

create function public.save_trip(p_trip jsonb, p_stops jsonb, p_excursions jsonb default '[]'::jsonb)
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

  -- A stop merged into another (the second Cuenca, once its trip became an excursion from
  -- the first) hands its photos over before it goes.
  update public.photos p
  set stop_id = (p_trip -> 'merge' ->> p.stop_id::text)::uuid
  where p.trip_id = v_id
    and p.stop_id is not null
    and (p_trip -> 'merge') ? p.stop_id::text
    and exists (select 1 from public.stops s
                where s.trip_id = v_id and s.id = (p_trip -> 'merge' ->> p.stop_id::text)::uuid);

  -- replace the stop list: keep ids that are still present, drop the rest
  delete from public.stops s
  where s.trip_id = v_id
    and s.id not in (
      select (e ->> 'id')::uuid from jsonb_array_elements(p_stops) e
      where nullif(e ->> 'id', '') is not null);

  insert into public.excursions (id, trip_id, base_stop_id, left_on, back_on, name)
  select
    (x ->> 'id')::uuid,
    v_id,
    (x ->> 'base_stop_id')::uuid,
    nullif(x ->> 'left_on', '')::date,
    nullif(x ->> 'back_on', '')::date,
    nullif(x ->> 'name', '')
  from jsonb_array_elements(p_excursions) x
  on conflict (id) do update set
    base_stop_id = excluded.base_stop_id,
    left_on      = excluded.left_on,
    back_on      = excluded.back_on,
    name         = excluded.name
  where public.excursions.trip_id = v_id; -- never move another trip's excursion

  insert into public.stops (id, trip_id, position, place_name, region, country, country_code, lat, lng,
                            arrived_on, departed_on, notes, excursion_id)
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
    nullif(e ->> 'notes', ''),
    nullif(e ->> 'excursion_id', '')::uuid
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
    notes        = excluded.notes,
    excursion_id = excluded.excursion_id
  where public.stops.trip_id = v_id; -- never move another trip's stop

  -- excursions no longer sent, or left without places
  delete from public.excursions x
  where x.trip_id = v_id
    and (x.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p_excursions) e)
         or not exists (select 1 from public.stops s where s.excursion_id = x.id));

  -- no excursions inside excursions: a base is never itself a place of an excursion
  if exists (select 1 from public.excursions x
             join public.stops s on s.id = x.base_stop_id
             where x.trip_id = v_id and s.excursion_id is not null) then
    raise exception 'excursion inside an excursion' using errcode = '22023';
  end if;

  return v_id;
end;
$$;

revoke execute on function public.save_trip(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_trip(jsonb, jsonb, jsonb) to authenticated;
