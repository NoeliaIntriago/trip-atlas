-- Favourite trips: a star on the postcard and the trip page, and a "Favoritos" filter on the atlas.
alter table public.trips add column is_favorite boolean not null default false;
