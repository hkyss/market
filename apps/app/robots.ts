import type { MetadataRoute } from "next";
import { config } from "@/modules/shared";

export default function robots(): MetadataRoute.Robots {
  const base = config().APP_URL.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Personal and transient surfaces, plus filtered catalog permutations.
        disallow: [
          "/admin",
          "/account",
          "/cart",
          "/checkout",
          "/api/",
          "/catalog?",
          "/favorites",
          "/compare"
        ]
      }
    ],
    sitemap: `${base}/sitemap.xml`
  };
}
