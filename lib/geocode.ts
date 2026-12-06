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
