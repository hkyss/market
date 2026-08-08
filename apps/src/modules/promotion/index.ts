import { sql } from "drizzle-orm";
import { asTimestamp, db, toDate } from "@/modules/shared";
import type { PromoCodeRule, PromotionRule } from "@/modules/pricing";

interface PromotionRow extends Record<string, unknown> {
  id: string;
  name: string;
  discount_kind: "percentage" | "fixed_amount";
  discount_value: number;
  minimum_order_minor: number | null;
  condition: Record<string, unknown>;
}

/** Only promotions whose window is open right now reach the price pipeline. */
export async function activePromotions(locale: string, now: Date): Promise<PromotionRule[]> {
  const rows = await db().execute<PromotionRow>(sql`
    SELECT p.id, t.name, p.discount_kind, p.discount_value, p.minimum_order_minor, p.condition
    FROM promotion p
    JOIN promotion_translation t ON t.promotion_id = p.id AND t.locale = ${locale}
    WHERE p.is_active
      AND p.starts_at <= ${asTimestamp(now)}
      AND (p.ends_at IS NULL OR p.ends_at > ${asTimestamp(now)})
    ORDER BY p.sort_order
  `);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    discountKind: row.discount_kind,
    discountValue: Number(row.discount_value),
    condition: row.condition as PromotionRule["condition"],
    ...(row.minimum_order_minor === null
      ? {}
      : { minimumOrderMinor: Number(row.minimum_order_minor) })
  }));
}

interface PromoCodeRow extends Record<string, unknown> {
  id: string;
  code: string;
  discount_kind: "percentage" | "fixed_amount";
  discount_value: number;
  minimum_order_minor: number | null;
  max_redemptions: number | null;
  redemption_count: number;
}

export async function findUsablePromoCode(
  code: string,
  now: Date
): Promise<PromoCodeRule | undefined> {
  const rows = await db().execute<PromoCodeRow>(sql`
    SELECT id, code, discount_kind, discount_value, minimum_order_minor,
           max_redemptions, redemption_count
    FROM promo_code
    WHERE upper(code) = upper(${code})
      AND is_active
      AND starts_at <= ${asTimestamp(now)}
      AND (ends_at IS NULL OR ends_at > ${asTimestamp(now)})
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) return undefined;
  if (row.max_redemptions !== null && row.redemption_count >= row.max_redemptions) return undefined;

  return {
    id: row.id,
    code: row.code,
    discountKind: row.discount_kind,
    discountValue: Number(row.discount_value),
    ...(row.minimum_order_minor === null
      ? {}
      : { minimumOrderMinor: Number(row.minimum_order_minor) })
  };
}

export async function recordPromoCodeRedemption(promoCodeId: string): Promise<void> {
  await db().execute(sql`
    UPDATE promo_code SET redemption_count = redemption_count + 1
    WHERE id = ${promoCodeId}::uuid
  `);
}

export interface PromotionPage {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly summary?: string;
  readonly body?: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  readonly endsAt?: Date;
}

export async function listPromotionPages(locale: string, now: Date): Promise<PromotionPage[]> {
  const rows = await db().execute<{
    id: string;
    slug: string;
    name: string;
    summary: string | null;
    body: string | null;
    seo_title: string | null;
    seo_description: string | null;
    ends_at: Date | null;
  }>(sql`
    SELECT p.id, t.slug, t.name, t.summary, t.body, t.seo_title, t.seo_description, p.ends_at
    FROM promotion p
    JOIN promotion_translation t ON t.promotion_id = p.id AND t.locale = ${locale}
    WHERE p.is_active AND p.starts_at <= ${asTimestamp(now)} AND (p.ends_at IS NULL OR p.ends_at > ${asTimestamp(now)})
    ORDER BY p.sort_order
  `);

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    ...(row.summary ? { summary: row.summary } : {}),
    ...(row.body ? { body: row.body } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {}),
    ...(row.ends_at ? { endsAt: toDate(row.ends_at) } : {})
  }));
}

export async function findPromotionPage(
  slug: string,
  locale: string,
  now: Date
): Promise<PromotionPage | undefined> {
  const pages = await listPromotionPages(locale, now);
  return pages.find((page) => page.slug === slug);
}
