import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { Suspense } from "react";
import { BackToTop } from "@/components/BackToTop";
import { NavProgress } from "@/components/NavProgress";
import { Toaster } from "@/components/ui/toast";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { isTheme, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

// Served from the app itself (variable font, all weights in one file) instead of
// fetched from Google Fonts at build time.
const archivo = localFont({
  src: "../node_modules/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  fallback: ["system-ui", "sans-serif"],
});

// Typewriter-style figures for the collage's place label (coordinates).
const plexMono = localFont({
  src: "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-plex-mono",
  fallback: ["ui-monospace", "monospace"],
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { default: "Trip Atlas", template: "%s · Trip Atlas" },
    description: t("description"),
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, jar] = await Promise.all([getLocale(), cookies()]);
  const saved = jar.get(THEME_COOKIE)?.value;
  // No attribute means "follow the device"; set on the server so the page never flashes the wrong theme.
  const theme = isTheme(saved) && saved !== "system" ? saved : undefined;
  return (
    <html lang={locale} data-theme={theme}>
      <body className={`${archivo.variable} ${plexMono.variable} font-sans antialiased`}>
        <Suspense>
          <NavProgress />
        </Suspense>
        <NextIntlClientProvider>
          <Toaster>
            {children}
            <BackToTop />
          </Toaster>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
