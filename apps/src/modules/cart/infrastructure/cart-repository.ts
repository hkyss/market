import { sql } from "drizzle-orm";
import { AppError, db, money } from "@/modules/shared";
import { mediaUrl } from "@/modules/media";
import type { BasketLine } from "@/modules/pricing";

export interface CartRecord {
  readonly id: string;
  readonly token: string;
  readonly customerId?: string;
  readonly currency: "USD";
  readonly promoCode?: string;
  readonly pointsToRedeem: number;
}

interface CartRow extends Record<string, unknown> {
  id: string;
  token: string;
  customer_id: string | null;
  currency: string;
  promo_code: string | null;
  points_to_redeem: number;
}

function toRecord(row: CartRow): CartRecord {
  return {
    id: row.id,
    token: row.token,
    currency: "USD",
    pointsToRedeem: Number(row.points_to_redeem),
    ...(row.customer_id ? { customerId: row.customer_id } : {}),
    ...(row.promo_code ? { promoCode: row.promo_code } : {})
  };
}

export async function findCartByToken(token: string): Promise<CartRecord | undefined> {
  const rows = await db().execute<CartRow>(sql`
    SELECT id, token, customer_id, currency, promo_code, points_to_redeem
    FROM cart WHERE token = ${token} AND converted_order_id IS NULL
  `);
  return rows[0] ? toRecord(rows[0]) : undefined;
}

export async function createCart(token: string, customerId?: string): Promise<CartRecord> {
  const rows = await db().execute<CartRow>(sql`
    INSERT INTO cart (token, customer_id) VALUES (${token}, ${customerId ?? null}::uuid)
    RETURNING id, token, customer_id, currency, promo_code, points_to_redeem
  `);
  const row = rows[0];
  if (!row) throw AppError.conflict("Cart could not be created");
  return toRecord(row);
}

export async function touchCart(cartId: string): Promise<void> {
  await db().execute(sql`
    UPDATE cart SET last_activity_at = now() WHERE id = ${cartId}::uuid
  `);
}

export interface CartLine extends BasketLine {
  readonly cartItemId: string;
  readonly slug: string;
  readonly options: Readonly<Record<string, string>>;
  readonly stockQuantity: number;
  readonly weightGrams: number;
  readonly imageUrl?: string;
}

interface LineRow extends Record<string, unknown> {
  cart_item_id: string;
  variant_id: string;
  product_id: string;
  sku: string;
  name: string;
  slug: string;
  options: Record<string, string>;
  quantity: number;
  amount_minor: number;
  stock_quantity: number;
  weight_grams: number;
  brand_id: string | null;
  image_key: string | null;
  category_ids: string[];
}

export async function cartLines(cartId: string, locale: string): Promise<CartLine[]> {
  const rows = await db().execute<LineRow>(sql`
    SELECT
      ci.id AS cart_item_id, v.id AS variant_id, p.id AS product_id,
      v.sku, t.name, t.slug, v.options, ci.quantity,
      vp.amount_minor, v.stock_quantity, v.weight_grams, p.brand_id,
      m.storage_key AS image_key,
      ARRAY(
        SELECT p.primary_category_id::text
        UNION
        SELECT pc.category_id::text FROM product_category pc WHERE pc.product_id = p.id
      ) AS category_ids
    FROM cart_item ci
    JOIN variant v ON v.id = ci.variant_id
    JOIN product p ON p.id = v.product_id
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN variant_price vp ON vp.variant_id = v.id AND vp.currency = 'USD'
    LEFT JOIN LATERAL (
      SELECT md.storage_key FROM product_media pm
      JOIN media md ON md.id = pm.media_id
      WHERE pm.product_id = p.id ORDER BY pm.sort_order LIMIT 1
    ) m ON TRUE
    WHERE ci.cart_id = ${cartId}::uuid
    ORDER BY ci.created_at
  `);

  return rows.map((row) => ({
    cartItemId: row.cart_item_id,
    variantId: row.variant_id,
    productId: row.product_id,
    sku: row.sku,
    name: row.name,
    slug: row.slug,
    options: row.options,
    quantity: Number(row.quantity),
    unitPrice: money(Number(row.amount_minor), "USD"),
    stockQuantity: Number(row.stock_quantity),
    weightGrams: Number(row.weight_grams),
    categoryIds: row.category_ids,
    ...(row.brand_id ? { brandId: row.brand_id } : {}),
    ...(row.image_key ? { imageUrl: mediaUrl(row.image_key) } : {})
  }));
}

/** Total units in the cart; the header badge needs the number, not the lines. */
export async function cartItemCount(cartId: string): Promise<number> {
  const rows = await db().execute<{ count: number }>(sql`
    SELECT coalesce(sum(quantity), 0) AS count
    FROM cart_item WHERE cart_id = ${cartId}::uuid
  `);
  return Number(rows[0]?.count ?? 0);
}

export interface VariantAvailability {
  readonly stockQuantity: number;
  /** How much of that stock this cart already holds. */
  readonly inCart: number;
}

/**
 * The client names a variant id, so the server decides whether it may be
 * bought: both the variant and its product must be active and priced.
 */
export async function variantAvailability(
  cartId: string,
  variantId: string
): Promise<VariantAvailability | undefined> {
  const rows = await db().execute<{ stock_quantity: number; in_cart: number }>(sql`
    SELECT
      v.stock_quantity,
      coalesce(
        (SELECT ci.quantity FROM cart_item ci
         WHERE ci.cart_id = ${cartId}::uuid AND ci.variant_id = v.id),
        0
      ) AS in_cart
    FROM variant v
    JOIN product p ON p.id = v.product_id
    JOIN variant_price vp ON vp.variant_id = v.id AND vp.currency = 'USD'
    WHERE v.id = ${variantId}::uuid AND v.is_active AND p.status = 'active'
  `);
  const row = rows[0];
  if (!row) return undefined;
  return { stockQuantity: Number(row.stock_quantity), inCart: Number(row.in_cart) };
}

/** Adding the same variant twice raises the quantity instead of duplicating a row. */
export async function addItem(cartId: string, variantId: string, quantity: number): Promise<void> {
  await db().execute(sql`
    INSERT INTO cart_item (cart_id, variant_id, quantity)
    VALUES (${cartId}::uuid, ${variantId}::uuid, ${quantity})
    ON CONFLICT (cart_id, variant_id)
    DO UPDATE SET quantity = cart_item.quantity + EXCLUDED.quantity, updated_at = now()
  `);
}

export async function setQuantity(
  cartId: string,
  cartItemId: string,
  quantity: number
): Promise<void> {
  if (quantity <= 0) {
    await removeItem(cartId, cartItemId);
    return;
  }
  await db().execute(sql`
    UPDATE cart_item SET quantity = ${quantity}, updated_at = now()
    WHERE id = ${cartItemId}::uuid AND cart_id = ${cartId}::uuid
  `);
}

export async function removeItem(cartId: string, cartItemId: string): Promise<void> {
  await db().execute(sql`
    DELETE FROM cart_item WHERE id = ${cartItemId}::uuid AND cart_id = ${cartId}::uuid
  `);
}

export async function setPromoCode(cartId: string, code: string | null): Promise<void> {
  await db().execute(sql`
    UPDATE cart SET promo_code = ${code}, updated_at = now() WHERE id = ${cartId}::uuid
  `);
}

export async function setPointsToRedeem(cartId: string, points: number): Promise<void> {
  await db().execute(sql`
    UPDATE cart SET points_to_redeem = ${Math.max(0, Math.trunc(points))}, updated_at = now()
    WHERE id = ${cartId}::uuid
  `);
}

export async function attachCustomer(cartId: string, customerId: string): Promise<void> {
  await db().execute(sql`
    UPDATE cart SET customer_id = ${customerId}::uuid, updated_at = now()
    WHERE id = ${cartId}::uuid
  `);
}

/**
 * Merges a guest cart into the signed-in one, taking the larger quantity per
 * SKU so nothing a shopper picked on either device disappears.
 */
export async function mergeCarts(sourceCartId: string, targetCartId: string): Promise<void> {
  await db().execute(sql`
    INSERT INTO cart_item (cart_id, variant_id, quantity)
    SELECT ${targetCartId}::uuid, variant_id, quantity
    FROM cart_item WHERE cart_id = ${sourceCartId}::uuid
    ON CONFLICT (cart_id, variant_id)
    DO UPDATE SET quantity = GREATEST(cart_item.quantity, EXCLUDED.quantity), updated_at = now()
  `);
  await db().execute(sql`DELETE FROM cart WHERE id = ${sourceCartId}::uuid`);
}

export async function markConverted(cartId: string, orderId: string): Promise<void> {
  await db().execute(sql`
    UPDATE cart SET converted_order_id = ${orderId}::uuid, updated_at = now()
    WHERE id = ${cartId}::uuid
  `);
}
