import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Where to go right after signing in: the one-time profile setup first, then `next`. */
export async function afterSignIn(supabase: SupabaseClient, userId: string, next: string) {
  const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", userId).maybeSingle();
  return profile && !profile.onboarded_at ? `/welcome?next=${encodeURIComponent(next)}` : next;
}
