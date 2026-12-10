-- Sharing by link: a trip stays private, and anyone with its secret link can see it.
-- The link is /v/<share_token>; a new token turns the old link off, no token means not shared.
-- ("Público", listed on a public profile, stays in is_public for later.)

alter table public.trips add column share_token text check (share_token is null or char_length(share_token) between 16 and 64);
create unique index trips_share_token_key on public.trips (share_token) where share_token is not null;

-- Trips made "public" so far were really shared by link: give each a secret link instead.
update public.trips
set share_token = replace(gen_random_uuid()::text, '-', ''), is_public = false
where is_public;

-- The whole trip for one secret link, readable by anyone who has it (signed in or not).
-- Only what the shared page shows: never the owner's home, never where a photo was taken.
create function public.get_shared_trip(p_token text)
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
    'owner', (
      select jsonb_build_object('username', pr.username, 'display_name', pr.display_name, 'units', pr.units)
      from public.profiles pr where pr.id = t.user_id))
  from public.trips t
  where char_length(coalesce(p_token, '')) >= 16 and t.share_token = p_token
$$;

revoke execute on function public.get_shared_trip(text) from public;
grant execute on function public.get_shared_trip(text) to anon, authenticated;
