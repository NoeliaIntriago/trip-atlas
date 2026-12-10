import { siteUrl } from "@/lib/env";

/** A trip's "Compartir con enlace" link: /v/<secret>. */
export function sharedTripUrl(token: string) {
  return siteUrl(`/v/${encodeURIComponent(token)}`).toString();
}

/** A public trip's link: /u/<username>/<trip-slug>. */
export function publicTripUrl(username: string, slug: string) {
  return siteUrl(`/u/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`).toString();
}
