import type { MetadataRoute } from "next";
import { sql } from "drizzle-orm";
import { config, db } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

/**
 * Only canonical, indexable URLs. Filtered catalog views live in the query
 * string under noindex and are deliberately absent.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = config().APP_URL.replace(/\/$/, "");

  const [products, categories, articles, pages, promotions, landings] = await Promise.all([
    db().execute<{ slug: string; updated_at: Date }>(sql`
      SELECT t.slug, p.updated_at FROM product p
      JOIN product_translation t ON t.product_id = p.id AND t.locale = ${LOCALE}
      WHERE p.status = 'active'
    `),
    db().execute<{ slug: string }>(sql`
      SELECT t.slug FROM category c
      JOIN category_translation t ON t.category_id = c.id AND t.locale = ${LOCALE}
      WHERE c.is_active
    `),
    db().execute<{ slug: string; published_at: Date }>(sql`
      SELECT t.slug, a.published_at FROM article a
      JOIN article_translation t ON t.article_id = a.id AND t.locale = ${LOCALE}
      WHERE a.state = 'published'
    `),
    db().execute<{ slug: string }>(sql`
      SELECT t.slug FROM page p
      JOIN page_translation t ON t.page_id = p.id AND t.locale = ${LOCALE}
      WHERE p.state = 'published'
    `),
    db().execute<{ slug: string }>(sql`
      SELECT t.slug FROM promotion pr
      JOIN promotion_translation t ON t.promotion_id = pr.id AND t.locale = ${LOCALE}
      WHERE pr.is_active AND pr.starts_at <= now() AND (pr.ends_at IS NULL OR pr.ends_at > now())
    `),
    db().execute<{ slug: string }>(sql`
      SELECT t.slug FROM filter_landing_page l
      JOIN filter_landing_page_translation t
        ON t.filter_landing_page_id = l.id AND t.locale = ${LOCALE}
      WHERE l.is_active
    `)
  ]);

  const staticRoutes = ["", "/catalog", "/promotions", "/journal", "/faq", "/contact"];

  return [
    ...staticRoutes.map((route) => ({
      url: `${base}${route}`,
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.8
    })),
    ...categories.map((row) => ({
      url: `${base}/catalog/${row.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7
    })),
    ...landings.map((row) => ({
      url: `${base}/c/${row.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6
    })),
    ...products.map((row) => ({
      url: `${base}/product/${row.slug}`,
      lastModified: row.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.6
    })),
    ...promotions.map((row) => ({
      url: `${base}/promotions/${row.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.5
    })),
    ...articles.map((row) => ({
      url: `${base}/journal/${row.slug}`,
      lastModified: row.published_at,
      changeFrequency: "monthly" as const,
      priority: 0.4
    })),
    ...pages.map((row) => ({
      url: `${base}/page/${row.slug}`,
      changeFrequency: "yearly" as const,
      priority: 0.3
    }))
  ];
}
