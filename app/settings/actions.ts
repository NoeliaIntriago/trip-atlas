"use server";

import { revalidatePath } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { buildInviteEmail } from "@/lib/invite-email";
import { requireProfile } from "@/lib/profile";

/** error is a key under "settings.inviteErrors" in messages/*.json. */
export type InviteState = {
  error?: "invalidEmail" | "limit" | "failed";
  invited?: string;
  /** True when the invite email went out; false when it wasn't set up or failed (copy the message instead). */
  emailed?: boolean;
  already?: string;
};

export async function invitePerson(_: InviteState, form: FormData): Promise<InviteState> {
  const email = z.email().safeParse(
    String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!email.success) return { error: "invalidEmail" };

  const { supabase, profile, email: myEmail } = await requireProfile("/settings");
  const { data, error } = await supabase.rpc("invite_person", { p_email: email.data });
  if (error) {
    if (error.code === "22023") return { error: "invalidEmail" };
    if (error.code === "54000") return { error: "limit" };
    console.error(`invite failed: ${error.code} ${error.message}`);
    return { error: "failed" };
  }
  revalidatePath("/settings");
  if (data === "already") return { already: email.data };
  const name = profile.display_name || (profile.username ? `@${profile.username}` : myEmail);
  return { invited: email.data, emailed: await sendInviteEmail(email.data, name) };
}

/**
 * Emails the invite through Resend (https://resend.com/docs/api-reference/emails/send-email).
 * Needs RESEND_API_KEY and INVITE_EMAIL_FROM (an address on a domain verified in Resend). Without
 * them nothing is sent and the page shows the message to send by hand, as before.
 */
async function sendInviteEmail(to: string, inviter: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.INVITE_EMAIL_FROM;
  if (!key || !from) return false;
  const [t, locale] = await Promise.all([getTranslations("inviteEmail"), getLocale()]);
  const mail = buildInviteEmail(
    {
      subject: t("subject", { name: inviter }),
      preview: t("preview"),
      heading: t("heading", { name: inviter }),
      body: t("body", { email: to }),
      button: t("button"),
      linkHint: t("linkHint"),
      footer: t("footer"),
    },
    env.siteUrl,
    locale,
  );
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], ...mail }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return true;
    console.error(`invite email failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  } catch (e) {
    console.error(`invite email failed: ${e instanceof Error ? e.message : e}`);
  }
  return false;
}

/** "Take back" a pending invite. Does nothing once they have an account. */
export async function cancelInvite(email: string) {
  const { supabase } = await requireProfile("/settings");
  const { error } = await supabase.rpc("cancel_invite", { p_email: email });
  if (error) console.error(`cancel invite failed: ${error.code} ${error.message}`);
  revalidatePath("/settings");
}
