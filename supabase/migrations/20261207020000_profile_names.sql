-- Don't guess a display name from the email address.
-- A guessed name ("noe.travels") looks real, so nobody fixes it and it ends up
-- on shared pages. Email sign-ups now start with no name, which the app can
-- notice and ask for. Google sign-ups still get their real name and photo.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), ''),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

-- Clear names that the old trigger made from an email address.
update public.profiles p
set display_name = null
from auth.users u
where u.id = p.id
  and p.display_name = split_part(u.email, '@', 1)
  and coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '') = '';
