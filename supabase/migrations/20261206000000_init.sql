-- Trip Atlas: initial schema
-- profiles, trips, stops (the roadmap), photos (filled in by phase 2)
-- Every table has row-level security: you can change only your own data,
-- and anyone can read a trip marked public.

-- On Supabase these land in the "extensions" schema, which is on the search path.
create extension if not exists postgis with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text check (char_length(display_name) <= 80),
  avatar_url   text,
  created_at   timestamptz not null default now()
);

-- create a profile row whenever someone signs up
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- trips
create table public.trips (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 120),
  slug           text not null,
  description    text check (char_length(description) <= 2000),
  start_date     date,
  end_date       date,
  is_public      boolean not null default false,
  cover_photo_id uuid, -- FK added after photos exists
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, slug),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index trips_user_start_idx on public.trips (user_id, start_date);

-- ---------------------------------------------------------------- stops
-- A trip is a route: Lima -> Cusco -> Machu Picchu. position orders them.
create table public.stops (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  position     int not null check (position >= 0),
  place_name   text not null check (char_length(place_name) between 1 and 160),
  region       text,
  country      text,
  country_code char(2),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  location     geography(Point, 4326)
               generated always as (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored,
  arrived_on   date,
  notes        text check (char_length(notes) <= 2000),
  unique (trip_id, position) deferrable initially deferred
);
create index stops_trip_idx on public.stops (trip_id);
create index stops_location_idx on public.stops using gist (location);

-- ---------------------------------------------------------------- photos
create table public.photos (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  stop_id     uuid references public.stops (id) on delete set null,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  storage_key text not null,          -- R2 object key of the display-size image
  thumb_key   text,                   -- R2 object key of the thumbnail
  taken_at    timestamptz,            -- from EXIF
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  width       int,
  height      int,
  caption     text check (char_length(caption) <= 500),
  created_at  timestamptz not null default now()
);
create index photos_trip_idx on public.photos (trip_id, taken_at);

alter table public.trips
  add constraint trips_cover_photo_fk
  foreign key (cover_photo_id) references public.photos (id) on delete set null;

-- ---------------------------------------------------------------- updated_at
create function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger trips_touch before update on public.trips
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.trips    enable row level security;
alter table public.stops    enable row level security;
alter table public.photos   enable row level security;

create policy "profiles are readable" on public.profiles
  for select using (true);
create policy "update own profile" on public.profiles
  for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read own or public trips" on public.trips
  for select using (is_public or user_id = (select auth.uid()));
create policy "insert own trips" on public.trips
  for insert with check (user_id = (select auth.uid()));
create policy "update own trips" on public.trips
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own trips" on public.trips
  for delete using (user_id = (select auth.uid()));

-- stops and photos follow their trip
create policy "read stops of visible trips" on public.stops
  for select using (exists (
    select 1 from public.trips t
    where t.id = trip_id and (t.is_public or t.user_id = (select auth.uid()))));
create policy "write stops of own trips" on public.stops
  for all using (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

create policy "read photos of visible trips" on public.photos
  for select using (exists (
    select 1 from public.trips t
    where t.id = trip_id and (t.is_public or t.user_id = (select auth.uid()))));
create policy "write photos of own trips" on public.photos
  for all using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

-- ---------------------------------------------------------------- save_trip
-- Saves a trip and its whole list of stops in one transaction.
-- Runs as the caller (security invoker), so the policies above still apply.
create function public.slugify(value text)
returns text language sql stable
set search_path = public, extensions
as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(
    lower(unaccent(value)), '[^a-z0-9]+', '-', 'g')), ''), 'trip');
$$;

create function public.save_trip(p_trip jsonb, p_stops jsonb)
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

  insert into public.stops (id, trip_id, position, place_name, region, country, country_code, lat, lng, arrived_on, notes)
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
    notes        = excluded.notes
  where public.stops.trip_id = v_id; -- never move another trip's stop

  return v_id;
end;
$$;

revoke execute on function public.save_trip(jsonb, jsonb) from public, anon;
grant execute on function public.save_trip(jsonb, jsonb) to authenticated;
