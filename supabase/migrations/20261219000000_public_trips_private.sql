-- Public trips ("is_public") were readable row by row through the API, by anyone with the
-- publishable key: the trip's share_token (its secret link), and each photo's lat/lng (where it
-- was taken). Now trips, stops, excursions and photos are readable only by their owner, and the
-- public trip page reads through get_public_trip(), which returns only what that page shows,
-- the same way get_shared_trip() does for secret links.

drop policy "read own or public trips" on public.trips;
create policy "read own trips" on public.trips
  for select using (user_id = (select auth.uid()));

drop policy "read stops of visible trips" on public.stops;
create policy "read stops of own trips" on public.stops
  for select using (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

drop policy "read excursions of visible trips" on public.excursions;
create policy "read excursions of own trips" on public.excursions
  for select using (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

drop policy "read photos of visible trips" on public.photos;
create policy "read photos of own trips" on public.photos
  for select using (exists (
    select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

-- Profiles: only your own. The public trip page gets its owner's name from get_public_trip().
drop policy "read own profile or owners of public trips" on public.profiles;
create policy "read own profile" on public.profiles
  for select using (id = (select auth.uid()));

-- One public trip by its owner's username and its slug, readable by anyone (signed in or not).
-- Only what the public page shows: never the secret link, the owner's home, or where a photo was taken.
create function public.get_public_trip(p_username text, p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'trip', to_jsonb(t) - 'share_token',
    'stops', (
      select coalesce(jsonb_agg(to_jsonb(s) - 'location' order by s.position), '[]'::jsonb)
      from public.stops s where s.trip_id = t.id),
    'excursions', (
      select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb)
      from public.excursions x where x.trip_id = t.id),
    'photos', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'stop_id', p.stop_id, 'taken_at', p.taken_at, 'width', p.width, 'height', p.height,
        'storage_key', p.storage_key, 'thumb_key', p.thumb_key, 'created_at', p.created_at)), '[]'::jsonb)
      from public.photos p where p.trip_id = t.id),
    'owner', jsonb_build_object('username', pr.username, 'display_name', pr.display_name, 'units', pr.units))
  from public.trips t
  join public.profiles pr on pr.id = t.user_id
  where t.is_public and pr.username = p_username and t.slug = p_slug
$$;

revoke execute on function public.get_public_trip(text, text) from public;
grant execute on function public.get_public_trip(text, text) to anon, authenticated;
