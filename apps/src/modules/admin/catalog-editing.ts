import { sql } from "drizzle-orm";
import {
  AppError,
  db,
  money,
  outbox,
  systemClock,
  type IntegrationEvent,
  type Money
} from "@/modules/shared";

export interface EditableVariant {
  readonly id: string;
  readonly sku: string;
  readonly options: Readonly<Record<string, string>>;
  readonly stockQuantity: number;
  readonly price: Money;
  readonly compareAtPrice?: Money;
  readonly isActive: boolean;
}

export interface EditableProduct {
  readonly id: string;
  readonly status: "draft" | "active" | "archived";
  readonly isFeatured: boolean;
  readonly name: string;
  readonly slug: string;
  readonly summary?: string;
  readonly description?: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  readonly brandName?: string;
  readonly categoryName: string;
  readonly attributes: Readonly<Record<string, unknown>>;
  readonly variants: readonly EditableVariant[];
}

export async function editableProduct(
  productId: string,
  locale: string
): Promise<EditableProduct | undefined> {
  const rows = await db().execute<{
    id: string;
    status: EditableProduct["status"];
    is_featured: boolean;
    name: string;
    slug: string;
    summary: string | null;
    description: string | null;
    seo_title: string | null;
    seo_description: string | null;
    brand_name: string | null;
    category_name: string;
    attributes: Record<string, unknown>;
  }>(sql`
    SELECT p.id, p.status, p.is_featured, t.name, t.slug, t.summary, t.description,
           t.seo_title, t.seo_description, b.name AS brand_name, ct.name AS category_name,
           p.attributes
    FROM product p
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN category_translation ct ON ct.category_id = p.primary_category_id AND ct.locale = ${locale}
    LEFT JOIN brand b ON b.id = p.brand_id
    WHERE p.id = ${productId}::uuid
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) return undefined;

  const variants = await db().execute<{
    id: string;
    sku: string;
    options: Record<string, string>;
    stock_quantity: number;
    amount_minor: number;
    compare_at_minor: number | null;
    is_active: boolean;
  }>(sql`
    SELECT v.id, v.sku, v.options, v.stock_quantity, vp.amount_minor, vp.compare_at_minor,
           v.is_active
    FROM variant v
    LEFT JOIN variant_price vp ON vp.variant_id = v.id AND vp.currency = 'USD'
    WHERE v.product_id = ${productId}::uuid
    ORDER BY v.sort_order, v.sku
  `);

  return {
    id: row.id,
    status: row.status,
    isFeatured: row.is_featured,
    name: row.name,
    slug: row.slug,
    categoryName: row.category_name,
    attributes: row.attributes,
    ...(row.summary ? { summary: row.summary } : {}),
    ...(row.description ? { description: row.description } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {}),
    ...(row.brand_name ? { brandName: row.brand_name } : {}),
    variants: variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      options: variant.options,
      stockQuantity: Number(variant.stock_quantity),
      price: money(Number(variant.amount_minor ?? 0), "USD"),
      isActive: variant.is_active,
      ...(variant.compare_at_minor === null
        ? {}
        : { compareAtPrice: money(Number(variant.compare_at_minor), "USD") })
    }))
  };
}

export interface ProductContentUpdate {
  readonly status: EditableProduct["status"];
  readonly isFeatured: boolean;
  readonly name: string;
  readonly slug: string;
  readonly summary?: string;
  readonly description?: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
}

/** Content and publication state; prices and stock move through their own path. */
export async function saveProductContent(
  productId: string,
  locale: string,
  update: ProductContentUpdate
): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE product SET
        status = ${update.status}::product_status,
        is_featured = ${update.isFeatured},
        published_at = CASE
          WHEN ${update.status} = 'active' AND published_at IS NULL THEN now()
          ELSE published_at
        END,
        updated_at = now()
      WHERE id = ${productId}::uuid
    `);
    await tx.execute(sql`
      UPDATE product_translation SET
        name = ${update.name}, slug = ${update.slug}, summary = ${update.summary ?? null},
        description = ${update.description ?? null}, seo_title = ${update.seoTitle ?? null},
        seo_description = ${update.seoDescription ?? null}
      WHERE product_id = ${productId}::uuid AND locale = ${locale}
    `);
  });
}

export interface VariantUpdate {
  readonly id: string;
  readonly priceMinor: number;
  readonly compareAtMinor?: number;
  readonly stockQuantity: number;
  readonly isActive: boolean;
}

export async function saveVariants(
  productId: string,
  updates: readonly VariantUpdate[]
): Promise<void> {
  await db().transaction(async (tx) => {
    const events: IntegrationEvent[] = [];

    for (const update of updates) {
      const owned = await tx.execute<{ id: string; stock_quantity: number; price: string | null }>(
        sql`
          SELECT v.id, v.stock_quantity,
                 (SELECT vp.amount_minor FROM variant_price vp
                  WHERE vp.variant_id = v.id AND vp.currency = 'USD') AS price
          FROM variant v
          WHERE v.id = ${update.id}::uuid AND v.product_id = ${productId}::uuid
        `
      );
      const before = owned[0];
      if (!before) throw AppError.notFound("Variant", update.id);

      await tx.execute(sql`
        UPDATE variant SET stock_quantity = ${update.stockQuantity},
          is_active = ${update.isActive}, updated_at = now()
        WHERE id = ${update.id}::uuid
      `);
      await tx.execute(sql`
        INSERT INTO variant_price (variant_id, currency, amount_minor, compare_at_minor)
        VALUES (${update.id}::uuid, 'USD', ${update.priceMinor}, ${update.compareAtMinor ?? null})
        ON CONFLICT (variant_id, currency)
        DO UPDATE SET amount_minor = EXCLUDED.amount_minor,
                      compare_at_minor = EXCLUDED.compare_at_minor
      `);

      if (Number(before.stock_quantity) !== update.stockQuantity) {
        events.push({
          name: "stock.changed",
          payload: {
            variantId: update.id,
            productId,
            available: update.stockQuantity
          }
        });
      }

      const wasMinor = before.price === null ? undefined : Number(before.price);
      if (wasMinor !== undefined && update.priceMinor < wasMinor) {
        events.push({
          name: "price.dropped",
          payload: {
            variantId: update.id,
            productId,
            wasMinor,
            nowMinor: update.priceMinor,
            currency: "USD"
          }
        });
      }
    }

    await outbox(tx).append(events, systemClock.now());
  });
}

export interface ShippingMethodRow {
  readonly id: string;
  readonly zoneName: string;
  readonly countryCodes: readonly string[];
  readonly code: string;
  readonly name: string;
  readonly kind: string;
  readonly rate: Readonly<Record<string, number>>;
  readonly isActive: boolean;
}

export async function adminShippingMethods(locale: string): Promise<ShippingMethodRow[]> {
  const rows = await db().execute<{
    id: string;
    zone_name: string;
    country_codes: string[];
    code: string;
    name: string | null;
    kind: string;
    rate: Record<string, number>;
    is_active: boolean;
  }>(sql`
    SELECT m.id, z.name AS zone_name, z.country_codes, m.code, t.name, m.kind, m.rate, m.is_active
    FROM shipping_method m
    JOIN shipping_zone z ON z.id = m.zone_id
    LEFT JOIN shipping_method_translation t
      ON t.shipping_method_id = m.id AND t.locale = ${locale}
    ORDER BY z.sort_order, m.sort_order
  `);
  return rows.map((row) => ({
    id: row.id,
    zoneName: row.zone_name,
    countryCodes: row.country_codes,
    code: row.code,
    name: row.name ?? row.code,
    kind: row.kind,
    rate: row.rate,
    isActive: row.is_active
  }));
}

export interface PromoCodeRow {
  readonly id: string;
  readonly code: string;
  readonly discountKind: "percentage" | "fixed_amount";
  readonly discountValue: number;
  readonly minimumOrder?: Money;
  readonly redemptionCount: number;
  readonly maxRedemptions?: number;
  readonly isActive: boolean;
  readonly endsAt?: Date;
}

export async function adminPromoCodes(): Promise<PromoCodeRow[]> {
  const rows = await db().execute<{
    id: string;
    code: string;
    discount_kind: "percentage" | "fixed_amount";
    discount_value: number;
    minimum_order_minor: number | null;
    redemption_count: number;
    max_redemptions: number | null;
    is_active: boolean;
    ends_at: Date | null;
  }>(sql`
    SELECT id, code, discount_kind, discount_value, minimum_order_minor, redemption_count,
           max_redemptions, is_active, ends_at
    FROM promo_code ORDER BY created_at DESC
  `);
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    discountKind: row.discount_kind,
    discountValue: Number(row.discount_value),
    redemptionCount: Number(row.redemption_count),
    isActive: row.is_active,
    ...(row.minimum_order_minor === null
      ? {}
      : { minimumOrder: money(Number(row.minimum_order_minor), "USD") }),
    ...(row.max_redemptions === null ? {} : { maxRedemptions: Number(row.max_redemptions) }),
    ...(row.ends_at ? { endsAt: new Date(String(row.ends_at)) } : {})
  }));
}

export async function setPromoCodeActive(id: string, isActive: boolean): Promise<void> {
  await db().execute(sql`
    UPDATE promo_code SET is_active = ${isActive}, updated_at = now() WHERE id = ${id}::uuid
  `);
}

export async function setShippingMethodActive(id: string, isActive: boolean): Promise<void> {
  await db().execute(sql`
    UPDATE shipping_method SET is_active = ${isActive}, updated_at = now() WHERE id = ${id}::uuid
  `);
}

export interface ProductImage {
  readonly mediaId: string;
  readonly storageKey: string;
  readonly originalName: string;
  readonly width?: number;
  readonly height?: number;
}

/** What the editor shows above the uploader, in the order the storefront uses. */
export async function productImages(productId: string): Promise<ProductImage[]> {
  const rows = await db().execute<{
    media_id: string;
    storage_key: string;
    original_name: string;
    width: number | null;
    height: number | null;
  }>(sql`
    SELECT m.id AS media_id, m.storage_key, m.original_name, m.width, m.height
    FROM product_media pm
    JOIN media m ON m.id = pm.media_id
    WHERE pm.product_id = ${productId}::uuid
    ORDER BY pm.sort_order
  `);

  return rows.map((row) => ({
    mediaId: row.media_id,
    storageKey: row.storage_key,
    originalName: row.original_name,
    ...(row.width === null ? {} : { width: Number(row.width) }),
    ...(row.height === null ? {} : { height: Number(row.height) })
  }));
}
