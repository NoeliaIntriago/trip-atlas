-- Minimal stand-in for what Supabase provides, so migrations can be tested on plain Postgres.
-- Not for production: Supabase already has all of this.
create schema if not exists extensions;
create schema auth;
create role anon nologin; create role authenticated nologin;
grant usage on schema public, extensions to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
alter database postgres set search_path = "$user", public, extensions;
