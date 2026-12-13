-- Profiles were readable by anyone ("using (true)"), so anyone with the publishable key could list
-- every username, name, avatar and unit setting. Now you can read your own profile, and the
-- profile of someone with a public trip (its page shows their name). Secret links don't need this:
-- get_shared_trip() and username_available() run as their owner and read profiles themselves.
drop policy "profiles are readable" on public.profiles;

create policy "read own profile or owners of public trips" on public.profiles
  for select using (
    id = (select auth.uid())
    or exists (select 1 from public.trips t where t.user_id = profiles.id and t.is_public)
  );
