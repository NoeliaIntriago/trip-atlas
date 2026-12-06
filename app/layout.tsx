import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Young_Serif } from "next/font/google";
import "./globals.css";

const text = Instrument_Sans({ subsets: ["latin"], variable: "--font-text" });
const display = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display" });

export const metadata: Metadata = {
  title: { default: "Trip Atlas", template: "%s · Trip Atlas" },
  description: "A map of every trip you've taken, with the route and the photos.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${text.variable} ${display.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
