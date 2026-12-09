-- Phase 3: photos stored in Cloudflare R2. The table exists since the first migration;
-- this adds what uploads need. The table is still empty, so the type change is safe.

-- The clock time where the photo was taken, as the camera wrote it (EXIF has no time zone
-- most of the time). Used to place photos on the day's stop, not as an exact instant.
alter table public.photos alter column taken_at type timestamp;
comment on column public.photos.taken_at is 'Local clock time where the photo was taken (from EXIF), no time zone.';

-- Size in R2 of the display image and thumbnail together, for the per-person limit.
alter table public.photos add column bytes bigint not null default 0 check (bytes >= 0);

-- Object keys always live under the owner's and trip's folder: u/<user>/<trip>/...
-- Without this, someone could save a row pointing at another person's photo and
-- get a link to it, since links are made for any row they can read.
alter table public.photos add constraint photos_keys_in_own_folder check (
  storage_key like 'u/' || user_id::text || '/' || trip_id::text || '/%'
  and (thumb_key is null or thumb_key like 'u/' || user_id::text || '/' || trip_id::text || '/%')
);

-- A photo's stop must belong to the same trip. Deleting the stop leaves the photo
-- on the trip with no stop.
alter table public.stops add constraint stops_id_trip_key unique (id, trip_id);
alter table public.photos drop constraint photos_stop_id_fkey;
alter table public.photos add constraint photos_stop_same_trip
  foreign key (stop_id, trip_id) references public.stops (id, trip_id) on delete set null (stop_id);
create index photos_stop_idx on public.photos (stop_id);

-- The cover must be one of the trip's own photos.
alter table public.photos add constraint photos_id_trip_key unique (id, trip_id);
alter table public.trips drop constraint trips_cover_photo_fk;
alter table public.trips add constraint trips_cover_photo_fk
  foreign key (cover_photo_id, id) references public.photos (id, trip_id) on delete set null (cover_photo_id);

-- Bytes the signed-in person's photos take up.
create function public.photo_bytes_used()
returns bigint
language sql stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(bytes), 0)::bigint from public.photos where user_id = (select auth.uid());
$$;
revoke execute on function public.photo_bytes_used() from public, anon;
grant execute on function public.photo_bytes_used() to authenticated;
