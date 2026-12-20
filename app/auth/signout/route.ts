import { NextResponse } from "next/server";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Signs out of this browser only, unless the form asks for every device ("scope" = "global").
 * Supabase's default is every device, which surprised people signing out of one phone.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const scope = form?.get("scope") === "global" ? "global" : "local";
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope });
  if (error) console.error(`sign out (${scope}) failed: ${error.code} ${error.message}`);
  return NextResponse.redirect(siteUrl("/login"), { status: 303 });
}
