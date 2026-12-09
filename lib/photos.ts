import { z } from "zod";
import { stayEnds } from "@/lib/excursions";
import { haversineKm } from "@/lib/geo";

/** Long edge of the display image and the thumbnail, in pixels. */
export const DISPLAY_EDGE = 2048;
export const THUMB_EDGE = 480;
/** Largest photo file accepted before resizing (what the person picks). */
export const MAX_INPUT_BYTES = 30 * 1024 * 1024;
/** Largest resized files accepted in storage. A 2048 px JPEG is well under these. */
export const MAX_DISPLAY_BYTES = 6 * 1024 * 1024;
export const MAX_THUMB_BYTES = 1024 * 1024;
/** Storage each person can use for photos (about 3,000 photos). */
export const QUOTA_BYTES = 2 * 1024 ** 3;
/** A photo goes to a stop by GPS only if it was taken this close to it. */
export const NEAR_STOP_KM = 30;
/** Stops this much farther than the nearest one still count as the same place. */
export const SAME_PLACE_KM = 3;

export const photoKeys = (userId: string, tripId: string, photoId: string) => ({
  storage_key: `u/${userId}/${tripId}/${photoId}.jpg`,
  thumb_key: `u/${userId}/${tripId}/${photoId}-t.jpg`,
});
export const tripFolder = (userId: string, tripId: string) => `u/${userId}/${tripId}/`;

const sourceHash = z.string().regex(/^[0-9a-f]{64}$/);

export const startSchema = z.object({
  tripId: z.uuid(),
  sourceHash,
  bytes: z.number().int().positive().max(MAX_DISPLAY_BYTES),
  thumbBytes: z.number().int().positive().max(MAX_THUMB_BYTES),
});

export const finishSchema = z.object({
  tripId: z.uuid(),
  photoId: z.uuid(),
  sourceHash,
  /** A stop chosen in the browser (suggested stops); without it, the server picks one. */
  stopId: z.uuid().nullable().optional(),
  width: z.number().int().positive().max(20000),
  height: z.number().int().positive().max(20000),
  /** Local clock time "yyyy-mm-ddThh:mm:ss", no time zone. */
  takenAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/)
    .nullable(),
  // Rounded to about 100 m: enough to find the stop, without pinpointing where you were.
  lat: z
    .number()
    .min(-90)
    .max(90)
    .nullable()
    .transform((v) => (v === null ? null : Math.round(v * 1000) / 1000)),
  lng: z
    .number()
    .min(-180)
    .max(180)
    .nullable()
    .transform((v) => (v === null ? null : Math.round(v * 1000) / 1000)),
});

type StopLike = {
  id: string;
  position: number;
  lat: number;
  lng: number;
  arrived_on: string | null;
  departed_on: string | null;
  excursion_id?: string | null;
};
type ExcursionLike = { id: string; left_on: string | null; back_on: string | null };

/** Another photo of the trip that already has a stop, to place a photo between its neighbours. */
export type Neighbour = { takenAt: string; stopId: string };

/**
 * The stop a photo belongs to. Candidates are the nearest stop within NEAR_STOP_KM of where it
 * was taken (and any stop at the same place), or, without a location, the stops you were at that day. When several fit (a day with
 * many stops, or a place visited twice), the photo goes between its neighbours in time: after
 * the stop of the photo just before it and before the stop of the photo just after.
 * Without neighbours: the nearest stop by GPS, or by date the stop arrived at that day.
 */
export function matchStop(
  photo: { lat: number | null; lng: number | null; takenAt: string | null },
  stops: StopLike[],
  endDate: string | null,
  neighbours: Neighbour[] = [],
  excursions: ExcursionLike[] = [],
): string | null {
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  const pos = new Map(ordered.map((s, i) => [s.id, i]));
  const { candidates: all, byGps } = stopCandidates(photo, ordered, endDate, excursions);
  // On an excursion day you were out on it, not at the base: its places come first.
  const out = byGps ? [] : all.filter((id) => ordered.find((s) => s.id === id)?.excursion_id);
  const candidates = out.length ? out : all;
  if (candidates.length <= 1) return candidates[0] ?? null;

  if (photo.takenAt) {
    const t = photo.takenAt;
    let prev: Neighbour | null = null;
    let next: Neighbour | null = null;
    for (const n of neighbours) {
      if (!pos.has(n.stopId)) continue;
      if (n.takenAt <= t && (!prev || n.takenAt > prev.takenAt)) prev = n;
      if (n.takenAt > t && (!next || n.takenAt < next.takenAt)) next = n;
    }
    if (prev || next) {
      const lo = prev ? pos.get(prev.stopId)! : -Infinity;
      const hi = next ? pos.get(next.stopId)! : Infinity;
      const fits = candidates.filter((id) => lo <= pos.get(id)! && pos.get(id)! <= hi);
      if (fits.length) {
        // Closest to where you were just before (or, with nothing before, just after).
        const anchor = prev ? lo : hi;
        return fits.reduce((a, b) => (Math.abs(pos.get(b)! - anchor) < Math.abs(pos.get(a)! - anchor) ? b : a));
      }
    }
  }
  return byGps ? candidates[0] : candidates[candidates.length - 1];
}

/** The stops a photo could belong to (see matchStop), nearest or in visit order. */
export function stopCandidates(
  photo: { lat: number | null; lng: number | null; takenAt: string | null },
  stops: StopLike[],
  endDate: string | null,
  excursions: ExcursionLike[] = [],
) {
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  let candidates: string[] = [];
  let byGps = false;
  if (photo.lat !== null && photo.lng !== null) {
    const here = { lat: photo.lat, lng: photo.lng };
    const near = ordered
      .map((s) => ({ id: s.id, km: haversineKm(here, s) }))
      .filter((s) => s.km <= NEAR_STOP_KM)
      .sort((a, b) => a.km - b.km);
    // Only the nearest place competes (the same place visited twice), not a town nearby.
    candidates = near.filter((s) => s.km <= near[0].km + SAME_PLACE_KM).map((s) => s.id);
    byGps = candidates.length > 0;
  }
  if (!byGps && photo.takenAt) {
    const day = photo.takenAt.slice(0, 10);
    const leave = stayEnds(ordered, endDate, excursions);
    candidates = ordered
      .filter((s, i) => s.arrived_on && s.arrived_on <= day && day <= (leave[i] ?? s.arrived_on))
      .map((s) => s.id);
  }
  return { candidates, byGps };
}

export type PlacedPhoto = {
  id: string;
  stopId: string | null;
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
};

/**
 * Stops for a batch of just-uploaded photos, once all of them are in (they upload in parallel,
 * so each was matched without knowing the others). Photos with one possible stop are placed
 * first; the rest go between their neighbours in time, earliest first.
 */
export function rematchStops(
  batch: string[],
  photos: PlacedPhoto[],
  stops: StopLike[],
  endDate: string | null,
  excursions: ExcursionLike[] = [],
) {
  const inBatch = new Set(batch);
  const neighbours: Neighbour[] = photos
    .filter((p) => !inBatch.has(p.id) && p.stopId && p.takenAt)
    .map((p) => ({ takenAt: p.takenAt!, stopId: p.stopId! }));
  const result = new Map<string, string | null>();
  const unsure: PlacedPhoto[] = [];
  for (const p of photos.filter((p) => inBatch.has(p.id))) {
    const { candidates } = stopCandidates(p, stops, endDate, excursions);
    if (candidates.length > 1) unsure.push(p);
    else {
      result.set(p.id, candidates[0] ?? null);
      if (candidates[0] && p.takenAt) neighbours.push({ takenAt: p.takenAt, stopId: candidates[0] });
    }
  }
  unsure.sort((a, b) => (a.takenAt ?? "9999").localeCompare(b.takenAt ?? "9999"));
  for (const p of unsure) {
    const id = matchStop(p, stops, endDate, neighbours, excursions);
    result.set(p.id, id);
    if (id && p.takenAt) neighbours.push({ takenAt: p.takenAt, stopId: id });
  }
  return result;
}
