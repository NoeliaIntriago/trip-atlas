"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** error is a key under "settings.inviteErrors" in messages/*.json. */
export type InviteState = {
  error?: "invalidEmail" | "limit" | "failed";
  invited?: string;
  already?: string;
};

export async function invitePerson(_: InviteState, form: FormData): Promise<InviteState> {
  const email = z.email().safeParse(
    String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!email.success) return { error: "invalidEmail" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invite_person", { p_email: email.data });
  if (error) {
    if (error.code === "22023") return { error: "invalidEmail" };
    if (error.code === "54000") return { error: "limit" };
    console.error(`invite failed: ${error.code} ${error.message}`);
    return { error: "failed" };
  }
  revalidatePath("/settings");
  return data === "already" ? { already: email.data } : { invited: email.data };
}

/** "Take back" a pending invite. Does nothing once they have an account. */
export async function cancelInvite(email: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_invite", { p_email: email });
  if (error) console.error(`cancel invite failed: ${error.code} ${error.message}`);
  revalidatePath("/settings");
}
