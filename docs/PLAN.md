# Development plan

The order we build Trip Atlas in. Every screen named here is drawn in the design canvas:
https://claude.ai/artifact/NBLLYdK3Y23vUbnUrWZAMG

Each phase ends with a commit that passes CI. Where a phase changes the database, it adds a migration to run in the Supabase SQL Editor.

## Status

| Phase | What                                              | State                     |
| ----- | ------------------------------------------------- | ------------------------- |
| 1     | Sign-in, trips with stops, map, timeline, ES/EN   | Done                      |
| 2     | New look (B · Muro de postales) and profile setup | Built, waiting for review |
| 3     | Photos (Cloudflare R2)                            | Done                      |
| 4     | Stops suggested from photos                       | Done                      |
| 5     | Sharing, favourites, want-to-go, collages         | After 4                   |
| 6     | Launch                                            | Live, finishing           |

## 1. Foundations (done)

- Google and email-link sign-in, protected pages.
- Trips with an ordered route of stops, place search, map with pins and routes, timeline.
- Spanish by default, English switch.
- Email sign-ups no longer get a name guessed from their address.

## 2. New look and profile setup

Bring the canvas design into the app before adding features, so every later screen is built in the final style.

**Style**

- Postcard cards, Archivo font, navy main colour `#1f3a6e`. Red only for pins and stop numbers, gold for the favourite star.
- Main buttons are navy. Secondary buttons are a light grey pill with no border. Destructive buttons ("Eliminar viaje") are a soft red pill.
- Every button has an icon. Round icon buttons have no outline.

**Screens**

- Landing, sign-in, email-link sent.
- **Completa tu perfil** after the first sign-in: name, username (checked as you type), km or miles. Can be skipped. Google sign-ups arrive with the name and photo already filled in. Uploading your own photo waits for phase 3 (R2); until then it's the Google photo or your initial.
- **Mi atlas**: the title is always "Mi atlas", never the person's name. Totals, map, trip postcards, sort.
- **Date filter** on the atlas: Todo, Este año, Últimos 12 meses, one button per year, plus a Desde/Hasta month range. The map only shows trips in the range.
- **Empty atlas**: a blank postcard and three steps, with no map.
- **Trip page**: route with stops, a "Hacer público" button next to the privacy line.
- **Trip editor**: "Ida" and "Vuelta" for the whole trip. Each stop has "Llegada" and "Salida". Salida fills in from the next stop's arrival, and the last stop's from the return date.
- Settings: name, username, units, language, sign out. Photo upload comes with phase 3, the public profile with phase 5.
- Phone versions of the atlas, trip page and editor.
- Loading: each signed-in page shows a grey placeholder of its own layout while it loads, and a button that sends something shows a spinner in place of its icon.

**Database**

- `stops.departed_on date`, sent through `save_trip`.
- `profiles.units text` (`km` or `mi`, default `km`) and `profiles.onboarded_at`, so setup is shown once.
- `invites` table: only emails listed there can create an account.
- `username_available()` for the check while typing.

**Done when** every screen above matches the canvas in Spanish and English, on desktop and phone.

## 3. Photos

**Starts when** the Supabase project and R2 bucket are ready. The R2 keys go in `.env.local`, never in chat.

**Status**

- Done: uploads ("Agregar fotos" page, from the trip page and the editor's "Fotos del viaje" box). Photos are resized to 2048 px plus a 480 px thumbnail, HEIC is converted, the date and GPS are read, and each photo is put on its stop. Deleting a trip deletes its files. Limit: 2 GB per person.
- Moving photos: drag a photo to another stop (or "Sin parada") on the trip page, owner only; "Foto movida a … · Deshacer" follows each move. The viewer's "Parada" menu does the same on phones. Not in the editor, which saves only with "Guardar cambios".
- Placing photos: the nearest stop by GPS (within 30 km), else the stops of that day. When several fit (a day with many stops, or a place visited twice), a photo goes between its neighbours in time; each batch is placed again once all of it is in.
- The same photo (by a fingerprint of the file) is skipped if the trip already has it. Photos chosen in the editor box wait there (each with a remove button) and upload when the trip is saved, new trips included. While they upload, "Listo" is disabled; at the end the page says they are in, and "Listo" opens the trip (no automatic redirect).
- Done: photos under each stop on the trip page (four, "+N", "Ver las N fotos"), a "Sin parada" group, thumbnails in the editor box, and the viewer (arrows, swipe, Esc, thumbnail strip) with "Parada", "Usar de portada" and "Eliminar". The cover shows on the trip page and the postcard. "Ajustar portada" frames it in the trip header by dragging (or arrow keys); the header grows taller on wide screens. Postcards keep the photo centred.
- Photo links last up to two hours and stay the same within an hour, so the browser caches them.
- Photo locations are stored rounded to about 100 m. Public pages (phase 5) should still not show photo locations, since photos taken at home would reveal it.
- Known gap: the per-person limit is checked by the server, but a signed-in person calling the database directly could get around it. Closing that needs the Supabase secret key on the server; fine while sign-up is invite-only.

- Upload from the trip editor ("Fotos del viaje" box, "Elegir fotos") to the upload screen with per-photo progress.
- Photos are resized in the browser and uploaded straight to R2 with signed URLs. Originals stay on the device.
- HEIC (iPhone) is converted in the browser before upload.
- **Which stop a photo goes to**: the nearest stop within about 30 km if it has GPS. If not, the stop you were at on the day it was taken, using Llegada/Salida. Otherwise "Sin parada".
- Trip page: four thumbnails per stop, "+N" on the last one, "→ Ver las N fotos de …".
- Photo viewer: arrows, Esc to close, "Usar de portada", and a "Parada" menu to move a photo to another stop.

**Database**: the `photos` table already exists. This phase adds R2 access rules and a per-user upload limit.

## 4. Stops suggested from photos

**Status: done.** "Empezar desde fotos" from the new-trip page, at /trips/new/photos.

- Photos are read on the device (date and GPS); nothing uploads until the trip is created.
- Photos within 10 km of each other become one stop (a place visited twice stays one stop), in the order first visited, named after the town by a reverse lookup with the location rounded to about 1 km. Names can be edited.
- Stops can be kept or dropped. Stops closer than 40 km get "Unir con …".
- Any photo can be dragged to another stop or to "Sin parada", or selected and moved with "Mover a" (phones, keyboard); the stop of the photo's day is suggested. Each stop's dates follow the photos it holds.
- The trip name gets a suggestion chip ("Perú, marzo de 2026") that never overwrites what you typed; if the name is left empty, the suggestion is used.
- Trip dates come from the first and last photo; each stop's dates from its photos.
- Creating the trip then uploads every photo to its stop (dropped stops' photos stay in the trip without a stop).

## 5. Sharing and lists

- The public trip page renders the photo components with `canEdit={false}`: no dragging photos between stops, and no "Parada", "Usar de portada" or "Eliminar" in the viewer.

- **Compartir con enlace** (built 2026-12-10, replaces "Hacer público"): a trip stays private and gets a secret link `/v/<token>` (`trips.share_token`, migration `20261214000000_share_links.sql`). Anyone with it can see the trip, signed in or not; it's listed nowhere and asked not to be indexed. "Crear un enlace nuevo" turns the old link off, "Dejar de compartir" removes it. The page is read through `get_shared_trip(token)`, which returns only what the page shows (no home, no photo places, not the token). The page is `TripView` with `owner={false}`: "Un viaje de {name}", no editing, no cover adjusting, no home. Renaming a trip doesn't break its link. Trips that were "public" got a secret link instead.
- **Público** (listed on a public profile) stays for later: `trips.is_public` and the page at `/u/<username>/<trip-slug>` exist, but nothing sets it now.
- Public pages never show your home: no home dot, no dashed lines to it, and distances without the legs from home.
- **Public profile** at `/u/<username>`: public trips only, favourites first. Not built yet.
- **Favourites** (built 2026-12-10): a bookmark ribbon on each postcard (hanging from the top edge in the top-left corner; gold with a star when on, an outline on hover otherwise, faint on touch screens; no circle background), a "★ Favoritos (n)" toggle on the atlas that combines with the date filter, a "Favorito" button on the trip page. The star fills at once and saves in the background, going back if saving fails. Database: `trips.is_favorite` (migration `20261215000000_favourites.sql`). Shared pages show no star.
- **Por visitar** (built 2026-12-11): a page at `/wishes`, linked in the header (on phones the sections sit on a second row). Search to add a place; each card has a stamp ("pronto"), an optional note (280 characters), "Ya lo visité" and "Quitar". Places show as hollow pins with an accent ring, on that page's map (with where you've been as red pins, no routes) and on the atlas map (the view still fits trips only). "Ya lo visité" opens `/trips/new?wish=<id>`: the place is the first stop (its id reused for the stop), its name the title, its note the description, with a "Desde Por visitar" banner; saving the trip deletes the wish. Database: `wishes` table, owner-only RLS, only the note can be updated (migration `20261216000000_wishes.sql`).
- **Collages** (built 2026-12-11): "Crear collage" on the trip page (shown when it has photos) opens `/trips/<id>/collage`. Choose up to 9 photos in order (or "Elegir por mí": cover, then one per stop), a design (Cuadrícula 9, Una grande 5, Postal 4, Tira 3, or 4 in 9:16) and a format (1:1, 4:5, 9:16, drawn at 1080 px wide). The panel shows name, dates · days · km, the stamp, a route sketch (curved line, pins, every place named where it fits without covering another name, start and end first, excursion places smaller; excursions dashed; no map tiles) and a "Trip Atlas" signature, each optional. Drag a photo in the preview to move its crop. "Descargar JPG", and "Compartir" where the browser can share files. Drawn on a canvas in the browser; nothing is stored. Photos come through `/api/photos/<id>/image` (same address, so the canvas can be saved; access rules apply). Layout math in `lib/collage.ts`.

## 6. Launch

- Deploy to Vercel, set the production site URL in Supabase and Google. Done 2026-12-20: live at https://trip-atlas-lac.vercel.app.
- **Google sign-in screen**: it currently shows `kgltbynevyxzevjoqpsg.supabase.co`. Switch to Google's own button or One Tap (`signInWithIdToken`) so it shows the site's name. Free. The alternatives need a domain you own, or a paid Supabase custom domain.
- Check speed, accessibility (keyboard, screen readers, contrast) and both languages on real phones.

## Added after phase 2

- Dark mode: Automático / Claro / Oscuro in Ajustes, with a dark map of our own.
- Dates typed as dd/mm/aaaa whatever the device language, with a calendar of our own (react-day-picker): Spanish months, weeks from Monday, the trip's days highlighted, and Vuelta's calendar opening right after Ida is picked.
- **Mi casa**: your city in Ajustes (stored to about 1 km, readable only by you). Trips have "Salí de casa y volví", on by default, so a one-place trip counts the way there and back. Migration `20261209000000_home.sql`.

## Excursions (built 2026-12-08, in testing)

Drawn in the canvas row "Excursiones desde una base". An excursion leaves a base stop and comes back to it, for a day or several nights; its places are stops that point to it.

- **Data:** migration `20261213000000_excursions.sql` (run by the owner): `excursions` table (base stop, left_on, back_on, optional name) and `stops.excursion_id`. `save_trip(trip, stops, excursions)` saves them together; ids are made in the browser so a new base and its excursion save in one go. No excursions inside excursions. `trip.merge` ({removed stop: kept stop}) moves a merged stop's photos to the base.
- **Route order:** each base, then its excursions (earliest first) with their places (`saveOrder`, `splitRoute`). Distance counts each excursion there and back; home legs use only the main route.
- **Editor:** "Nueva excursión desde …" on every stop; Salida/Regreso (filled grey from the places' days when empty); "Agregar parada a esta excursión"; buttons to pull stops already on the route into an excursion (never the base itself). Places moved in that way go back to their spot with ↩; others have ↩ (out, after the base) and × (delete). "Más opciones": name, join with the excursion before, move to another base, turn into normal stops, delete. Same-day excursions from one base offer "Sí, unir en una excursión". A repeated stop (A → … → A) asks "Volviste a A. ¿… fueron una excursión?"; "No" is remembered per trip in localStorage.
- **Dates:** coming back before leaving, or two excursions from one base on the same days, block saving; days outside the base's stay only warn.
- **Trip page:** excursion box inside its base, places with hollow dots, photos, "Regreso a … el mismo día". Totals say "lugares". Postcards: "Cuenca (Ingapirca, Gualaceo) → …".
- **Map:** every route is a gentle curve (`arc`/`arcPath` in `lib/route.ts`), excursions a dashed loop out of the base and back, excursion places hollow pins.
- **Photos:** GPS still picks the nearest stop. Without GPS, on excursion days the excursion's places win over the base, and time neighbours decide which; the base covers the other days of its stay (`stayEnds`).
- **From photos:** when the photos (in time order) leave a stop and come back to it, and the stops in between appear nowhere else, the review screen suggests "Excursión desde …" inside that base, with "Separar en paradas" (`findExcursions`). The trip is created with the excursion. "¿Falta una parada?" adds a stop by search (for places your photos have no location for); its photos are moved in with "Mover a", and it takes its place in the list from their dates.
- **Undo "No":** a repeated stop answered "No, fueron dos visitas" shows "Marcaste que fueron dos visitas · Cambiar".
- **"Separar"** on a suggested stop whose photos are more than 2 km apart regroups them at 2 km (`splitCluster`), e.g. Gualaceo and Chordeleg grouped as one.
- **Not built yet:** dragging stops into an excursion.

## Atlas focus

Hovering a postcard (or tabbing to it) brings its trip forward on the map: full colour, thicker, on top, other trips and home legs faded. Hovering a route, loop or pin on the map does the same and outlines its postcard; clicking a route now opens its card too, like pins.

## Invite-only

Trip Atlas is for the owner and people they invite. To invite someone, go to Ajustes → "Invitar a alguien", add their email and the app emails them an invite through Resend (needs `RESEND_API_KEY` and `INVITE_EMAIL_FROM` on a verified domain; without them it shows a message to send by hand). Each person can invite up to 5; a pending invite can be taken back to free a slot. Adding a row in Supabase → Table Editor → `invites` still works and counts towards nobody's limit. Anyone else who tries to sign up, with Google or an email link, sees "Este correo no tiene invitación".

There's no admin page: the Supabase dashboard is enough while sign-ups are closed. Build one only if sign-ups are ever opened (to see accounts, remove abuse and watch storage).

## Email links

Supabase's default email link only works in the browser that asked for it (it pairs with a key kept there), so opening it in a private window or another app fails. Links built from the token work anywhere: they go to `/auth/callback`, which sends them to `/auth/confirm`, where "Continuar" signs in. The button is there because some mail services open every link to scan it, which would use the link up.

To turn this on (once), paste `supabase/templates/magic-link.html` into Supabase → Authentication → Emails → **Magic link**, and `supabase/templates/confirm-signup.html` into **Confirm signup** (subjects are in the first line of each file). Both use the Trip Atlas look and link to `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`. The invite email the app sends uses the same layout (`lib/email-layout.ts`).

Free projects created after June 2026 can edit templates only with their own email sender: set Resend (or another) under Authentication → SMTP Settings first. Until the templates change, links still work in the same browser, and another browser shows "Este enlace se abrió en un navegador distinto…".

## Decided against

- AI-written trip descriptions. Descriptions stay hand-written and optional, and the card shows the route when one is empty.
- A separate trip-planning screen. "Ya lo visité" reuses the trip editor.

## Still open

- Phone version of the date filter: a "Filtrar" button that opens a sheet. Not drawn yet.
- Phone editor: departure dates per stop. Not drawn yet.
- Public profile with favourites first: not drawn yet.

## Logo (2026-12-11)

Chosen on the design canvas ("Logo" page, "La A como ruta del viaje"): a folded paper map with a trip drawn on it as an A, climbing to a red pin at the top, the crossbar dashed like an excursion loop.

- Next to the name (header, sign-in, shared pages): option 8, the curved route on the light map, `components/ui/LogoMark.tsx`. It uses the theme colours (`--accent`, `--mist`, `--pin`, `--bg`), so it turns light blue in dark mode.
- App icon (browser tab, phone home screen): option 9, the map in white with a straight navy route, on a navy square. `app/icon.svg` (tab), `app/favicon.ico` (16/32/48), `app/apple-icon.png` (180), `public/icons/` (192, 512, maskable 512) and `app/manifest.ts` ("Agregar a la pantalla de inicio", opens /atlas).
