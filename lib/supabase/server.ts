import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { sessionCookie } from "@/lib/supabase/cookies";

/** Supabase client for server components, server actions and route handlers. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, sessionCookie(options)));
        } catch {
          // Called from a server component, which can't set cookies.
          // The middleware refreshes the session instead.
        }
      },
    },
  });
}

/**
 * A Supabase client plus who is signed in: their id and email, or null and "" when signed out.
 * Verifies the token's signature locally (it doesn't ask Supabase), so a token from a session that
 * was signed out elsewhere keeps working until it expires, within the hour.
 */
export async function getAuth() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = (data?.claims?.sub as string | undefined) ?? null;
  const email = (data?.claims?.email as string | undefined) ?? "";
  return { supabase, userId, email };
}

/** The signed-in user's id, or null. */
export async function getUserId() {
  return (await getAuth()).userId;
}
