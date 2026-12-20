import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "@/lib/supabase/server";
import { PROFILE_SELECT, type Home, type Profile } from "@/lib/types";

/**
 * The signed-in person and their profile, loaded once per request.
 * Sends signed-out visitors to the sign-in page.
 */
export const requireProfile = cache(async (next = "/atlas") => {
  const { supabase, userId, email } = await getAuth();
  if (!userId) redirect(`/login?next=${encodeURIComponent(next)}`);

  const [{ data, error }, homeRes] = await Promise.all([
    supabase.from("profiles").select(PROFILE_SELECT).eq("id", userId).maybeSingle(),
    supabase.from("homes").select("name,lat,lng").eq("user_id", userId).maybeSingle(),
  ]);
  if (error) console.error(`load profile failed: ${error.code} ${error.message}`);
  // Before the home migration runs the table doesn't exist: carry on without a home.
  if (homeRes.error) console.error(`load home failed: ${homeRes.error.code} ${homeRes.error.message}`);
  const home = (homeRes.data as Home | null) ?? null;
  const profile: Profile = (data as Profile | null) ?? {
    id: userId,
    username: null,
    display_name: null,
    avatar_url: null,
    units: "km",
    onboarded_at: null,
  };
  return { supabase, userId, email, profile, home };
});

/** The letter shown in the avatar when there is no photo. */
export function initialOf(p: Pick<Profile, "display_name" | "username">, email = "") {
  return (p.display_name || p.username || email || "?").trim().charAt(0).toUpperCase();
}
