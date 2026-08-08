import { sql } from "drizzle-orm";
import { db, toDate } from "@/modules/shared";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ReviewRow {
  readonly id: string;
  readonly productName: string;
  readonly productSlug: string;
  readonly customerEmail: string;
  readonly rating: number;
  readonly title?: string;
  readonly body: string;
  readonly status: ReviewStatus;
  readonly isVerifiedPurchase: boolean;
  readonly createdAt: Date;
}

interface Row extends Record<string, unknown> {
  id: string;
  product_name: string;
  product_slug: string;
  customer_email: string;
  rating: number;
  title: string | null;
  body: string;
  status: ReviewStatus;
  is_verified_purchase: boolean;
  created_at: Date;
}

function toRow(row: Row): ReviewRow {
  return {
    id: row.id,
    productName: row.product_name,
    productSlug: row.product_slug,
    customerEmail: row.customer_email,
    rating: Number(row.rating),
    body: row.body,
    status: row.status,
    isVerifiedPurchase: row.is_verified_purchase,
    createdAt: toDate(row.created_at),
    ...(row.title ? { title: row.title } : {})
  };
}

export async function listReviews(locale: string, status?: ReviewStatus): Promise<ReviewRow[]> {
  const rows = await db().execute<Row>(sql`
    SELECT r.id, t.name AS product_name, t.slug AS product_slug, c.email AS customer_email,
           r.rating, r.title, r.body, r.status, r.is_verified_purchase, r.created_at
    FROM review r
    JOIN product p ON p.id = r.product_id
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN customer c ON c.id = r.customer_id
    WHERE ${status ? sql`r.status = ${status}::review_status` : sql`TRUE`}
    ORDER BY r.created_at DESC
    LIMIT 200
  `);
  return rows.map(toRow);
}

export async function approvedReviewsFor(productId: string): Promise<ReviewRow[]> {
  const rows = await db().execute<Row>(sql`
    SELECT r.id, '' AS product_name, '' AS product_slug, c.email AS customer_email,
           r.rating, r.title, r.body, r.status, r.is_verified_purchase, r.created_at
    FROM review r
    JOIN customer c ON c.id = r.customer_id
    WHERE r.product_id = ${productId}::uuid AND r.status = 'approved'
    ORDER BY r.created_at DESC
  `);
  return rows.map(toRow);
}

/**
 * Verified status is derived from a delivered order containing the product, not
 * claimed by the reviewer.
 */
export async function moderateReview(
  reviewId: string,
  status: Exclude<ReviewStatus, "pending">,
  moderatedBy: string,
  note?: string
): Promise<void> {
  await db().execute(sql`
    UPDATE review r SET
      status = ${status}::review_status,
      moderated_by = ${moderatedBy},
      moderated_at = now(),
      moderation_note = ${note ?? null},
      is_verified_purchase = EXISTS (
        SELECT 1 FROM "order" o
        JOIN order_item oi ON oi.order_id = o.id
        JOIN variant v ON v.id = oi.variant_id
        WHERE o.customer_id = r.customer_id
          AND v.product_id = r.product_id
          AND o.status = 'delivered'
      ),
      updated_at = now()
    WHERE r.id = ${reviewId}::uuid
  `);
}
export type { ReviewResult } from "./application/actions";
export { submitReviewAction } from "./application/actions";
export { moderateReviewAction } from "./application/moderation-actions";
