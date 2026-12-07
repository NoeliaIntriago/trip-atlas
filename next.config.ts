import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets a check build run beside the dev server without
  // overwriting its .next folder (e.g. NEXT_DIST_DIR=.next-check npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default withNextIntl(nextConfig);
