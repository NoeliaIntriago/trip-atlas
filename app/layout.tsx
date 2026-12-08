import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { isTheme, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-archivo",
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
      <body className={`${archivo.variable} font-sans antialiased`}>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
