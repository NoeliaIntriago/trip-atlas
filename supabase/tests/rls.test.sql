-- Checks save_trip and the access rules. Fails (non-zero exit) on the first broken expectation.
\set ON_ERROR_STOP on
set search_path = "$user", public, extensions;

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'ana@example.com', '{"full_name":"Ana"}'),
  ('22222222-2222-2222-2222-222222222222', 'bo@example.com', '{}');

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

  perform public.save_trip('{"title":"Perú: Andes & Amazon"}', '[{"place_name":"Lima","lat":-12,"lng":-77}]');
  assert (select count(distinct slug) from public.trips) = 2, 'unique slugs';

  -- another user: reads the public trip only, changes nothing
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  assert (select count(*) from public.trips) = 1, 'bo sees only the public trip';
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

-- signed-out visitors: can read (public rows only), can't write
do $$
begin
  set local role anon;
  perform count(*) from public.trips;
  begin
    insert into public.trips (title, slug) values ('x', 'x');
    assert false, 'anon cannot insert';
  exception when insufficient_privilege then null;
  end;
  raise notice 'anon checks passed';
end $$;
