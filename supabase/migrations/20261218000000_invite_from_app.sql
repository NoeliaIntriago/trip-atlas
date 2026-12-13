-- Invite people from Ajustes. Until now an invite was a row added by hand in the Supabase dashboard.
-- Now any signed-in person can invite up to 5 emails. The invites table stays closed to the API:
-- these functions run as their owner and only show you the invites you sent yourself.
-- Rows added in the dashboard have no invited_by and don't count towards anyone's limit.

alter table public.invites
  add column invited_by uuid references public.profiles (id) on delete set null;

create index invites_invited_by on public.invites (invited_by);

-- Adds an email to the invite list. Returns 'invited', or 'already' if it was on the list
-- (invited by anyone) or already has an account; who invited them stays private.
create function public.invite_person(p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := lower(trim(p_email));
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'invalid email' using errcode = '22023', hint = 'trip_atlas_invalid_email';
  end if;

  if exists (select 1 from public.invites where email = v_email)
     or exists (select 1 from auth.users where lower(email) = v_email) then
    return 'already';
  end if;

  -- One at a time per person, so two quick clicks can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtext('invite:' || v_uid::text));
  if (select count(*) from public.invites where invited_by = v_uid) >= 5 then
    raise exception 'invite limit reached' using errcode = '54000', hint = 'trip_atlas_invite_limit';
  end if;

  insert into public.invites (email, invited_by) values (v_email, v_uid)
  on conflict (email) do nothing;
  return 'invited';
end;
$$;

-- The invites you sent, newest first, and whether each person has made their account yet.
create function public.my_invites()
returns table (email text, created_at timestamptz, joined boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select i.email, i.created_at, exists (select 1 from auth.users u where lower(u.email) = i.email)
  from public.invites i
  where i.invited_by = auth.uid()
  order by i.created_at desc;
$$;

-- Takes back an invite you sent, as long as they haven't made an account (removing the row
-- then would change nothing and free a slot for free). Returns true if one was removed.
create function public.cancel_invite(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  delete from public.invites i
  where i.email = lower(trim(p_email))
    and i.invited_by = auth.uid()
    and not exists (select 1 from auth.users u where lower(u.email) = i.email);
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke execute on function public.invite_person(text) from public, anon;
revoke execute on function public.my_invites() from public, anon;
revoke execute on function public.cancel_invite(text) from public, anon;
grant execute on function public.invite_person(text) to authenticated;
grant execute on function public.my_invites() to authenticated;
grant execute on function public.cancel_invite(text) to authenticated;
