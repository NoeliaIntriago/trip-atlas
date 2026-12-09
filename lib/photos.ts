import { z } from "zod";
import { departures, haversineKm } from "@/lib/geo";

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
};

/**
 * Which stop a photo belongs to: the nearest stop within NEAR_STOP_KM if the photo has GPS;
 * otherwise the stop you were at on the day it was taken (on a travel day, the stop you arrived at);
 * otherwise none.
 */
export function matchStop(
  photo: { lat: number | null; lng: number | null; takenAt: string | null },
  stops: StopLike[],
  endDate: string | null,
): string | null {
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  if (photo.lat !== null && photo.lng !== null) {
    const here = { lat: photo.lat, lng: photo.lng };
    let best: { id: string; km: number } | null = null;
    for (const s of ordered) {
      const km = haversineKm(here, s);
      if (km <= NEAR_STOP_KM && (!best || km < best.km)) best = { id: s.id, km };
    }
    if (best) return best.id;
  }
  if (photo.takenAt) {
    const day = photo.takenAt.slice(0, 10);
    const leave = departures(ordered, endDate);
    let found: string | null = null;
    ordered.forEach((s, i) => {
      if (s.arrived_on && s.arrived_on <= day && day <= (leave[i] ?? s.arrived_on)) found = s.id;
    });
    return found;
  }
  return null;
}
