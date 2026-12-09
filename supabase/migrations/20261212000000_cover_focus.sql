-- Which point of the cover photo stays in view in the trip header (a wide strip),
-- as percentages from the left and the top. 50/50 is the centre.
alter table public.trips
  add column cover_x smallint not null default 50 check (cover_x between 0 and 100),
  add column cover_y smallint not null default 50 check (cover_y between 0 and 100);
