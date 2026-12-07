// Public env vars must be referenced literally so Next.js can inline them.
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  mapStyle: process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/liberty",
  mapStyleDark: process.env.NEXT_PUBLIC_MAP_STYLE_URL_DARK ?? "https://tiles.openfreemap.org/styles/dark",
};

/** Absolute URL on this site. Redirects use this instead of the request's own
 *  address, which is 0.0.0.0 when the dev server runs in Docker. */
export function siteUrl(path: string) {
  return new URL(path, env.siteUrl);
}
