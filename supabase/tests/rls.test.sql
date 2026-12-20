-- Checks save_trip and the access rules. Fails (non-zero exit) on the first broken expectation.
\set ON_ERROR_STOP on
set search_path = "$user", public, extensions;

-- sign-up is invite-only
insert into public.invites (email) values ('ana@example.com'), ('bo@example.com');
do $$
begin
  begin
    insert into auth.users (id, email) values ('33333333-3333-3333-3333-333333333333', 'Stranger@Example.com');
    assert false, 'uninvited sign-up must fail';
  exception when insufficient_privilege then null;
  end;
  assert not exists (select 1 from public.profiles where id = '33333333-3333-3333-3333-333333333333'), 'no profile for stranger';
  raise notice 'invite checks passed';
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.com', '{"full_name":"Ana"}'),
  ('22222222-2222-2222-2222-222222222222', 'Bo@Example.com', '{}');

-- email sign-ups get no guessed name; Google sign-ups keep theirs
do $$
begin
  assert (select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111') = 'Ana', 'google name kept';
  assert (select display_name from public.profiles where id = '22222222-2222-2222-2222-222222222222') is null, 'no name guessed from email';
  raise notice 'profile name checks passed';
end $$;

do $$
declare v_id uuid; v_lima uuid; v_cusco uuid; n int; r text;
begin
  assert (select count(*) from public.profiles) = 2, 'profile per user';

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

  v_id := public.save_trip('{"title":"Perú: Andes & Amazon"}',
    '[{"place_name":"Lima","lat":-12.05,"lng":-77.04},{"place_name":"Cusco","lat":-13.53,"lng":-71.97}]');
  assert (select slug from public.trips where id = v_id) = 'peru-andes-amazon', 'slug';

  select id into v_lima from public.stops where place_name = 'Lima';
  select id into v_cusco from public.stops where place_name = 'Cusco';
  perform public.save_trip(jsonb_build_object('id', v_id, 'title', 'Perú: Andes & Amazon', 'is_public', true),
    jsonb_build_array(
      jsonb_build_object('id', v_cusco, 'place_name', 'Cusco', 'lat', -13.53, 'lng', -71.97),
      jsonb_build_object('place_name', 'Machu Picchu', 'lat', -13.16, 'lng', -72.54),
      jsonb_build_object('id', v_lima, 'place_name', 'Lima', 'lat', -12.05, 'lng', -77.04)));
  select string_agg(place_name, '>' order by position) into r from public.stops where trip_id = v_id;
  assert r = 'Cusco>Machu Picchu>Lima', 'reorder: ' || r;
  assert exists (select 1 from public.stops where id = v_lima and position = 2), 'stop ids kept';

  -- departure dates are saved, and can't be before the arrival
  perform public.save_trip(jsonb_build_object('id', v_id, 'title', 'Perú: Andes & Amazon', 'is_public', true),
    jsonb_build_array(jsonb_build_object('id', v_lima, 'place_name', 'Lima', 'lat', -12.05, 'lng', -77.04,
      'arrived_on', '2026-03-18', 'departed_on', '2026-03-20')));
  assert (select departed_on from public.stops where id = v_lima) = '2026-03-20', 'departure saved';
  begin
    perform public.save_trip(jsonb_build_object('id', v_id, 'title', 'Perú: Andes & Amazon', 'is_public', true),
      jsonb_build_array(jsonb_build_object('id', v_lima, 'place_name', 'Lima', 'lat', -12.05, 'lng', -77.04,
        'arrived_on', '2026-03-18', 'departed_on', '2026-03-10')));
    assert false, 'departure before arrival must fail';
  exception when check_violation then null;
  end;

  -- profile setup and usernames
  update public.profiles set username = 'ana', units = 'mi', onboarded_at = now()
  where id = '11111111-1111-1111-1111-111111111111';
  assert public.username_available('ana'), 'own username counts as available';
  assert not public.username_available('No Way'), 'bad format is not available';

  perform public.save_trip('{"title":"Perú: Andes & Amazon"}', '[{"place_name":"Lima","lat":-12,"lng":-77}]');
  assert (select count(distinct slug) from public.trips) = 2, 'unique slugs';

  -- another user: can't read ana's trips row by row, even a public one, and changes nothing
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  assert not public.username_available('ana'), 'someone else''s username is taken';
  begin
    perform count(*) from public.invites;
    assert false, 'invites must not be readable through the API';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.trips) = 0, 'bo cannot read ana''s trips, public or not';
  assert (select count(*) from public.stops where trip_id = v_id) = 0, 'nor their stops';
  assert (public.get_public_trip('ana', 'peru-andes-amazon') ->> 'trip') is not null, 'bo opens the public trip page';
  update public.trips set title = 'hacked';
  get diagnostics n = row_count;
  assert n = 0, 'bo cannot update';
  begin
    perform public.save_trip(jsonb_build_object('id', v_id, 'title', 'hacked'), '[]');
    assert false, 'bo cannot save_trip on ana''s trip';
  exception when sqlstate 'P0002' then null;
  end;

  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  delete from public.trips where id = v_id;
  assert (select count(*) from public.stops where trip_id = v_id) = 0, 'stops cascade';
  raise notice 'all database checks passed';
end $$;

-- signed-out visitors: read nothing row by row, can't write
do $$
begin
  set local role anon;
  assert (select count(*) from public.trips) = 0, 'anon reads no trips';
  begin
    insert into public.trips (title, slug) values ('x', 'x');
    assert false, 'anon cannot insert';
  exception when insufficient_privilege then null;
  end;
  raise notice 'anon checks passed';
end $$;

-- homes: only the owner can see or change theirs; visitors can't touch the table
do $$
declare n int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  insert into public.homes (name, lat, lng) values ('Guayaquil', -2.19, -79.89);
  assert (select count(*) from public.homes) = 1, 'ana sees her home';
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  assert (select count(*) from public.homes) = 0, 'bo cannot see ana''s home';
  update public.homes set name = 'x';
  get diagnostics n = row_count;
  assert n = 0, 'bo cannot change ana''s home';
  begin
    insert into public.homes (user_id, name, lat, lng) values ('11111111-1111-1111-1111-111111111111', 'x', 0, 0);
    assert false, 'bo cannot write a home for ana';
  exception when insufficient_privilege or unique_violation then null;
  end;
  raise notice 'home checks passed';
end $$;

do $$
begin
  set local role anon;
  begin
    perform count(*) from public.homes;
    assert false, 'anon cannot read homes';
  exception when insufficient_privilege then null;
  end;
  raise notice 'anon home checks passed';
end $$;

-- save_trip keeps "left from home": true unless told otherwise
do $$
declare v_id uuid;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  v_id := public.save_trip('{"title":"Playa"}', '[]');
  assert (select from_home from public.trips where id = v_id), 'from_home defaults to true';
  perform public.save_trip(jsonb_build_object('id', v_id, 'title', 'Playa', 'from_home', false), '[]');
  assert not (select from_home from public.trips where id = v_id), 'from_home can be turned off';
  raise notice 'from_home checks passed';
end $$;

-- photos: keys stay in the owner's folder, stops and covers stay within the trip, usage counts bytes
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  bo uuid := '22222222-2222-2222-2222-222222222222';
  t1 uuid; t2 uuid; tb uuid; s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); p uuid := gen_random_uuid();
  n int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', bo::text, true);
  tb := public.save_trip('{"title":"Bo"}', '[]');
  insert into public.photos (trip_id, storage_key, bytes) values (tb, 'u/' || bo || '/' || tb || '/b.jpg', 100);

  perform set_config('request.jwt.claim.sub', ana::text, true);
  t1 := public.save_trip('{"title":"Uno"}', jsonb_build_array(jsonb_build_object('id', s1, 'place_name', 'Lima', 'lat', -12, 'lng', -77)));
  t2 := public.save_trip('{"title":"Dos"}', jsonb_build_array(jsonb_build_object('id', s2, 'place_name', 'Cusco', 'lat', -13, 'lng', -72)));

  insert into public.photos (id, trip_id, stop_id, storage_key, thumb_key, bytes)
    values (p, t1, s1, 'u/' || ana || '/' || t1 || '/p.jpg', 'u/' || ana || '/' || t1 || '/p-t.jpg', 1000);
  assert public.photo_bytes_used() = 1000, 'usage counts only my photos';

  begin
    insert into public.photos (trip_id, storage_key) values (t1, 'u/' || bo || '/' || tb || '/b.jpg');
    assert false, 'cannot point a photo at someone else''s file';
  exception when check_violation then null;
  end;
  begin
    insert into public.photos (trip_id, storage_key) values (t1, 'u/' || ana || '/' || t2 || '/x.jpg');
    assert false, 'key must be in this trip''s folder';
  exception when check_violation then null;
  end;
  begin
    update public.photos set stop_id = s2 where id = p;
    assert false, 'a photo cannot go on another trip''s stop';
  exception when foreign_key_violation then null;
  end;
  begin
    update public.trips set cover_photo_id = p where id = t2;
    assert false, 'the cover must be one of the trip''s photos';
  exception when foreign_key_violation then null;
  end;
  update public.trips set cover_photo_id = p where id = t1;

  -- removing the stop keeps the photo, with no stop
  perform public.save_trip(jsonb_build_object('id', t1, 'title', 'Uno'), '[]');
  assert (select stop_id from public.photos where id = p) is null, 'photo stays when its stop goes';
  assert (select trip_id from public.photos where id = p) = t1, 'photo keeps its trip';

  -- bo can't read or touch ana's private photo
  perform set_config('request.jwt.claim.sub', bo::text, true);
  assert (select count(*) from public.photos where id = p) = 0, 'bo cannot see ana''s private photo';
  delete from public.photos where id = p;
  get diagnostics n = row_count;
  assert n = 0, 'bo cannot delete ana''s photo';

  -- deleting the trip takes its photos (and clears the cover first)
  perform set_config('request.jwt.claim.sub', ana::text, true);
  delete from public.trips where id = t1;
  assert (select count(*) from public.photos where id = p) = 0, 'photos go with their trip';
  raise notice 'photo checks passed';
end $$;

-- the same photo can't be added to a trip twice (older photos without a fingerprint are fine)
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  t uuid;
  h text := repeat('ab', 32);
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  t := public.save_trip('{"title":"Fotos"}', '[]');
  insert into public.photos (trip_id, storage_key, source_hash) values (t, 'u/' || ana || '/' || t || '/1.jpg', h);
  insert into public.photos (trip_id, storage_key) values (t, 'u/' || ana || '/' || t || '/2.jpg'), (t, 'u/' || ana || '/' || t || '/3.jpg');
  begin
    insert into public.photos (trip_id, storage_key, source_hash) values (t, 'u/' || ana || '/' || t || '/4.jpg', h);
    assert false, 'same photo twice in a trip must fail';
  exception when unique_violation then null;
  end;
  raise notice 'photo fingerprint checks passed';
end $$;

-- excursions: saved with the trip, private to the owner, never nested, gone with their base
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  bo  uuid := '22222222-2222-2222-2222-222222222222';
  t uuid;
  base uuid := gen_random_uuid();
  ex uuid := gen_random_uuid();
  inga uuid := gen_random_uuid();
  n int;
  nested uuid := gen_random_uuid();
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  t := public.save_trip(
    '{"title":"Cuenca","start_date":"2026-10-31","end_date":"2026-11-03"}',
    jsonb_build_array(
      jsonb_build_object('id', base, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0,
                         'arrived_on', '2026-10-31', 'departed_on', '2026-11-03'),
      jsonb_build_object('id', inga, 'place_name', 'Ingapirca', 'lat', -2.54, 'lng', -78.88, 'excursion_id', ex),
      jsonb_build_object('place_name', 'Gualaceo', 'lat', -2.89, 'lng', -78.78, 'excursion_id', ex)),
    jsonb_build_array(jsonb_build_object('id', ex, 'base_stop_id', base,
                                         'left_on', '2026-11-01', 'back_on', '2026-11-01')));
  assert (select count(*) from public.excursions where trip_id = t) = 1, 'excursion saved';
  assert (select count(*) from public.stops where excursion_id = ex) = 2, 'excursion stops linked';

  -- another person sees nothing of a private trip's excursions, and can't change them
  perform set_config('request.jwt.claim.sub', bo::text, true);
  assert (select count(*) from public.excursions where id = ex) = 0, 'bo cannot read ana''s excursion';
  update public.excursions set name = 'x' where id = ex;
  get diagnostics n = row_count;
  assert n = 0, 'bo cannot change ana''s excursion';

  -- no excursions inside excursions
  perform set_config('request.jwt.claim.sub', ana::text, true);
  begin
    perform public.save_trip(
      jsonb_build_object('id', t, 'title', 'Cuenca'),
      jsonb_build_array(
        jsonb_build_object('id', base, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0),
        jsonb_build_object('id', inga, 'place_name', 'Ingapirca', 'lat', -2.54, 'lng', -78.88, 'excursion_id', ex),
        jsonb_build_object('place_name', 'Cañar', 'lat', -2.55, 'lng', -78.94, 'excursion_id', nested)),
      jsonb_build_array(
        jsonb_build_object('id', ex, 'base_stop_id', base),
        jsonb_build_object('id', nested, 'base_stop_id', inga)));
    assert false, 'an excursion from an excursion stop must fail';
  exception when sqlstate '22023' then null;
  end;

  -- saving without the excursion turns its places into normal stops
  perform public.save_trip(
    jsonb_build_object('id', t, 'title', 'Cuenca'),
    jsonb_build_array(
      jsonb_build_object('id', base, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0),
      jsonb_build_object('id', inga, 'place_name', 'Ingapirca', 'lat', -2.54, 'lng', -78.88)));
  assert (select count(*) from public.excursions where trip_id = t) = 0, 'excursion removed';
  assert (select excursion_id from public.stops where id = inga) is null, 'its place became a normal stop';

  -- removing the base removes its excursion
  ex := gen_random_uuid();
  perform public.save_trip(
    jsonb_build_object('id', t, 'title', 'Cuenca'),
    jsonb_build_array(
      jsonb_build_object('id', base, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0),
      jsonb_build_object('id', inga, 'place_name', 'Ingapirca', 'lat', -2.54, 'lng', -78.88, 'excursion_id', ex)),
    jsonb_build_array(jsonb_build_object('id', ex, 'base_stop_id', base)));
  -- merging a second visit into the base moves its photos to the base
  declare
    again uuid := gen_random_uuid();
    ph uuid;
  begin
    perform public.save_trip(
      jsonb_build_object('id', t, 'title', 'Cuenca'),
      jsonb_build_array(
        jsonb_build_object('id', base, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0),
        jsonb_build_object('id', inga, 'place_name', 'Ingapirca', 'lat', -2.54, 'lng', -78.88, 'excursion_id', ex),
        jsonb_build_object('id', again, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0)),
      jsonb_build_array(jsonb_build_object('id', ex, 'base_stop_id', base)));
    insert into public.photos (trip_id, stop_id, storage_key)
    values (t, again, 'u/' || ana || '/' || t || '/m.jpg') returning id into ph;
    perform public.save_trip(
      jsonb_build_object('id', t, 'title', 'Cuenca', 'merge', jsonb_build_object(again, base)),
      jsonb_build_array(
        jsonb_build_object('id', base, 'place_name', 'Cuenca', 'lat', -2.9, 'lng', -79.0),
        jsonb_build_object('id', inga, 'place_name', 'Ingapirca', 'lat', -2.54, 'lng', -78.88, 'excursion_id', ex)),
      jsonb_build_array(jsonb_build_object('id', ex, 'base_stop_id', base)));
    assert (select stop_id from public.photos where id = ph) = base, 'merged stop''s photo moved to the base';
  end;

  delete from public.stops where id = base;
  assert (select count(*) from public.excursions where id = ex) = 0, 'excursion goes with its base';
  raise notice 'excursion checks passed';
end $$;

-- sharing by link: only the right token opens a private trip, and photo places never leave
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  t uuid;
  tok text := 'abcdefghijklmnopqrstuv';
  r jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  t := public.save_trip('{"title":"Compartido"}', '[{"place_name":"Cuenca","lat":-2.9,"lng":-79.0}]');
  update public.trips set share_token = tok where id = t;
  insert into public.photos (trip_id, storage_key, lat, lng) values (t, 'u/' || ana || '/' || t || '/s.jpg', -2.9, -79.0);

  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  assert (select count(*) from public.trips where id = t) = 0, 'anon cannot read the private trip directly';
  r := public.get_shared_trip(tok);
  assert r -> 'trip' ->> 'title' = 'Compartido', 'the right token opens it';
  assert jsonb_array_length(r -> 'stops') = 1, 'with its stops';
  assert not (r -> 'trip') ? 'share_token', 'the token itself is not sent back';
  assert not (r -> 'photos' -> 0) ? 'lat', 'photo places are not sent';
  assert public.get_shared_trip('abcdefghijklmnopqrstuX') is null, 'a wrong token opens nothing';
  assert public.get_shared_trip('short') is null, 'a short token opens nothing';
  assert public.get_shared_trip(null) is null, 'no token opens nothing';

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  update public.trips set share_token = null where id = t;
  set local role anon;
  assert public.get_shared_trip(tok) is null, 'unsharing turns the link off';
  raise notice 'share link checks passed';
end $$;

-- ------------------------------------------------------------ wishes ("Por visitar")
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  ben uuid := '22222222-2222-2222-2222-222222222222';
  w uuid;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  insert into public.wishes (place_name, country_code, lat, lng, note)
    values ('Islandia', 'IS', 64.9, -18.6, 'La Ring Road en verano') returning id into w;
  assert (select user_id from public.wishes where id = w) = ana, 'a wish belongs to whoever adds it';
  update public.wishes set note = 'En invierno' where id = w;
  assert (select note from public.wishes where id = w) = 'En invierno', 'its owner can change the note';
  begin
    update public.wishes set lat = 0 where id = w;
    assert false, 'only the note can change';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.wishes (user_id, place_name, lat, lng) values (ben, 'Otro', 0, 0);
    assert false, 'cannot add a wish for someone else';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', ben::text, true);
  assert (select count(*) from public.wishes where id = w) = 0, 'others cannot see it';
  update public.wishes set note = 'x' where id = w;
  delete from public.wishes where id = w;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  assert (select note from public.wishes where id = w) = 'En invierno', 'others cannot change or delete it';

  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform count(*) from public.wishes;
    assert false, 'anon cannot read wishes';
  exception when insufficient_privilege then null;
  end;

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  delete from public.wishes where id = w;
  assert (select count(*) from public.wishes where id = w) = 0, 'its owner can delete it';
  raise notice 'wish checks passed';
end $$;

-- profiles: only your own; a public trip's page gets its owner's name from get_public_trip()
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  bo uuid := '22222222-2222-2222-2222-222222222222';
  t uuid;
  p uuid := gen_random_uuid();
  j jsonb;
begin
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  assert (select count(*) from public.profiles) = 0, 'anon cannot list profiles';

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', bo::text, true);
  assert (select count(*) from public.profiles where id = bo) = 1, 'bo sees his own profile';
  assert (select count(*) from public.profiles where id = ana) = 0, 'bo cannot see ana''s profile';

  -- ana makes a public trip, with a secret link and a photo with its place
  perform set_config('request.jwt.claim.sub', ana::text, true);
  t := public.save_trip('{"title":"Galápagos","is_public":true}',
    '[{"place_name":"Puerto Ayora","lat":-0.74,"lng":-90.31}]');
  update public.trips set share_token = 'galapagos-secret-0001' where id = t;
  insert into public.photos (id, trip_id, storage_key, lat, lng)
    values (p, t, 'u/' || ana || '/' || t || '/g.jpg', -0.75, -90.32);

  -- signed out: the table stays closed, the public page gets only what it shows
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  assert (select count(*) from public.profiles where id = ana) = 0, 'a public trip doesn''t open its owner''s profile';
  assert (select count(*) from public.trips where id = t) = 0, 'nor the trip row';
  assert (select count(*) from public.photos where id = p) = 0, 'nor its photos';
  j := public.get_public_trip('ana', 'galapagos');
  assert j -> 'trip' ->> 'id' = t::text, 'anon opens the public trip page';
  assert not (j -> 'trip' ? 'share_token'), 'without its secret link';
  assert j -> 'owner' ->> 'username' = 'ana', 'with its owner''s name';
  assert jsonb_array_length(j -> 'photos') = 1, 'with its photos';
  assert not (j -> 'photos' -> 0 ? 'lat') and not (j -> 'photos' -> 0 ? 'lng'), 'but not where they were taken';
  assert jsonb_array_length(j -> 'stops') = 1 and not (j -> 'stops' -> 0 ? 'location'), 'stops without location';
  assert public.get_public_trip('ana', 'nope') is null, 'unknown slug: nothing';
  assert public.get_public_trip('bo', 'galapagos') is null, 'wrong owner: nothing';

  -- a private trip has no public page, not even with the right name
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  update public.trips set is_public = false where id = t;
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  assert public.get_public_trip('ana', 'galapagos') is null, 'private trip: nothing';

  -- usernames are still checked against everyone's
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', bo::text, true);
  assert not public.username_available('ana'), 'a hidden username is still taken';

  perform set_config('request.jwt.claim.sub', ana::text, true);
  delete from public.trips where id = t;
  raise notice 'profile and public trip checks passed';
end $$;

-- ------------------------------------------------------------ invites from Ajustes
do $$
declare
  ana uuid := '11111111-1111-1111-1111-111111111111';
  bo  uuid := '22222222-2222-2222-2222-222222222222';
  i int;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  assert public.invite_person('  Cleo@Example.com ') = 'invited', 'ana invites cleo';
  assert exists (select 1 from public.my_invites() where email = 'cleo@example.com' and not joined), 'ana sees her invite';
  assert public.invite_person('cleo@example.com') = 'already', 'inviting twice says already';
  assert public.invite_person('bo@example.com') = 'already', 'someone on the dashboard list says already';
  begin
    perform public.invite_person('not-an-email');
    assert false, 'a bad email must fail';
  exception when sqlstate '22023' then null;
  end;

  for i in 1..4 loop
    perform public.invite_person('friend' || i || '@example.com');
  end loop;
  begin
    perform public.invite_person('sixth@example.com');
    assert false, 'a sixth invite must fail';
  exception when sqlstate '54000' then null;
  end;

  -- bo can't see or take back ana's invites, and can't reach the table
  perform set_config('request.jwt.claim.sub', bo::text, true);
  assert (select count(*) from public.my_invites()) = 0, 'bo sees none of ana''s invites';
  assert not public.cancel_invite('cleo@example.com'), 'bo cannot cancel ana''s invite';
  begin
    insert into public.invites (email) values ('sneaky@example.com');
    assert false, 'invites still cannot be written through the API';
  exception when insufficient_privilege then null;
  end;

  -- taking one back frees a slot
  perform set_config('request.jwt.claim.sub', ana::text, true);
  assert public.cancel_invite('friend4@example.com'), 'ana takes back an invite';
  assert public.invite_person('sixth@example.com') = 'invited', 'the freed slot can be used';

  -- the invited person can sign up; after that the invite shows as joined and can't be taken back
  reset role;
  insert into auth.users (id, email) values ('44444444-4444-4444-4444-444444444444', 'cleo@example.com');
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', ana::text, true);
  assert (select joined from public.my_invites() where email = 'cleo@example.com'), 'cleo shows as joined';
  assert not public.cancel_invite('cleo@example.com'), 'a used invite cannot be taken back';

  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.invite_person('anon@example.com');
    assert false, 'signed-out visitors cannot invite';
  exception when insufficient_privilege then null;
  end;
  raise notice 'invite-from-app checks passed';
end $$;
