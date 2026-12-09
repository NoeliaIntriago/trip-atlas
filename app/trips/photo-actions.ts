"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteObject } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

/** Result of a photo action; error is a key under "photos.errors". */
export type PhotoActionResult = { ok: true } | { ok: false; error: string };

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: (data?.claims?.sub as string | undefined) ?? null };
}

function refresh(tripId: string) {
  revalidatePath(`/trips/${tripId}`);
  revalidatePath(`/trips/${tripId}/edit`);
  revalidatePath("/atlas");
}

export async function deletePhoto(photoId: string): Promise<PhotoActionResult> {
  if (!z.uuid().safeParse(photoId).success) return { ok: false, error: "server" };
  const { supabase, userId } = await signedIn();
  if (!userId) return { ok: false, error: "auth" };
  const { data, error } = await supabase
    .from("photos")
    .delete()
    .eq("id", photoId)
    .eq("user_id", userId)
    .select("trip_id,storage_key,thumb_key");
  if (error || !data?.length) {
    if (error) console.error(`delete photo failed: ${error.code} ${error.message}`);
    return { ok: false, error: "server" };
  }
  const [row] = data;
  // The row is gone (and the cover cleared by the database); now the files.
  await Promise.all([row.storage_key, row.thumb_key].filter(Boolean).map((k) => deleteObject(k!))).catch((e) =>
    console.error(`delete photo files failed: ${(e as Error).message}`),
  );
  refresh(row.trip_id);
  return { ok: true };
}

export async function setPhotoStop(photoId: string, stopId: string | null): Promise<PhotoActionResult> {
  if (!z.uuid().safeParse(photoId).success || (stopId !== null && !z.uuid().safeParse(stopId).success)) {
    return { ok: false, error: "server" };
  }
  const { supabase, userId } = await signedIn();
  if (!userId) return { ok: false, error: "auth" };
  // The database refuses a stop from another trip.
  const { data, error } = await supabase
    .from("photos")
    .update({ stop_id: stopId })
    .eq("id", photoId)
    .eq("user_id", userId)
    .select("trip_id");
  if (error || !data?.length) {
    if (error) console.error(`move photo failed: ${error.code} ${error.message}`);
    return { ok: false, error: "server" };
  }
  refresh(data[0].trip_id);
  return { ok: true };
}

/** photoId null removes the cover. */
export async function setCover(tripId: string, photoId: string | null): Promise<PhotoActionResult> {
  if (!z.uuid().safeParse(tripId).success || (photoId !== null && !z.uuid().safeParse(photoId).success)) {
    return { ok: false, error: "server" };
  }
  const { supabase, userId } = await signedIn();
  if (!userId) return { ok: false, error: "auth" };
  // The database refuses a photo from another trip.
  // A new cover starts centred.
  const { data, error } = await supabase
    .from("trips")
    .update({ cover_photo_id: photoId, cover_x: 50, cover_y: 50 })
    .eq("id", tripId)
    .eq("user_id", userId)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error(`set cover failed: ${error.code} ${error.message}`);
    return { ok: false, error: "server" };
  }
  refresh(tripId);
  return { ok: true };
}

/** Which point of the cover stays in view, in percent from the left and top. */
export async function setCoverFocus(tripId: string, x: number, y: number): Promise<PhotoActionResult> {
  const pct = z.number().int().min(0).max(100);
  if (!z.uuid().safeParse(tripId).success || !pct.safeParse(x).success || !pct.safeParse(y).success) {
    return { ok: false, error: "server" };
  }
  const { supabase, userId } = await signedIn();
  if (!userId) return { ok: false, error: "auth" };
  const { data, error } = await supabase
    .from("trips")
    .update({ cover_x: x, cover_y: y })
    .eq("id", tripId)
    .eq("user_id", userId)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error(`set cover focus failed: ${error.code} ${error.message}`);
    return { ok: false, error: "server" };
  }
  refresh(tripId);
  return { ok: true };
}
