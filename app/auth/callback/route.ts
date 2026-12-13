import { NextResponse, type NextRequest } from "next/server";
import { afterSignIn } from "@/lib/after-sign-in";
import { isNotInvited } from "@/lib/auth-errors";
import { siteUrl } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/** Google sign-in and email links land here, with a one-time code (or, for email links, a token). */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  // Email links built from the token (see docs/PLAN.md, "Email links") go to the confirm page,
  // which signs in on a button press and works in any browser.
  const tokenHash = searchParams.get("token_hash");
  if (tokenHash) {
    const to = new URLSearchParams({ token_hash: tokenHash, type: searchParams.get("type") ?? "email", next });
    return NextResponse.redirect(siteUrl(`/auth/confirm?${to}`));
  }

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

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) return NextResponse.redirect(siteUrl(await afterSignIn(supabase, data.user.id, next)));

  console.error(`sign-in callback failed: ${error.code ?? error.status} ${error.message}`);
  // The one-time key that pairs the link with the browser that asked for it isn't here: the link
  // was opened in another browser, app or device. Links built from the token avoid this (above).
  if (error.code === "pkce_code_verifier_not_found") {
    return NextResponse.redirect(siteUrl("/login?error=otherBrowser"));
  }
  if (error.code === "flow_state_not_found" || error.code === "flow_state_expired" || error.code === "otp_expired") {
    return NextResponse.redirect(siteUrl("/login?error=linkExpired"));
  }
  return NextResponse.redirect(siteUrl("/login?error=callback"));
}
