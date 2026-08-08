import { sql } from "drizzle-orm";
import { index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";
import { customer } from "@/modules/identity/infrastructure/schema";
import { order } from "@/modules/order/infrastructure/schema";

export const loyaltyEntryKind = pgEnum("loyalty_entry_kind", [
  "earned",
  "redeemed",
  "expired",
  "adjusted",
  "reverted"
]);

/**
 * Append-only ledger. The balance is a fold over these rows; nothing ever
 * updates a running total in place, so "where did my points go" is answerable.
 */
export const loyaltyTransaction = pgTable(
  "loyalty_transaction",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    kind: loyaltyEntryKind().notNull(),
    /** Signed: positive credits, negative debits. */
    points: integer().notNull(),
    orderId: uuid().references(() => order.id, { onDelete: "set null" }),
    reason: text().notNull(),
    createdBy: text(),
    expiresAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("loyalty_transaction_customer_idx").on(table.customerId, table.createdAt)]
);

export const loyaltyTier = pgTable("loyalty_tier", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  code: text().notNull().unique(),
  name: text().notNull(),
  /** Rolling spend, in minor units, required to hold the tier. */
  thresholdMinor: integer().notNull(),
  /** Percent discount granted by the tier. */
  discountPercent: integer().notNull().default(0),
  /** Points earned per whole currency unit spent, times 100. */
  earnRateBasisPoints: integer().notNull().default(100),
  sortOrder: integer().notNull().default(0),
  ...timestamps
});
