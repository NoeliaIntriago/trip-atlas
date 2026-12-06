"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { tripSchema } from "@/lib/validation";

export type SaveState = { error?: string; fieldErrors?: Record<string, string> };

export async function saveTrip(_: SaveState, form: FormData): Promise<SaveState> {
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("payload") ?? ""));
  } catch {
    return { error: "Something went wrong reading the form. Reload and try again." };
  }
  const parsed = tripSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      fieldErrors[key] ??= issue.message;
    }
    return { error: parsed.error.issues[0]?.message ?? "Check the form", fieldErrors };
  }

  const { stops, ...trip } = parsed.data;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_trip", { p_trip: trip, p_stops: stops });
  if (error || !id) {
    console.error("save_trip failed", error);
    return {
      error:
        error?.code === "P0002"
          ? "This trip no longer exists."
          : error?.code === "28000"
            ? "Your session ended. Sign in again."
            : "Couldn't save the trip. Try again.",
    };
  }
  revalidatePath("/atlas");
  redirect(`/atlas#trip-${id}`);
}

export async function deleteTrip(form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("trips").delete().eq("id", id.data);
  if (error) {
    console.error("delete trip failed", error);
    redirect(`/trips/${id.data}/edit?error=delete`);
  }
  revalidatePath("/atlas");
  redirect("/atlas");
}
