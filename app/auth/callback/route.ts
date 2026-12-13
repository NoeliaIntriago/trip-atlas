import { NextResponse, type NextRequest } from "next/server";
import { isNotInvited } from "@/lib/auth-errors";
import { siteUrl } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/** Magic links and Google sign-in land here with a one-time code. */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  // Google sign-up refused by the invite list comes back with an error instead of a code.
  if (!code && isNotInvited(searchParams.get("error_description"))) {
    return NextResponse.redirect(siteUrl("/login?error=notInvited"));
  }

  if (!code) {
    // An old or already-used email link comes back with error_code=otp_expired and no code.
    const reason = searchParams.get("error_code") ?? searchParams.get("error") ?? "no code";
    console.error(`sign-in callback without a code: ${reason}`);
    return NextResponse.redirect(siteUrl(`/login?error=${reason === "otp_expired" ? "linkExpired" : "callback"}`));
  }

  {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error(`sign-in callback failed: ${error.code ?? error.status} ${error.message}`);
      // The one-time key that pairs the link with the browser that asked for it isn't here:
      // the link was opened in another browser, app or device.
      if (error.code === "pkce_code_verifier_not_found") {
        return NextResponse.redirect(siteUrl("/login?error=otherBrowser"));
      }
      if (
        error.code === "flow_state_not_found" ||
        error.code === "flow_state_expired" ||
        error.code === "otp_expired"
      ) {
        return NextResponse.redirect(siteUrl("/login?error=linkExpired"));
      }
    } else {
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
