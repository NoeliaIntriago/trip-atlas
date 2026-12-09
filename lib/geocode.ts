import type { Place } from "./types";

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    city?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
  };
};

/** Turn a Photon (photon.komoot.io) response into places, dropping duplicates. */
export function parsePhoton(json: unknown): Place[] {
  const features = (json as { features?: PhotonFeature[] })?.features ?? [];
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const f of features) {
    const p = f.properties ?? {};
    const [lng, lat] = f.geometry?.coordinates ?? [];
    const name = p.name ?? p.city;
    if (!name || typeof lat !== "number" || typeof lng !== "number") continue;
    const region = p.state && p.state !== name ? p.state : null;
    const label = [name, region, p.country].filter(Boolean).join(", ");
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({
      name,
      region,
      country: p.country ?? null,
      country_code: p.countrycode?.toUpperCase().slice(0, 2) ?? null,
      lat: Math.round(lat * 1e5) / 1e5,
      lng: Math.round(lng * 1e5) / 1e5,
      label,
    });
  }
  return out;
}

/**
 * The town or city at a point, from a Photon reverse lookup. Reverse results are often a
 * restaurant or a street, so the town is preferred over the feature's own name.
 */
export function parsePhotonReverse(json: unknown): Omit<Place, "lat" | "lng" | "label"> | null {
  const f = (json as { features?: (PhotonFeature & { properties: { county?: string; district?: string } })[] })
    ?.features?.[0];
  if (!f) return null;
  const p = f.properties ?? {};
  const town = ["city", "town", "village", "locality"].includes(p.type ?? "") ? p.name : undefined;
  const name = town ?? p.city ?? p.county ?? p.district ?? p.name;
  if (!name) return null;
  return {
    name,
    region: p.state && p.state !== name ? p.state : null,
    country: p.country ?? null,
    country_code: p.countrycode?.toUpperCase().slice(0, 2) ?? null,
  };
}
