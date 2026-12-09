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
| 4     | Stops suggested from photos                       | After 3                   |
| 5     | Sharing, favourites, want-to-go, collages         | After 4                   |
| 6     | Launch                                            | Last                      |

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
- The same photo (by a fingerprint of the file) is skipped if the trip already has it. Saving the trip waits while the editor box is uploading.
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

- Drop photos onto a trip that has no stops. The app reads GPS and dates (EXIF) and suggests the stops.
- Each suggested stop can be kept or dropped. A stop close to another gets a "Unir con …" button.
- Photos without a location can be selected and moved with "Mover a" (a stop is suggested from the date), or dragged onto a stop.
- The trip name gets a suggestion chip ("Perú, marzo de 2026"). It never overwrites what you typed.
- The trip dates come from the first and last photo.

## 5. Sharing and lists

- **Public trip page** at `/u/<username>/<trip-slug>`, with a link preview.
- Public pages never show your home: no home dot, no dashed lines to it, and distances without the legs from home.
- **Public profile** at `/u/<username>`: public trips only, favourites first.
- **Favourites**: a star on each postcard, a "★ Favoritos" filter on the atlas, a "Favorito" button on the trip page. Database: `trips.is_favorite boolean`.
- **Por visitar**: places you want to go, shown as hollow pins on the map. "Planear este viaje" opens the normal trip editor with the place as the first stop and its note as the description. Saving moves it to your atlas. Database: a `wishlist` table.
- **Collages**: "Crear collage" on the trip page. Pick 3 to 9 photos (or "Elegir por mí") and a layout (Cuadrícula, Una grande, Postal, Tira), in 1:1, 4:5 or 9:16. Download a JPG. It's made in the browser and nothing is stored.

## 6. Launch

- Deploy to Vercel, set the production site URL in Supabase and Google.
- **Google sign-in screen**: it currently shows `kgltbynevyxzevjoqpsg.supabase.co`. Switch to Google's own button or One Tap (`signInWithIdToken`) so it shows the site's name. Free. The alternatives need a domain you own, or a paid Supabase custom domain.
- Check speed, accessibility (keyboard, screen readers, contrast) and both languages on real phones.

## Added after phase 2

- Dark mode: Automático / Claro / Oscuro in Ajustes, with a dark map of our own.
- Dates typed as dd/mm/aaaa whatever the device language, with a calendar of our own (react-day-picker): Spanish months, weeks from Monday, the trip's days highlighted, and Vuelta's calendar opening right after Ida is picked.
- **Mi casa**: your city in Ajustes (stored to about 1 km, readable only by you). Trips have "Salí de casa y volví", on by default, so a one-place trip counts the way there and back. Migration `20261209000000_home.sql`.

## Invite-only

Trip Atlas is for the owner and people they invite. To invite someone, add their email in Supabase → Table Editor → `invites`. Anyone else who tries to sign up sees "Este correo no tiene invitación".

There's no admin page: the Supabase dashboard is enough while sign-ups are closed. Build one only if sign-ups are ever opened (to see accounts, remove abuse and watch storage).

## Decided against

- AI-written trip descriptions. Descriptions stay hand-written and optional, and the card shows the route when one is empty.
- A separate trip-planning screen. "Planear este viaje" reuses the trip editor.

## Still open

- **Excursions from a base** (e.g. staying in Baños with a trip to the Amazon). They can last one day or several, so they need more thought before building. Today they can be entered as Baños → Puyo → Baños, which shows Baños twice.

- Phone version of the date filter: a "Filtrar" button that opens a sheet. Not drawn yet.
- Phone editor: departure dates per stop. Not drawn yet.
- Public profile with favourites first: not drawn yet.
