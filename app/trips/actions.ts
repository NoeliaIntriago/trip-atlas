"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { tripFolder } from "@/lib/photos";
import { deletePrefix } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import { tripSchema } from "@/lib/validation";

/** error and fieldErrors hold keys under "errors" in messages/*.json. */
export type SaveState = { error?: string; fieldErrors?: Record<string, string> };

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

  const { stops, ...trip } = parsed.data;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_trip", { p_trip: trip, p_stops: stops });
  if (error || !id) {
    console.error(`save_trip failed: ${error?.code} ${error?.message}`);
    return {
      error: error?.code === "P0002" ? "notFound" : error?.code === "28000" ? "sessionEnded" : "saveFailed",
    };
  }
  revalidatePath("/atlas");
  revalidatePath(`/trips/${id}`);
  redirect(`/trips/${id}`);
}

/** "Hacer público" / "Hacer privado" from the trip page. */
export async function setTripPublic(form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const makePublic = form.get("public") === "1";
  const supabase = await createClient();
  const { error } = await supabase.from("trips").update({ is_public: makePublic }).eq("id", id.data);
  if (error) {
    console.error(`set public failed: ${error.code} ${error.message}`);
    redirect(`/trips/${id.data}?error=public`);
  }
  revalidatePath(`/trips/${id.data}`);
  revalidatePath("/atlas");
  redirect(`/trips/${id.data}`);
}

export async function deleteTrip(form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return;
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
