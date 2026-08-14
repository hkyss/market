import type { MetadataRoute } from "next";
import { dictionary, DEFAULT_LOCALE } from "@/i18n";

export default function manifest(): MetadataRoute.Manifest {
  const copy = dictionary(DEFAULT_LOCALE);

  return {
    name: copy.common.brand,
    short_name: copy.common.brand,
    description: copy.common.tagline,
    start_url: "/",
    display: "standalone",
    // Matches the light palette; the browser only uses this before the page
    // paints, so it cannot follow the appearance switch.
    background_color: "#fbfbfa",
    theme_color: "#fbfbfa",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
