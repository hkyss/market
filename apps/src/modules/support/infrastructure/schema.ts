import { sql } from "drizzle-orm";
import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { customer } from "@/modules/identity/infrastructure/schema";
import { timestamps } from "@/modules/shared/infrastructure/schema";

export const conversationState = pgEnum("conversation_state", ["open", "closed"]);
export const messageAuthor = pgEnum("message_author", ["shopper", "staff"]);

/**
 * One continuous exchange with a single shopper. A guest is identified by the
 * cart token they already carry, so their history survives until they sign in
 * and `customer_id` takes over.
 */
export const conversation = pgTable(
  "conversation",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    customerId: uuid().references(() => customer.id, { onDelete: "set null" }),
    /** Anonymous identity, and the only one a guest has. */
    cartToken: text(),
    state: conversationState().notNull().default("open"),
    locale: text().notNull(),
    lastMessageAt: timestamp({ withTimezone: true }),
    shopperReadAt: timestamp({ withTimezone: true }),
    staffReadAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index("conversation_inbox_idx").on(table.state, table.lastMessageAt),
    index("conversation_customer_idx").on(table.customerId),
    index("conversation_token_idx").on(table.cartToken)
  ]
);

export const conversationMessage = pgTable(
  "conversation_message",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    conversationId: uuid()
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    author: messageAuthor().notNull(),
    /** Staff email at the time of writing; the row outlives the account. */
    authorName: text(),
    body: text().notNull(),
    sentAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [index("conversation_message_thread_idx").on(table.conversationId, table.sentAt)]
);
