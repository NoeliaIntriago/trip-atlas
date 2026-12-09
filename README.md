# Trip Atlas

Every trip you've taken on one map: the route you followed, the places you stopped, and (soon) the photos from each one.

- **Map:** every stop is a pin, each trip is a route line, and a dashed line joins your trips in date order.
- **Timeline:** trips grouped by year, with dates, days, km travelled and countries.
- **Trip editor:** search any place on Earth, put stops in the order you visited them, and preview the route on a map as you go.
- **Private by default:** you can mark a trip public, and the database enforces who can read and change what.

## Stack

| Layer            | Choice                                                                            |
| ---------------- | --------------------------------------------------------------------------------- |
| App              | Next.js 15 (App Router, server actions) + TypeScript + Tailwind CSS 4             |
| Map              | MapLibre GL JS with [OpenFreeMap](https://openfreemap.org) tiles (free, no key)   |
| Place search     | [Photon](https://photon.komoot.io) (OpenStreetMap), called through `/api/geocode` |
| Database + login | Supabase: Postgres + PostGIS, Auth (Google or email link), row-level security     |
| Photos (phase 3) | Cloudflare R2                                                                     |
| Hosting          | Vercel                                                                            |

## Project layout

```
app/
  atlas/              your map + timeline (signed in)
  trips/new, [id]/edit trip editor
  login/, auth/       sign-in, OAuth/magic-link callback, sign-out
  api/geocode/        place search proxy
components/           AtlasMap, Timeline, TripForm, PlaceSearch
lib/                  supabase clients, geo math, validation, geocoder parsing
supabase/migrations/  schema, access rules, save_trip()
supabase/tests/       database tests run in CI
tests/                unit tests (vitest)
```

## Getting started

### 1. Create a Supabase project

1. Make a free project at [supabase.com](https://supabase.com).
2. Apply the schema. Either paste `supabase/migrations/20261206000000_init.sql` into **SQL Editor** and run it, or use the CLI:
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

1. Push this repo to GitHub and import it in Vercel.
2. Add the environment variables from `.env.example`, with `NEXT_PUBLIC_SITE_URL` set to your Vercel URL.
3. Add `https://<your-domain>/auth/callback` to Supabase's redirect URLs.

## Data model

```
profiles  id → auth.users, username, display_name, avatar_url
trips     id, user_id, title, slug, description, start_date, end_date, is_public, cover_photo_id
stops     id, trip_id, position, place_name, region, country, country_code, lat, lng,
          location (PostGIS geography, generated), arrived_on, notes
photos    id, trip_id, stop_id, user_id, storage_key, thumb_key, taken_at, lat, lng, width, height, caption
```

`save_trip(trip, stops)` saves a trip and its whole route in one transaction. It runs as the signed-in user, so the access rules still apply.

## Roadmap

The full plan, with screens and database changes for each phase, is in [docs/PLAN.md](docs/PLAN.md).

- [x] **Phase 1:** sign-in, trips with stops, place search, map, timeline, Spanish and English
- [ ] **Phase 2:** the new look from the design canvas, profile setup, date filter, departure date per stop
- [ ] **Phase 3:** photo uploads to Cloudflare R2, matched to stops by GPS or date, photo viewer
- [ ] **Phase 4:** stops suggested from photo GPS and dates
- [ ] **Phase 5:** public pages, favourites, "want to go" list, collages
- [ ] **Phase 6:** launch on Vercel, Google sign-in screen name

## Notes

- The public Photon and OpenFreeMap services are free and fair-use. For heavy traffic, self-host them or switch providers: set `GEOCODER_URL` and `NEXT_PUBLIC_MAP_STYLE_URL`.
