"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { tripFolder } from "@/lib/photos";
import { deletePrefix } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import { tripSchema } from "@/lib/validation";

/** error and fieldErrors hold keys under "errors" in messages/*.json. */
export type SaveState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Set instead of leaving the page when photos are waiting to upload. */
  savedId?: string;
};

export async function saveTrip(_: SaveState, form: FormData): Promise<SaveState> {
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("payload") ?? ""));
  } catch {
    return { error: "badForm" };
  }
  const parsed = tripSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    const known = (m: string) => (/^[a-zA-Z]+$/.test(m) ? m : "invalid");
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      fieldErrors[key] ??= known(issue.message);
    }
    return { error: known(parsed.error.issues[0]?.message ?? "invalid"), fieldErrors };
  }

  const { stops, excursions, ...trip } = parsed.data;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_trip", {
    p_trip: trip,
    p_stops: stops,
    p_excursions: excursions,
  });
  if (error || !id) {
    console.error(`save_trip failed: ${error?.code} ${error?.message}`);
    return {
      error: error?.code === "P0002" ? "notFound" : error?.code === "28000" ? "sessionEnded" : "saveFailed",
    };
  }
  revalidatePath("/atlas");
  revalidatePath(`/trips/${id}`);
  // From "Por visitar" ("Ya lo visité"): the place leaves the list now that it's a trip. If this fails
  // the trip is still saved; the place just stays on the list.
  const wish = z.uuid().safeParse(form.get("wish"));
  if (wish.success && !parsed.data.id) {
    const { error: wishError } = await supabase.from("wishes").delete().eq("id", wish.data);
    if (wishError) console.error(`remove visited wish failed: ${wishError.code} ${wishError.message}`);
    revalidatePath("/wishes");
  }
  // Photos chosen in the editor upload next, on the same page.
  if (form.get("withPhotos") === "1") return { savedId: id as string };
  redirect(`/trips/${id}`);
}

/** Creates a trip from suggested stops (no redirect: its photos upload next). */
export async function createTrip(raw: unknown): Promise<{ id: string } | { error: string }> {
  const parsed = tripSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "invalid" };
  const { stops, excursions, ...trip } = parsed.data;
  if (trip.id) return { error: "invalid" };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_trip", {
    p_trip: trip,
    p_stops: stops,
    p_excursions: excursions,
  });
  if (error || !id) {
    console.error(`create trip failed: ${error?.code} ${error?.message}`);
    return { error: error?.code === "28000" ? "sessionEnded" : "saveFailed" };
  }
  revalidatePath("/atlas");
  return { id: id as string };
}

/**
 * "Compartir con enlace" (a new secret link), "Crear un enlace nuevo" (the old one stops
 * working) and "Dejar de compartir" (no link), from the trip page.
 */
export async function setShareLink(tripId: string, share: boolean) {
  const id = z.uuid().safeParse(tripId);
  if (!id.success) return;
  const supabase = await createClient();
  const token = share ? randomBytes(16).toString("base64url") : null;
  const { error } = await supabase.from("trips").update({ share_token: token }).eq("id", id.data);
  if (error) {
    console.error(`share link failed: ${error.code} ${error.message}`);
    redirect(`/trips/${id.data}?error=share`);
  }
  revalidatePath(`/trips/${id.data}`);
  redirect(`/trips/${id.data}`);
}

/** The star on a postcard or the trip page. Returns false if it couldn't be saved. */
export async function setFavorite(tripId: string, favorite: boolean): Promise<boolean> {
  const id = z.uuid().safeParse(tripId);
  if (!id.success) return false;
  const supabase = await createClient();
  const { error } = await supabase.from("trips").update({ is_favorite: favorite }).eq("id", id.data);
  if (error) {
    console.error(`favorite failed: ${error.code} ${error.message}`);
    return false;
  }
  revalidatePath("/atlas");
  revalidatePath(`/trips/${id.data}`);
  return true;
}

export async function deleteTrip(tripId: string) {
  const id = z.uuid().safeParse(tripId);
  if (!id.success) redirect("/atlas");
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) {
    console.error("delete trip: no session");
    redirect(`/trips/${id.data}/edit?error=delete`);
  }
  const { data: deleted, error } = await supabase
    .from("trips")
    .delete()
    .eq("id", id.data)
    .eq("user_id", userId)
    .select("id");
  if (error) {
    console.error(`delete trip failed: ${error.code} ${error.message}`);
    redirect(`/trips/${id.data}/edit?error=delete`);
  }
  // The photo rows went with the trip; now remove the files. A failure here only leaves
  // unused files behind, so the trip still counts as deleted.
  if (deleted?.length) {
    await deletePrefix(tripFolder(userId, id.data)).catch((e) =>
      console.error(`delete trip photos failed: ${(e as Error).message}`),
    );
  }
  revalidatePath("/atlas");
  redirect("/atlas");
}
