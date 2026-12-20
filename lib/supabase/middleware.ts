import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env, siteUrl } from "@/lib/env";
import { sessionCookie } from "@/lib/supabase/cookies";

const PROTECTED = ["/atlas", "/trips", "/welcome", "/settings", "/wishes"];

/** Refreshes the auth session on every request and guards private pages. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, sessionCookie(options)));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Don't put code between createServerClient and getClaims: it refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  if (!signedIn && PROTECTED.some((p) => path === p || path.startsWith(p + "/"))) {
    // Keep the query too, so /trips/new?wish=… still has its wish after signing in.
    const next = path + request.nextUrl.search;
    return NextResponse.redirect(siteUrl(`/login?next=${encodeURIComponent(next)}`));
  }
  if (signedIn && path === "/login") {
    return NextResponse.redirect(siteUrl("/atlas"));
  }
  return response;
}
