# Trip Atlas

Every trip you've taken on one map: the route you followed, the places you stopped, and the photos from each one.

**Live:** https://trip-atlas-lac.vercel.app (invite-only)

- **Map:** every stop is a pin, each trip is a gently curved route line, and a dashed line joins your trips in date order (from home and back, if you set "Mi casa").
- **Postcard wall:** trips by year, with dates, days, km travelled and countries; a date filter.
- **Trip editor:** search any place on Earth, put stops in the order you visited them, set arrival and departure days, and preview the route on a map as you go.
- **Excursions:** day trips or nights away from a base (Cuenca → Ingapirca → Gualaceo → Cuenca) sit inside their base, drawn as a dashed loop.
- **Photos:** uploaded to Cloudflare R2, matched to stops by GPS, time and date; drag a photo to another stop; pick a cover. "Empezar desde fotos" builds a trip's stops from your photos.
- **Collages:** pick photos and a design, and download one picture of the trip (1:1, 4:5 or 9:16) with its name, dates and a route sketch. Made in the browser; nothing is stored.
- **Favourites and "Por visitar":** star trips and filter the atlas to them; keep a list of places you want to go (hollow pins on the map, with a note), and turn one into a trip with "Ya lo visité".
- **Private by default:** invite-only. "Compartir con enlace" gives a trip a secret link that anyone can open without signing in (no home, no photo places); a new link turns the old one off. The database enforces who can read and change what.

## Stack

| Layer            | Choice                                                                            |
| ---------------- | --------------------------------------------------------------------------------- |
| App              | Next.js 15 (App Router, server actions) + TypeScript + Tailwind CSS 4             |
| Map              | MapLibre GL JS with [OpenFreeMap](https://openfreemap.org) tiles (free, no key)   |
| Place search     | [Photon](https://photon.komoot.io) (OpenStreetMap), called through `/api/geocode` |
| Database + login | Supabase: Postgres + PostGIS, Auth (Google or email link), row-level security     |
| Photos           | Cloudflare R2                                                                     |
| Hosting          | Vercel                                                                            |

## Project layout

```
app/
  atlas/              your map + postcard wall (signed in)
  trips/new, [id]/edit trip editor; trips/new/photos starts a trip from photos
  trips/[id]/         trip page: timeline, excursions, photos, map
  login/, auth/       sign-in, OAuth/magic-link callback, sign-out
  api/geocode/        place search and reverse lookup proxy
  api/photos/         upload signing, finish, rematch
components/           AtlasMap, TripForm, PhotoUploader, PhotoTripBuilder, TripPhotos, …
lib/                  supabase clients, geo math, route + curves (route.ts), excursions,
                      photo matching, validation, geocoder parsing
supabase/migrations/  schema, access rules, save_trip()
supabase/tests/       database tests run in CI
tests/                unit tests (vitest)
```

## Getting started

### 1. Create a Supabase project

1. Make a free project at [supabase.com](https://supabase.com).
2. Apply the schema. Either paste each file in `supabase/migrations/` into **SQL Editor** and run them in name order, or use the CLI:
   ```sh
   npx supabase link --project-ref <your-ref>
   npx supabase db push
   ```
3. **Authentication → URL Configuration:** set the Site URL to `http://localhost:3000`, and add `http://localhost:3000/auth/callback` (plus your production URL's `/auth/callback` later) to the redirect URLs.
4. Optional, for Google sign-in: **Authentication → Providers → Google**. Add a Google OAuth client ID and secret, and set Google's redirect URI to the one Supabase shows you.

### 2. Run it

```sh
cp .env.example .env.local   # fill in your Supabase URL and publishable key, and the R2 keys
npm install
npm run dev                  # http://localhost:3000
```

No Node on your machine? Run it with Docker Compose instead:

```sh
docker compose up -d      # start in the background
docker compose logs -f    # watch the output
docker compose down       # stop
```

Code and `.env.local` changes reload by themselves, so it can stay running.

### 3. Checks

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

CI runs the same checks, and also applies the migrations to a PostGIS database and runs `supabase/tests/rls.test.sql` against it.

## Deploying to Vercel

Live at https://trip-atlas-lac.vercel.app. Vercel deploys every push to `main`; migrations are still run by hand in Supabase, so run them before merging code that needs them.

1. Import this repo in Vercel (Node 22, the function region closest to Supabase).
2. Add the environment variables from `.env.example` for Production only, with `NEXT_PUBLIC_SITE_URL` set to the site's address.
3. In Supabase → Authentication → URL Configuration, set the Site URL and add `https://<address>/auth/callback` to the redirect URLs.
4. In the R2 bucket's CORS policy, allow `PUT` from the site's address (photos upload straight from the browser).

`vercel.json` skips preview builds and commits that change only `CHANGELOG.md`.

## Releases

Every merge to `main` publishes the next release on GitHub (patch by default; a PR labelled `enhancement` or `minor` bumps the minor number, `major` the major) and adds its notes to [CHANGELOG.md](CHANGELOG.md). See `.github/release-drafter.yml` and `.github/workflows/`.

## Data model

```
profiles  id → auth.users, username, display_name, avatar_url
trips      id, user_id, title, slug, description, start_date, end_date, is_public, share_token, is_favorite, from_home,
           cover_photo_id, cover_x, cover_y
stops      id, trip_id, position, place_name, region, country, country_code, lat, lng,
           location (PostGIS geography, generated), arrived_on, departed_on, notes, excursion_id
excursions id, trip_id, base_stop_id, left_on, back_on, name
photos     id, trip_id, stop_id, user_id, storage_key, thumb_key, source_hash, taken_at, lat, lng,
           width, height, caption
wishes     id, user_id, place_name, region, country, country_code, lat, lng, note   ("Por visitar", owner only)
```

`save_trip(trip, stops, excursions)` saves a trip, its whole route and its excursions in one transaction. It runs as the signed-in user, so the access rules still apply. Stops are saved in route order: each base, then its excursions' places.

## Roadmap

The full plan, with screens and database changes for each phase, is in [docs/PLAN.md](docs/PLAN.md).

- [x] **Phase 1:** sign-in, trips with stops, place search, map, timeline, Spanish and English
- [x] **Phase 2:** the new look from the design canvas, profile setup, date filter, departure date per stop
- [x] **Phase 3:** photo uploads to Cloudflare R2, matched to stops by GPS or date, photo viewer
- [x] **Phase 4:** stops suggested from photo GPS and dates, drag photos between stops
- [ ] **Excursions** from a base, curved route lines (built, in testing)
- [x] **Phase 5:** share by link, favourites, "Por visitar" and collages (a public profile maybe later)
- [ ] **Phase 6:** launch on Vercel (live at https://trip-atlas-lac.vercel.app), Google sign-in screen name

## Notes

- The public Photon and OpenFreeMap services are free and fair-use. For heavy traffic, self-host them or switch providers: set `GEOCODER_URL` and `NEXT_PUBLIC_MAP_STYLE_URL`.
