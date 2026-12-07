import { NextResponse, type NextRequest } from "next/server";
import { isNotInvited } from "@/lib/auth-errors";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Magic links and Google sign-in land here with a one-time code. */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/atlas";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/atlas";

  // Google sign-up refused by the invite list comes back with an error instead of a code.
  if (!code && isNotInvited(searchParams.get("error_description"))) {
    return NextResponse.redirect(siteUrl("/login?error=notInvited"));
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // First sign-in: set up the profile once before going on.
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarded_at")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profile && !profile.onboarded_at) {
        return NextResponse.redirect(siteUrl(`/welcome?next=${encodeURIComponent(next)}`));
      }
      return NextResponse.redirect(siteUrl(next));
    }
  }
  return NextResponse.redirect(siteUrl("/login?error=callback"));
}
