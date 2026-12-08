"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homeSchema, profileSchema, usernameSchema } from "@/lib/validation";

/** error and fieldErrors hold keys under "profile.errors" in messages/*.json. */
export type ProfileState = { error?: string; fieldErrors?: Record<string, string>; saved?: number };

function safeNext(value: FormDataEntryValue | null) {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/atlas";
}

/** Is this username free? Used while typing; the save checks again. */
export async function checkUsername(raw: string): Promise<"available" | "taken" | "format"> {
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) return "format";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("username_available", { p_username: parsed.data });
  if (error) {
    console.error(`username check failed: ${error.code} ${error.message}`);
    return "available"; // don't block typing; the save will catch a clash
  }
  return data ? "available" : "taken";
}

/** Saves name, username and units. From the setup step it also marks setup as done and moves on. */
export async function saveProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const parsed = profileSchema.safeParse({
    display_name: form.get("display_name") ?? "",
    username: form.get("username") ?? "",
    units: form.get("units") ?? "km",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const fromSetup = form.get("setup") === "1";
  const { display_name, username, units } = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: display_name || null,
      username: username || null,
      units,
      ...(fromSetup ? { onboarded_at: new Date().toISOString() } : {}),
    })
    .eq("id", userId);
  if (error) {
    if (error.code === "23505") return { fieldErrors: { username: "usernameTaken" } };
    console.error(`save profile failed: ${error.code} ${error.message}`);
    return { error: "saveFailed" };
  }

  revalidatePath("/", "layout");
  if (fromSetup) redirect(safeNext(form.get("next")));
  return { saved: Date.now() };
}

/** "Skip for now": don't ask again, keep whatever the profile has. */
export async function skipSetup(form: FormData) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { error } = await supabase.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("id", userId);
  if (error) console.error(`skip setup failed: ${error.code} ${error.message}`);
  redirect(safeNext(form.get("next")));
}

/** Sets or replaces your home (from Ajustes). Returns false if it couldn't be saved. */
export async function saveHome(place: { name: string; lat: number; lng: number }): Promise<boolean> {
  const parsed = homeSchema.safeParse(place);
  if (!parsed.success) return false;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { error } = await supabase
    .from("homes")
    .upsert({ user_id: userId, ...parsed.data, updated_at: new Date().toISOString() });
  if (error) {
    console.error(`save home failed: ${error.code} ${error.message}`);
    return false;
  }
  revalidatePath("/", "layout");
  return true;
}

export async function removeHome(): Promise<boolean> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { error } = await supabase.from("homes").delete().eq("user_id", userId);
  if (error) {
    console.error(`remove home failed: ${error.code} ${error.message}`);
    return false;
  }
  revalidatePath("/", "layout");
  return true;
}
