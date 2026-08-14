import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { dictionary } from "@/i18n";
import { isThemeChoice, THEME_COOKIE } from "@/ui";
import { ServiceWorker } from "@/modules/notification/ui";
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

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Stamped server-side so the first paint is already the chosen palette. An
  // absent cookie means "follow the system", which the stylesheet handles
  // through prefers-color-scheme, so no attribute is written at all.
  const chosen = (await cookies()).get(THEME_COOKIE)?.value;
  const theme = isThemeChoice(chosen) && chosen !== "system" ? chosen : undefined;

  return (
    <html lang="en" {...(theme ? { "data-theme": theme } : {})}>
      <body>
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}
