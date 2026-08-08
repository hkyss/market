import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";
import { order } from "@/modules/order/infrastructure/schema";

export const paymentTransactionKind = pgEnum("payment_transaction_kind", [
  "authorization",
  "capture",
  "refund",
  "void"
]);

export const paymentTransactionState = pgEnum("payment_transaction_state", [
  "pending",
  "succeeded",
  "failed"
]);

export const paymentTransaction = pgTable(
  "payment_transaction",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    orderId: uuid()
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    provider: text().notNull(),
    kind: paymentTransactionKind().notNull(),
    state: paymentTransactionState().notNull().default("pending"),
    currency: text().notNull(),
    amountMinor: integer().notNull(),
    /**
     * Provider-side identifier. Unique per provider so a redelivered webhook
     * cannot record the same movement twice.
     */
    providerReference: text(),
    /** Caller-supplied key making a retried request a no-op. */
    idempotencyKey: text(),
    failureReason: text(),
    rawPayload: jsonb(),
    settledAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    unique("payment_transaction_provider_ref_key").on(table.provider, table.providerReference),
    unique("payment_transaction_idempotency_key").on(table.provider, table.idempotencyKey),
    index("payment_transaction_order_idx").on(table.orderId, table.createdAt)
  ]
);
