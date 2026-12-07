"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isNotInvited } from "@/lib/auth-errors";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** error is a key under "login.errors" in messages/*.json. */
export type LoginState = { error?: "invalidEmail" | "sendFailed" | "notInvited"; sent?: string; resent?: boolean };

/** Only allow redirects back into this site. */
function safeNext(value: FormDataEntryValue | null) {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/atlas";
}

function callbackUrl(next: string) {
  return `${env.siteUrl}/auth/callback?next=${encodeURIComponent(next)}`;
}

export async function sendMagicLink(_: LoginState, form: FormData): Promise<LoginState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { error: "invalidEmail" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: callbackUrl(safeNext(form.get("next"))) },
  });
  if (error) {
    if (isNotInvited(error.message)) return { error: "notInvited" };
    console.error(`magic link failed: ${error.code ?? error.status} ${error.message}`);
    return { error: "sendFailed", sent: form.get("resend") ? email.data : undefined };
  }
  return { sent: email.data, resent: Boolean(form.get("resend")) };
}

export async function signInWithGoogle(form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(safeNext(form.get("next"))) },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}
