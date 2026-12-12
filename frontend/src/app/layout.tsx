import type { Metadata } from "next";
import {
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
  Space_Grotesk,
} from "next/font/google";
import type { ReactNode } from "react";

import { QueryProvider } from "@/components/providers/QueryProvider";
import "@/styles/globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://square.studio"
  ),
  title: {
    default: "SQUARE — Collegiate Streetwear & Custom Print Atelier",
    template: "%s | SQUARE",
  },
  description:
    "Heavyweight 240–280 GSM collegiate streetwear, verified campus edition capsules, and bespoke garment printing.",
  openGraph: {
    type: "website",
    siteName: "SQUARE",
    title: "SQUARE — Collegiate Streetwear & Custom Print Atelier",
    description:
      "Heavyweight 240–280 GSM collegiate streetwear, verified campus edition capsules, and bespoke garment printing.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SQUARE — Collegiate Streetwear & Custom Print Atelier",
    description:
      "Heavyweight 240–280 GSM collegiate streetwear, verified campus edition capsules, and bespoke garment printing.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-square-bg text-square-primary antialiased">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
