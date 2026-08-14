import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { customer } from "@/modules/identity/infrastructure/schema";
import { timestamps } from "@/modules/shared/infrastructure/schema";

/**
 * One browser that agreed to be told things. A Customer may have several, and
 * an endpoint that the push service rejects is deleted rather than retried —
 * it means the browser is gone, not that the network failed.
 */
export const pushSubscription = pgTable(
  "push_subscription",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: "cascade" }),
    endpoint: text().notNull().unique(),
    p256dh: text().notNull(),
    auth: text().notNull(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...timestamps
  },
  (table) => [index("push_subscription_customer_idx").on(table.customerId)]
);
