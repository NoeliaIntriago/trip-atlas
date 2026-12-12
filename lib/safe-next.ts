import { env } from "@/lib/env";

const FALLBACK = "/atlas";

/**
 * Where to go after signing in: a path on this site, or "/atlas". The value is resolved the way a
 * browser would resolve it, so tricks like "/\evil.example" or "/<tab>/evil.example", which a
 * browser reads as another site, are refused instead of trusted for starting with "/".
 */
export function safeNext(value: unknown, base = env.siteUrl): string {
  if (typeof value !== "string" || !value.startsWith("/")) return FALLBACK;
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return FALLBACK;
  }
  if (url.origin !== new URL(base).origin) return FALLBACK;
  // "/..//evil.example" resolves to the path "//evil.example", which is another site again.
  if (url.pathname.startsWith("//")) return FALLBACK;
  return url.pathname + url.search + url.hash;
}
