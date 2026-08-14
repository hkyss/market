import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";
import { customer } from "@/modules/identity/infrastructure/schema";
import { product } from "@/modules/catalog/infrastructure/schema";
import { media } from "@/modules/media/infrastructure/schema";

export const reviewStatus = pgEnum("review_status", ["pending", "approved", "rejected"]);

export const review = pgTable(
  "review",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    rating: integer().notNull(),
    title: text(),
    body: text().notNull(),
    status: reviewStatus().notNull().default("pending"),
    /** Set when the reviewer has a delivered order containing this product. */
    isVerifiedPurchase: boolean().notNull().default(false),
    moderatedBy: text(),
    moderatedAt: timestamp({ withTimezone: true }),
    moderationNote: text(),
    ...timestamps
  },
  (table) => [
    unique("review_customer_product_key").on(table.productId, table.customerId),
    index("review_product_idx").on(table.productId, table.status),
    index("review_moderation_idx").on(table.status, table.createdAt)
  ]
);

/**
 * Photographs a reviewer attached. They go through the same ingest as catalog
 * images, so a review carries variants and a placeholder like anything else,
 * and they are held until the review itself is approved.
 */
export const reviewMedia = pgTable(
  "review_media",
  {
    reviewId: uuid()
      .notNull()
      .references(() => review.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    sortOrder: integer().notNull().default(0)
  },
  (table) => [primaryKey({ columns: [table.reviewId, table.mediaId] })]
);
