-- "Por visitar": places you want to go. Only their owner can see or change them.
-- "Planear este viaje" opens the editor with the place as the first stop; saving that trip
-- removes the place from the list (the app deletes it after the trip is saved).
create table public.wishes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  place_name   text not null check (char_length(place_name) between 1 and 160),
  region       text,
  country      text,
  country_code char(2),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  note         text check (char_length(note) <= 280),
  created_at   timestamptz not null default now()
);
create index wishes_user_idx on public.wishes (user_id, created_at);

alter table public.wishes enable row level security;
create policy "read own wishes" on public.wishes
  for select using (user_id = (select auth.uid()));
create policy "insert own wishes" on public.wishes
  for insert with check (user_id = (select auth.uid()));
create policy "update own wishes" on public.wishes
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own wishes" on public.wishes
  for delete using (user_id = (select auth.uid()));

-- Nothing for anon. Signed-in users may change only the note of a wish once it exists.
grant select, insert, delete on public.wishes to authenticated;
grant update (note) on public.wishes to authenticated;
