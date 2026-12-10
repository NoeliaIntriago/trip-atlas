import { haversineKm } from "@/lib/geo";

/** A photo as read on the device, before uploading. */
export type ReadPhoto = { key: string; takenAt: string | null; lat: number | null; lng: number | null };

/** A suggested stop: photos taken close together. */
export type Cluster = {
  id: string;
  lat: number;
  lng: number;
  keys: string[];
  /** First and last day a photo was taken there (yyyy-mm-dd), if the photos have dates. */
  from: string | null;
  to: string | null;
};

/** Photos within this distance of a stop's centre join it. */
export const CLUSTER_KM = 10;
/** Stops closer than this get an "Unir con …" suggestion. */
export const NEAR_KM = 40;

const day = (t: string | null) => (t ? t.slice(0, 10) : null);
const byTime = (a: ReadPhoto, b: ReadPhoto) => (a.takenAt ?? "9999").localeCompare(b.takenAt ?? "9999");

function span(keys: string[], photos: Map<string, ReadPhoto>) {
  const days = keys
    .map((k) => day(photos.get(k)?.takenAt ?? null))
    .filter((d): d is string => !!d)
    .sort();
  return { from: days[0] ?? null, to: days[days.length - 1] ?? null };
}

/**
 * Groups photos with a location into stops, oldest first: each photo joins the nearest stop
 * within CLUSTER_KM, or starts a new one. Places visited twice stay one stop.
 * Photos without a location are returned apart.
 */
export function suggestStops(
  list: ReadPhoto[],
  makeId: () => string = () => crypto.randomUUID(),
  radiusKm: number = CLUSTER_KM,
) {
  const photos = new Map(list.map((p) => [p.key, p]));
  const located = list.filter((p) => p.lat !== null && p.lng !== null).sort(byTime);
  const groups: { id: string; lat: number; lng: number; keys: string[] }[] = [];
  for (const p of located) {
    const here = { lat: p.lat!, lng: p.lng! };
    let best: (typeof groups)[number] | null = null;
    let bestKm = Infinity;
    for (const g of groups) {
      const km = haversineKm(here, g);
      if (km <= radiusKm && km < bestKm) [best, bestKm] = [g, km];
    }
    if (best) {
      const n = best.keys.length;
      best.lat = (best.lat * n + here.lat) / (n + 1);
      best.lng = (best.lng * n + here.lng) / (n + 1);
      best.keys.push(p.key);
    } else groups.push({ id: makeId(), ...here, keys: [p.key] });
  }
  const clusters: Cluster[] = groups.map((g) => ({
    ...g,
    lat: Math.round(g.lat * 1000) / 1000,
    lng: Math.round(g.lng * 1000) / 1000,
    ...span(g.keys, photos),
  }));
  const unlocated = list
    .filter((p) => p.lat === null || p.lng === null)
    .sort(byTime)
    .map((p) => p.key);
  return { clusters, unlocated };
}

/** For each stop, the closest other stop if it's within NEAR_KM. */
export function nearStops(clusters: Cluster[]) {
  const out: Record<string, string> = {};
  for (const a of clusters) {
    let best: string | null = null;
    let bestKm = NEAR_KM;
    for (const b of clusters) {
      if (a.id === b.id) continue;
      const km = haversineKm(a, b);
      if (km <= bestKm) [best, bestKm] = [b.id, km];
    }
    if (best) out[a.id] = best;
  }
  return out;
}

/** Puts `from`'s photos into `into` (keeping into's place), recomputing its days. */
export function mergeInto(clusters: Cluster[], from: string, into: string, photos: ReadPhoto[]): Cluster[] {
  const a = clusters.find((c) => c.id === from);
  const b = clusters.find((c) => c.id === into);
  if (!a || !b) return clusters;
  const keys = [...b.keys, ...a.keys];
  const merged = { ...b, keys, ...span(keys, new Map(photos.map((p) => [p.key, p]))) };
  return clusters.filter((c) => c.id !== from).map((c) => (c.id === into ? merged : c));
}

/** Stops in the order they were first visited. */
export function inVisitOrder(clusters: Cluster[]) {
  return [...clusters].sort((a, b) => (a.from ?? "9999").localeCompare(b.from ?? "9999"));
}

/** The stop you were at on `takenAt`'s day (the one you arrived at, on a travel day), else null. */
export function stopForDay(takenAt: string | null, clusters: Cluster[]) {
  const d = day(takenAt);
  if (!d) return null;
  let found: string | null = null;
  for (const c of inVisitOrder(clusters)) if (c.from && c.to && c.from <= d && d <= c.to) found = c.id;
  return found;
}

/** First and last day among all photos. */
export function photosSpan(photos: ReadPhoto[]) {
  return span(
    photos.map((p) => p.key),
    new Map(photos.map((p) => [p.key, p])),
  );
}

/**
 * "Perú, marzo de 2026" · "Perú y Bolivia, marzo – abril de 2026" · "Japan, March 2026".
 * Countries in order of visit; null when there's nothing to go on.
 */
export function tripNameSuggestion(countries: string[], from: string | null, to: string | null, locale: string) {
  const uniq = [...new Set(countries.filter(Boolean))];
  const and = locale === "en" ? " and " : " y ";
  const place =
    uniq.length === 0
      ? ""
      : uniq.length <= 2
        ? uniq.join(and)
        : `${uniq.slice(0, -1).join(", ")}${and}${uniq[uniq.length - 1]}`;
  let when = "";
  if (from) {
    const d1 = new Date(from + "T00:00:00Z");
    const d2 = new Date((to ?? from) + "T00:00:00Z");
    const fmt = (d: Date, o: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" }).format(d);
    if (d1.getUTCFullYear() !== d2.getUTCFullYear())
      when = `${fmt(d1, { month: "long", year: "numeric" })} – ${fmt(d2, { month: "long", year: "numeric" })}`;
    else if (d1.getUTCMonth() !== d2.getUTCMonth())
      when = `${fmt(d1, { month: "long" })} – ${fmt(d2, { month: "long", year: "numeric" })}`;
    else when = fmt(d1, { month: "long", year: "numeric" });
  }
  const text = [place, when].filter(Boolean).join(", ");
  return text ? text[0].toUpperCase() + text.slice(1) : null;
}

/** A suggested excursion: photos leave a stop and come back to it later. */
export type Outing = {
  /** Stable while the photos stay put: the base and its places. */
  id: string;
  base: string;
  places: string[];
  /** The day of the first photo away, and the day of the first photo back at the base. */
  from: string | null;
  to: string | null;
};

/**
 * Excursions in the photos' time order: stop A, then other stops, then A again, where those
 * other stops show up nowhere else on the trip. Cuenca → Ingapirca → Gualaceo → Cuenca gives
 * one excursion from Cuenca; Cuenca → Ingapirca → Guayaquil gives none.
 */
export function findExcursions(visits: { stop: string; takenAt: string }[]): Outing[] {
  const runs: { stop: string; at: string }[] = [];
  for (const v of [...visits].sort((a, b) => a.takenAt.localeCompare(b.takenAt)))
    if (runs[runs.length - 1]?.stop !== v.stop) runs.push({ stop: v.stop, at: v.takenAt });
  const out: Outing[] = [];
  let i = 0;
  while (i < runs.length) {
    const base = runs[i].stop;
    const j = runs.findIndex((r, k) => k > i + 1 && r.stop === base);
    if (j < 0) {
      i++;
      continue;
    }
    const places = [...new Set(runs.slice(i + 1, j).map((r) => r.stop))];
    const elsewhere = [...runs.slice(0, i), ...runs.slice(j + 1)].some((r) => places.includes(r.stop));
    if (elsewhere) {
      i++;
      continue;
    }
    out.push({ id: `${base}:${places.join(",")}`, base, places, from: day(runs[i + 1].at), to: day(runs[j].at) });
    i = j;
  }
  return out;
}

/** Photos this close together stay one place when a stop is split. */
export const SPLIT_KM = 2;

/**
 * "Separar": one stop's photos grouped again, closer (two towns next to each other, like
 * Gualaceo and Chordeleg). The first part keeps the stop's id. One part means it can't be split.
 */
export function splitCluster(c: Cluster, photos: ReadPhoto[], makeId: () => string = () => crypto.randomUUID()) {
  const mine = photos.filter((p) => c.keys.includes(p.key));
  let first = true;
  return suggestStops(mine, () => (first ? ((first = false), c.id) : makeId()), SPLIT_KM).clusters;
}
