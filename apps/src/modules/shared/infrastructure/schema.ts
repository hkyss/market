import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid
} from "drizzle-orm/pg-core";

export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date(Date.now()))
};

export const locale = pgTable("locale", {
  code: text().primaryKey(),
  name: text().notNull(),
  isDefault: boolean().notNull().default(false),
  isActive: boolean().notNull().default(true),
  /** Postgres text-search configuration, e.g. 'english'. */
  textSearchConfig: text().notNull().default("simple"),
  sortOrder: integer().notNull().default(0)
});

export const setting = pgTable("setting", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  ...timestamps
});

/**
 * Domain events are written in the same transaction as the state change and
 * relayed afterwards, so an integration outage can never lose one.
 */
export const outboxMessage = pgTable(
  "outbox_message",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text().notNull(),
    payload: jsonb().notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    publishedAt: timestamp({ withTimezone: true }),
    attempts: integer().notNull().default(0),
    lastError: text()
  },
  (table) => [index("outbox_message_pending_idx").on(table.publishedAt, table.occurredAt)]
);
