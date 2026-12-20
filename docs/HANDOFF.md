# Handoff

Written 2026-12-12, at commit `0d50dfd` (CI green). It is for whoever picks up Trip Atlas in a new session. Three pieces of work are pending, and each can be its own session:

1. [Component library](#1-component-library)
2. [Auth review](#2-auth-review)
3. [Deploy plan](#3-deploy-plan)

**Suggested order:** auth review, deploy, component library. The auth review has a confirmed bug to fix before the site is public. The component library blocks nothing.

None of the three has been started. The findings below come from reading the code on 2026-12-12. Things marked **Check** were not confirmed.

## Read first

- [PLAN.md](PLAN.md): every feature, the decisions behind it, and what was decided against. Its status table at the top is out of date: phases 1 to 5 are done, and only 6 (launch) is left.
- [README.md](../README.md): stack, folder layout, data model, setup.
- Design canvas: https://claude.ai/artifact/NBLLYdK3Y23vUbnUrWZAMG (private to the owner).

## How to work here

**No Node on the host.** Everything runs in the dev container `trip-atlas-web-1` (`docker compose up -d`, http://localhost:3000).

```sh
# All checks (CI runs the same ones)
docker exec trip-atlas-web-1 sh -c "npx prettier --check . && npx eslint && npx tsc --noEmit && npx vitest run"

# Build without touching the dev server's .next folder
docker exec trip-atlas-web-1 sh -c "NEXT_DIST_DIR=.next-check npx next build --turbopack; rm -rf .next-check"
```

**Database changes** are new files in `supabase/migrations/`. The owner runs them by hand in the Supabase SQL Editor; all of them up to `20261218000000_invite_from_app.sql` have been run. Say up front when a change needs one, because the app breaks until it is run. Add checks to `supabase/tests/rls.test.sql`; the `migrations` job in `.github/workflows/ci.yml` shows how to apply everything to a throwaway PostGIS database.

**Git:** commit and push only when the owner asks. Pushes go straight to `main`, over HTTPS.

**Secrets:** they stay in `.env.local`, which is never committed. Never print their values or ask for them in chat.

**Language:** Spanish is the default and English is complete. Every text goes in both `messages/es.json` and `messages/en.json`; a test compares them.

### Decisions the owner has already made

- Style "Muro de postales": navy for actions, red only for pins and stop numbers (and the logo's pin), gold for favourites. Every button has an icon.
- No round circle backgrounds on buttons over photos. The favourite is a bookmark ribbon in the postcard's top-left corner.
- Never `window.confirm` or `alert`. Use `useConfirm()` from `components/ui/ConfirmDialog.tsx`.
- No automatic redirects after a long task: show that it finished and let the person press "Listo". Disable buttons, Cancel included, while something saves or uploads.
- The app records trips that already happened, so avoid "planear". The wishlist button says "Ya lo visité".
- Shared and public pages never show the home or photo locations.
- Map routes are curved, not straight.

---

## 1. Component library

**The problem:** colours and a few CSS classes are shared (`app/globals.css`), but most markup is rewritten on each screen. `components/ui/` has only ConfirmDialog, DateField, Icon, Skeleton, Spinner, Stamp, SubmitButton, Avatar, WorldMap and the two logos.

### What is repeated

| Pattern                                                                                                                                | Where                                                                               | Suggested component                                   |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Page width `mx-auto max-w-[1240px] px-4 … sm:px-8`                                                                                     | 16 files                                                                            | `PageContainer`                                       |
| Page titles with slightly different sizes: `clamp(32px,5vw,44px)`, `clamp(34px,4.5vw,44px)`, `clamp(36px,5vw,48px)`, `40px` and others | most pages                                                                          | `PageTitle`, 2 sizes                                  |
| `<button className="btn …">` with an icon, written by hand                                                                             | 82 `<button>`s, 19 in TripForm                                                      | `Button` and `IconButton` (variant, size, icon, busy) |
| Error and status messages `role="alert"` / `role="status"`, as a red box or a red line                                                 | 27 places                                                                           | `Notice` (box) and `FieldMessage` (line)              |
| Pick-one button groups                                                                                                                 | LanguageSwitch, ThemeSwitch, AtlasView date presets, CollageMaker design and format | `SegmentedControl`                                    |
| `.field` label + input + hint or error                                                                                                 | 5 files                                                                             | `Field`, `TextField`, `SelectField`, `TextArea`       |
| Dialogs: ConfirmDialog uses `<dialog>`, but the photo viewer has its own focus trap and Escape handling                                | ConfirmDialog, TripPhotos                                                           | `Modal`, used by both                                 |
| Header bar drawn twice                                                                                                                 | AppHeader, PageSkeleton                                                             | one shared frame                                      |
| Bordered boxes `rounded-[10px] border border-line` and dashed empty states                                                             | many                                                                                | `Card`, `EmptyState`                                  |
| Choosing photos, and dragging them between stops                                                                                       | PhotoPicker, PhotoUploader, PhotoTripBuilder, TripPhotos                            | `FileButton`, `PhotoThumb`, a shared drag hook        |
| Save at once, go back if it fails                                                                                                      | FavoriteButton, WishList, TripPhotos                                                | one hook; **Check** that they are alike enough        |

Values that should become tokens in `@theme`:

- Text sizes: `15px` (32 uses), `13px` (33), `17px` (8).
- Radius: `10px` (27), next to `rounded-md`, `-lg`, `-xl` and `14px`.
- Map and collage colours, copied as hex values in `AtlasMap.tsx` and `CollageMaker.tsx`. Canvas and MapLibre can't read `light-dark()` variables directly, so put them in one `lib/colors.ts`.

### Suggested steps

1. Add the tokens. Nothing should look different.
2. Build `Button`, `IconButton`, `Notice`, `Field`, `PageContainer` and `PageTitle`. Move one small page over (Ajustes) and show it to the owner.
3. Move the other pages one at a time, each in its own commit.
4. Build `SegmentedControl` and `Modal`, then move the photo viewer to `Modal`.
5. Split the biggest files along the new pieces: `TripForm.tsx` (995 lines), `PhotoTripBuilder.tsx` (757), `CollageMaker.tsx` (664), `TripPhotos.tsx` (555).

**Decide with the owner first:** build on the existing CSS classes (recommended: the look is already settled, with no new dependency), or add a headless library such as Radix for dialogs, menus and comboboxes. Also whether a page listing every component is wanted; if so, keep it out of production.

**Done when:** no page writes `btn` classes or `role="alert"` by hand, the checks pass, and before/after screenshots match in light and dark, on desktop and phone.

---

## 2. Auth review

### Why the session never ends

This is how Supabase works by default, and the app never changes it:

- The **access token** does expire (one hour by default; **Check** the project's value).
- The **refresh token** doesn't expire by time. `lib/supabase/middleware.ts` uses it to get a new access token on each visit.
- The **cookie** holding both lasts 400 days, the `@supabase/ssr` default, and is renewed with the session.

So a browser stays signed in until someone signs out. For a personal album that can be a fair choice, but it should be a decision.

**Options:**

- **A. Supabase's own session limits** (Authentication → Sessions: maximum length and inactivity). The strongest, since the server enforces it. **Check** the plan: these have needed a paid one.
- **B. Enforce it in the app:** the token carries `session_id` and the sign-in time (`amr`). The middleware can sign out sessions older than N days. Free, but it only protects the app's own pages: a stolen token still works against Supabase directly.
- **C. Shorter cookie** (`cookieOptions.maxAge`). Simple, and it ends the session after N days without a visit. It doesn't stop a copied token.

Recommended: C at about 30 days plus the cookie flags below, and A if the plan allows it. Ask the owner how long they want to stay signed in.

### Findings

**Fix before launch**

1. **Open redirect (confirmed).** The `next` check accepts anything that starts with `/` but not `//`. `/\evil.example` passes, and `new URL()` turns it into `http://evil.example/`; a tab after the first slash does the same. A crafted sign-in link could send someone to another site after they sign in. The check is copied in five files: `app/login/actions.ts`, `app/login/page.tsx`, `app/auth/callback/route.ts`, `app/welcome/page.tsx` and `app/profile/actions.ts`. Write one `safeNext()` in `lib/` that resolves the URL and compares its origin with the site's, and test it with those two cases.
2. **Session cookie readable by JavaScript.** The defaults are `httpOnly: false` and no `secure`. Nothing imports `lib/supabase/client.ts`, so the browser never needs the cookie: set `httpOnly: true`, and `secure: true` in production, in both `middleware.ts` and `server.ts` under `lib/supabase/`, then delete the unused client.
3. **Anyone can list profiles.** The policy "profiles are readable" is `using (true)` and the `anon` role can select. Anyone with the project's publishable key, which is not a secret, can read every username, display name, avatar and unit setting. Limit it to your own profile, plus people with a public trip. Needs a migration.
4. **No security headers.** `next.config.ts` sets none. Add `frame-ancestors 'none'`, `Referrer-Policy`, `X-Content-Type-Options` and a Content-Security-Policy. The CSP must allow the map tiles, R2, Supabase, Google avatars and the MapLibre worker. `Referrer-Policy` matters for `/v/<token>`, where the address itself is the secret.

**Smaller**

5. **Done.** "Cerrar sesión" signs out of this browser only (`scope: "local"`); Ajustes has "Cerrar sesión en todos los dispositivos" for the old behaviour.
6. After a remote sign-out, a copied access token still works until it expires. `getClaims()` checks the signature locally (the project signs with ES256) and doesn't ask Supabase. Normal, but know it. **Accepted** (noted on `getAuth()`); no change.
7. **Done.** `/wishes` is in `PROTECTED`.
8. **Done.** The middleware keeps the query in `next`.
9. **Done.** `getAuth()` in `lib/supabase/server.ts` returns the client, user id and email; each caller still decides how to stop (redirect or 401).
10. **Done** in `20261219000000_public_trips_private.sql` (run by hand). Trips, stops, excursions, photos and profiles are readable only by their owner; `/u/<username>/<slug>` reads through `get_public_trip()`, which leaves out `share_token` and photo `lat`/`lng`, like `get_shared_trip()`.
11. The 2 GB photo limit can be bypassed by calling the database directly (already noted in PLAN.md). **Left open**: a person can change a photo's `bytes` or insert a row without `/api/photos/finish`, and files uploaded with `/start` but never finished aren't counted. Closing it needs inserts done with the Supabase secret key on the server plus cleanup of unfinished uploads in R2. Fine while sign-up is invite-only.

**Check in the Supabase dashboard (owner)**

- Email + password sign-up: the app never uses it. Turn it off if the dashboard allows that without turning off email links; if not, make sure "Confirm email" is on. Otherwise someone who knows an invited address could register it first.
- Redirect URLs: exact addresses, no wide wildcards.
- Refresh token rotation and reuse detection are on.
- Email link lifetime, and rate limits.

**Already good:** every table has row-level security with tests in CI; every signed-in page calls `requireProfile()`; tokens are verified, not just decoded; sign-up is invite-only in the database; R2 keys are server-only and photo links last at most two hours.

**Done when:** 1 to 4 are fixed with tests, the session length is chosen and works, and the dashboard checks are noted here.

---

## 3. Deploy plan

Hosting is Vercel, importing `github.com/NoeliaIntriago/trip-atlas` (private). Nothing exists there yet. Steps marked **(owner)** need their accounts.

### Before

- [ ] Auth findings 1 to 4.
- [ ] Decide the address: the free `*.vercel.app` one, or a domain. A domain also helps with email and with the Google screen.
- [ ] Back up the database and check the Supabase plan. **Check:** free projects have no automatic backups and pause after about a week without use.

### Steps

1. **(owner)** Import the repo in Vercel. Use Node 22, as CI does, and the functions region closest to the Supabase project.
2. **(owner)** Add the environment variables for Production, pasted straight into Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL`: the final `https://` address. Without it, sign-in and share links point to `http://localhost:3000`. It is fixed at build time, so redeploy after changing it.
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
   - Optional: `NEXT_PUBLIC_MAP_STYLE_URL`, `GEOCODER_URL`
3. **(owner)** Supabase → Authentication → URL Configuration: set the Site URL to the new address, add `https://<address>/auth/callback`, and keep the localhost one for development.
4. **(owner)** Cloudflare R2 → bucket → CORS: allow `PUT` from the new address. Photos upload straight from the browser, so without this every upload fails.
5. **(owner)** Email links: **Check** Supabase's built-in email sender. It is meant for testing, has a very low limit and may only deliver to the project's team. Inviting people will probably need a custom SMTP provider, which usually needs a domain.
6. **Google sign-in screen.** The owner asked to be reminded: it shows `kgltbynevyxzevjoqpsg.supabase.co` instead of Trip Atlas. The free fix is Google's own button or One Tap with `signInWithIdToken`. It needs a code change, the new address in the Google client's allowed JavaScript origins, and the Google script in the CSP. Also publish the Google consent screen, so people who aren't test users can sign in.

### Know before you push

- After import, **each push to `main` goes live**, while migrations are run by hand. Run the migration first, and write it so the old code still works.
- Preview deployments would use the production database, and their sign-in would return to the production address. Keep previews without keys, or make a second Supabase project.

### Test on the live site

- [ ] Sign in with Google and with an email link. An address that isn't invited is refused.
- [ ] Open the email link in a different browser from the one that asked for it. **Check:** it probably fails, because the sign-in code is tied to the first browser. This matters on phones.
- [ ] "Agregar a la pantalla de inicio" on iPhone and Android: icon, name, opens the atlas. Sign in from inside it too.
- [ ] Upload photos, HEIC included. Move one, set a cover, delete a trip.
- [ ] Share link in a private window: no home, no photo locations. "Dejar de compartir" turns it off.
- [ ] Collage: download, and Share on a phone.
- [ ] Map and place search, both languages, light and dark, keyboard only.

**Going back:** Vercel can return to an earlier deployment at once. Migrations don't go back by themselves.

**Done when:** the list passes on the live site, and README and PLAN.md have the address.

---

## Other ideas

None of these was asked for. Roughly in order of value:

1. **`CLAUDE.md` in the repo** with the "How to work here" section, so each new session starts with it.
2. **Browser tests** (Playwright) for sign-in, creating a trip, uploading and sharing. Today the tests cover only logic and database rules; screens were checked by hand.
3. **Backups and export:** a scheduled database dump, and "Descargar mis datos". Original photos stay on the owner's devices; R2 holds only 2048 px copies.
4. **Error reporting** once it is live. Errors only reach the server log now.
5. **Delete my account**, if other people are invited.
6. **Types generated from the database**, replacing the `as unknown as Trip[]` casts.
7. Drawn or noted but not built: public profile, dragging stops into an excursion, the date filter as a phone sheet.

## Starting a session

Open Claude Code in `~/Projects/trip-atlas` and paste one:

> Read docs/HANDOFF.md and do section 2 (auth review). Confirm each finding first, then fix 1 to 4 with tests. Ask me how long sessions should last.

> Read docs/HANDOFF.md and do section 3 (deploy). Verify the items marked Check, then guide me through the steps that need my accounts, one at a time.

> Read docs/HANDOFF.md and do section 1 (component library). Start with the tokens and the Ajustes page, and show me before moving the rest.

When a section is finished, update it here, or delete it once PLAN.md covers it.
