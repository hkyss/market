import { sql } from "drizzle-orm";
import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { timestamps } from "@/modules/shared/infrastructure/schema";

export const formType = pgEnum("form_type", [
  "contact",
  "callback",
  "product_question",
  "back_in_stock",
  "price_drop",
  "trade_in"
]);

export const submissionStatus = pgEnum("submission_status", ["new", "in_progress", "closed"]);

/**
 * One table for every form type: the payload shape is owned by a Zod schema
 * per type, so a new form is a schema plus a component and nothing else.
 */
export const formSubmission = pgTable(
  "form_submission",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    type: formType().notNull(),
    status: submissionStatus().notNull().default("new"),
    payload: jsonb().notNull(),
    email: text(),
    phone: text(),
    locale: text().notNull(),
    pageUrl: text(),
    ipAddress: text(),
    userAgent: text(),
    handledBy: text(),
    handledAt: timestamp({ withTimezone: true }),
    staffNote: text(),
    ...timestamps
  },
  (table) => [
    index("form_submission_inbox_idx").on(table.status, table.createdAt),
    index("form_submission_type_idx").on(table.type, table.createdAt)
  ]
);
