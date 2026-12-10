import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signView } from "@/lib/r2";
import type { Trip } from "@/lib/types";

/** A photo ready to show: links are short-lived, so they're made on each page load. */
export type TripPhoto = {
  id: string;
  stopId: string | null;
  /** Local clock time "yyyy-mm-ddThh:mm:ss" from the camera, or null. */
  takenAt: string | null;
  width: number | null;
  height: number | null;
  thumb: string;
  src: string;
};

/** The trip's photos in route order: stop by stop, by time taken; photos without a stop last. */
export async function loadTripPhotos(supabase: SupabaseClient, trip: Pick<Trip, "id" | "stops">) {
  const { data, error } = await supabase
    .from("photos")
    .select("id,stop_id,taken_at,width,height,storage_key,thumb_key,created_at")
    .eq("trip_id", trip.id);
  if (error) {
    console.error(`load photos failed: ${error.code} ${error.message}`);
    return [];
  }
  return signPhotos(data, trip);
}

/** A photo row as stored: never its place, which pages don't need. */
export type PhotoRow = {
  id: string;
  stop_id: string | null;
  taken_at: string | null;
  width: number | null;
  height: number | null;
  storage_key: string;
  thumb_key: string | null;
  created_at: string;
};

/** Photo rows in route order, with fresh links to show them. */
export async function signPhotos(data: PhotoRow[], trip: Pick<Trip, "stops">) {
  const position = new Map(trip.stops.map((s) => [s.id, s.position]));
  const rank = (stopId: string | null) => (stopId && position.has(stopId) ? position.get(stopId)! : 1e9);
  const rows = [...data].sort(
    (a, b) =>
      rank(a.stop_id) - rank(b.stop_id) ||
      (a.taken_at ?? "9999").localeCompare(b.taken_at ?? "9999") ||
      a.created_at.localeCompare(b.created_at),
  );
  return Promise.all(
    rows.map(async (r): Promise<TripPhoto> => ({
      id: r.id,
      stopId: r.stop_id,
      takenAt: r.taken_at,
      width: r.width,
      height: r.height,
      thumb: await signView(r.thumb_key ?? r.storage_key),
      src: await signView(r.storage_key),
    })),
  );
}

/** Links to each trip's cover thumbnail (postcards), keyed by trip id. */
export async function coverThumbs(supabase: SupabaseClient, trips: Pick<Trip, "id" | "cover_photo_id">[]) {
  const ids = trips.map((t) => t.cover_photo_id).filter((id): id is string => !!id);
  if (!ids.length) return {};
  const { data, error } = await supabase.from("photos").select("trip_id,storage_key,thumb_key").in("id", ids);
  if (error) {
    console.error(`load covers failed: ${error.code} ${error.message}`);
    return {};
  }
  const entries = await Promise.all(
    data.map(async (p) => [p.trip_id, await signView(p.thumb_key ?? p.storage_key)] as const),
  );
  return Object.fromEntries(entries) as Record<string, string>;
}
