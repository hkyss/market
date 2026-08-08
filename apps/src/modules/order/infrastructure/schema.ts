import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";
import { customer } from "@/modules/identity/infrastructure/schema";
import { variant } from "@/modules/catalog/infrastructure/schema";
import { shippingMethod } from "@/modules/shipping/infrastructure/schema";

export const orderStatus = pgEnum("order_status", [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded"
]);

export const paymentStatus = pgEnum("payment_status", [
  "awaiting_payment",
  "paid",
  "refunded",
  "failed"
]);

/** Every price step the pipeline applied, in the order it applied them. */
export const adjustmentKind = pgEnum("adjustment_kind", [
  "promotion",
  "loyalty_tier",
  "promo_code",
  "loyalty_points",
  "shipping"
]);

export const order = pgTable(
  "order",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    number: text().notNull().unique(),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: "restrict" }),
    status: orderStatus().notNull().default("pending"),
    paymentStatus: paymentStatus().notNull().default("awaiting_payment"),
    currency: text().notNull(),
    /** Snapshots: totals never recompute from today's catalog. */
    subtotalMinor: integer().notNull(),
    discountMinor: integer().notNull().default(0),
    shippingMinor: integer().notNull().default(0),
    totalMinor: integer().notNull(),
    pointsRedeemed: integer().notNull().default(0),
    pointsEarned: integer().notNull().default(0),
    email: text().notNull(),
    phone: text(),
    shippingMethodId: uuid().references(() => shippingMethod.id, { onDelete: "set null" }),
    shippingAddress: jsonb().notNull(),
    billingAddress: jsonb(),
    paymentProvider: text().notNull(),
    paymentReference: text(),
    customerNote: text(),
    staffNote: text(),
    placedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...timestamps
  },
  (table) => [
    index("order_customer_idx").on(table.customerId, table.placedAt),
    index("order_status_idx").on(table.status, table.placedAt)
  ]
);

export const orderItem = pgTable(
  "order_item",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orderId: uuid()
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    variantId: uuid().references(() => variant.id, { onDelete: "set null" }),
    /** Frozen at purchase so a later rename never rewrites history. */
    sku: text().notNull(),
    name: text().notNull(),
    quantity: integer().notNull(),
    unitPriceMinor: integer().notNull(),
    discountMinor: integer().notNull().default(0),
    totalMinor: integer().notNull(),
    imageUrl: text()
  },
  (table) => [index("order_item_order_idx").on(table.orderId)]
);

export const orderAdjustment = pgTable(
  "order_adjustment",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orderId: uuid()
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    kind: adjustmentKind().notNull(),
    label: text().notNull(),
    /** Negative for discounts, positive for surcharges. */
    amountMinor: integer().notNull(),
    sourceId: text(),
    sortOrder: integer().notNull().default(0)
  },
  (table) => [index("order_adjustment_order_idx").on(table.orderId, table.sortOrder)]
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orderId: uuid()
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    fromStatus: orderStatus(),
    toStatus: orderStatus().notNull(),
    note: text(),
    changedBy: text(),
    changedAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("order_status_history_order_idx").on(table.orderId, table.changedAt)]
);
