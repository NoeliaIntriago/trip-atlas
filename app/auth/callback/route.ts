import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Magic links and Google sign-in land here with a one-time code. */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/atlas";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/atlas";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(siteUrl(next));
  }
  return NextResponse.redirect(siteUrl("/login?error=callback"));
}
