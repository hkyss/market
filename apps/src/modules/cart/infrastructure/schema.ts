import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";
import { customer } from "@/modules/identity/infrastructure/schema";
import { variant } from "@/modules/catalog/infrastructure/schema";

/**
 * Carts live in the database even for guests: an abandoned cart is a business
 * asset, and prices must be recomputed server-side on every read.
 */
export const cart = pgTable(
  "cart",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    /** Opaque cookie token identifying an anonymous shopper. */
    token: text().notNull().unique(),
    customerId: uuid().references(() => customer.id, { onDelete: "set null" }),
    currency: text().notNull().default("USD"),
    promoCode: text(),
    pointsToRedeem: integer().notNull().default(0),
    convertedOrderId: uuid(),
    lastActivityAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...timestamps
  },
  (table) => [
    index("cart_customer_idx").on(table.customerId),
    index("cart_activity_idx").on(table.lastActivityAt)
  ]
);

export const cartItem = pgTable(
  "cart_item",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    cartId: uuid()
      .notNull()
      .references(() => cart.id, { onDelete: "cascade" }),
    variantId: uuid()
      .notNull()
      .references(() => variant.id, { onDelete: "cascade" }),
    quantity: integer().notNull(),
    ...timestamps
  },
  (table) => [unique("cart_item_variant_key").on(table.cartId, table.variantId)]
);

/** Server-side mirror of favourites and comparisons, filled on sign-in. */
export const savedItem = pgTable(
  "saved_item",
  {
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    productId: uuid().notNull(),
    list: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    unique("saved_item_key").on(table.customerId, table.list, table.productId),
    index("saved_item_customer_idx").on(table.customerId, table.list)
  ]
);
