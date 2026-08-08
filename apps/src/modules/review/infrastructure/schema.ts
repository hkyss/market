import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";
import { customer } from "@/modules/identity/infrastructure/schema";
import { product } from "@/modules/catalog/infrastructure/schema";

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
