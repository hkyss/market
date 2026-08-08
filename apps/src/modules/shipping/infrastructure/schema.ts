import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  uuid
} from "drizzle-orm/pg-core";
import { locale, timestamps } from "@/modules/shared/infrastructure/schema";

export const shippingRateKind = pgEnum("shipping_rate_kind", [
  "flat",
  "by_weight",
  "free_over",
  "pickup"
]);

export const shippingZone = pgTable("shipping_zone", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text().notNull(),
  /** ISO country codes this zone covers. */
  countryCodes: jsonb()
    .notNull()
    .default(sql`'[]'::jsonb`),
  isActive: boolean().notNull().default(true),
  sortOrder: integer().notNull().default(0),
  ...timestamps
});

export const shippingMethod = pgTable(
  "shipping_method",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    zoneId: uuid()
      .notNull()
      .references(() => shippingZone.id, { onDelete: "cascade" }),
    code: text().notNull(),
    kind: shippingRateKind().notNull(),
    currency: text().notNull().default("USD"),
    /** Rate parameters; their meaning is defined by `kind`. */
    rate: jsonb().notNull(),
    minDays: integer(),
    maxDays: integer(),
    isActive: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
    ...timestamps
  },
  (table) => [index("shipping_method_zone_idx").on(table.zoneId, table.sortOrder)]
);

export const shippingMethodTranslation = pgTable(
  "shipping_method_translation",
  {
    shippingMethodId: uuid()
      .notNull()
      .references(() => shippingMethod.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text()
  },
  (table) => [primaryKey({ columns: [table.shippingMethodId, table.locale] })]
);
