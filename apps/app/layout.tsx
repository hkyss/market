import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { dictionary } from "@/i18n";
import "./globals.css";

const copy = dictionary("en");

export const metadata: Metadata = {
  title: { default: copy.common.brand, template: `%s · ${copy.common.brand}` },
  description: copy.common.tagline
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfa" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1c1b" }
  ]
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
