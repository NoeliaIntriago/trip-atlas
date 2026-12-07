-- New Supabase projects don't expose tables to the API automatically:
-- each table needs explicit grants. Row-level security (init migration)
-- still decides which rows each person can read or change.

grant usage on schema public to anon, authenticated;

-- signed-out visitors can read public trips (phase 4 public pages)
grant select on public.profiles, public.trips, public.stops, public.photos to anon;

grant select on public.profiles, public.trips, public.stops, public.photos to authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;
grant insert, update, delete on public.trips, public.stops, public.photos to authenticated;

grant execute on function public.slugify(text) to authenticated;
