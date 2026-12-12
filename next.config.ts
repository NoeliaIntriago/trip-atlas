import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const dev = process.env.NODE_ENV !== "production";
const origin = (url: string | undefined) => {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
};

// Where the browser may load things from. The map style (OpenFreeMap by default, also used by the
// dark style), photos on R2 (signed links to view them and to upload with PUT), Google avatars.
const mapHosts = ["https://tiles.openfreemap.org", origin(process.env.NEXT_PUBLIC_MAP_STYLE_URL)];
const r2 = "https://*.r2.cloudflarestorage.com";
const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL);
const list = (...hosts: (string | null)[]) => [...new Set(hosts.filter(Boolean))].join(" ");

const csp = [
  "default-src 'self'",
  // Next.js writes inline scripts without a nonce. HEIC photos are converted in a worker that
  // compiles WebAssembly and uses eval (heic-to/next), so both are allowed.
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'`,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${list("'self'", "data:", "blob:", r2, "https://*.googleusercontent.com", supabase, ...mapHosts)}`,
  "font-src 'self' data:",
  `connect-src ${list("'self'", "blob:", r2, supabase, ...mapHosts, dev ? "ws:" : null)}`,
  // The MapLibre worker is served from /maplibre; the HEIC converter starts its worker from a blob.
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // A secret link's address is the secret (/v/<token>): never send it to another site.
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets a check build run beside the dev server without
  // overwriting its .next folder (e.g. NEXT_DIST_DIR=.next-check npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
