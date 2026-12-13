"use server";

import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { afterSignIn } from "@/lib/after-sign-in";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite"];

/**
 * Signs in with the token from an email link. Unlike the code in /auth/callback, the token needs
 * nothing stored in the browser that asked for the link, so the link works in any browser.
 */
export async function confirmSignIn(form: FormData) {
  const tokenHash = String(form.get("token_hash") ?? "");
  const type = String(form.get("type") ?? "email") as EmailOtpType;
  const next = safeNext(form.get("next"));
  if (!tokenHash || !TYPES.includes(type)) redirect("/login?error=linkExpired");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.user) {
    console.error(`email link sign-in failed: ${error?.code ?? error?.status} ${error?.message}`);
    redirect("/login?error=linkExpired");
  }
  redirect(await afterSignIn(supabase, data.user.id, next));
}
