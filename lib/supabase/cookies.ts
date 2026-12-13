import { env } from "@/lib/env";

/** How long you stay signed in without a visit. Each visit that refreshes the session renews it. */
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

type CookieOptions = { maxAge?: number; httpOnly?: boolean; secure?: boolean; [key: string]: unknown };

/**
 * The options every auth cookie is set with. Only the server reads the session, so scripts in
 * the page never see it (httpOnly), it travels only over HTTPS when the site is on HTTPS (secure), and it
 * lasts 30 days instead of @supabase/ssr's 400, which ignores a shorter maxAge of its own.
 * A maxAge of 0 (signing out) is kept as it is.
 */
export function sessionCookie<T extends CookieOptions>(
  options: T | undefined,
  secure = env.siteUrl.startsWith("https://"),
): T {
  const maxAge = options?.maxAge;
  return {
    ...(options as T),
    httpOnly: true,
    secure,
    ...(maxAge === undefined || maxAge > 0 ? { maxAge: Math.min(maxAge ?? SESSION_MAX_AGE, SESSION_MAX_AGE) } : {}),
  };
}
