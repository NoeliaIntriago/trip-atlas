-- A fingerprint (SHA-256) of the original photo file, so the same photo isn't added
-- to a trip twice. Photos uploaded before this have none and aren't checked.
alter table public.photos add column source_hash text check (source_hash ~ '^[0-9a-f]{64}$');
create unique index photos_trip_source_hash_key on public.photos (trip_id, source_hash);
