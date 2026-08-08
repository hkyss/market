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
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";
import { locale, timestamps } from "@/modules/shared/infrastructure/schema";
import { media } from "@/modules/media/infrastructure/schema";

export const discountKind = pgEnum("discount_kind", ["percentage", "fixed_amount"]);

/**
 * One entity carries both the pricing rule and its public page, so a campaign
 * cannot be live on the storefront while expired at the till.
 */
export const promotion = pgTable(
  "promotion",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    code: text().notNull().unique(),
    discountKind: discountKind().notNull(),
    /** Percent (0-100) or minor units, per `discount_kind`. */
    discountValue: integer().notNull(),
    /** Products this applies to: categories, brands, product ids, attributes. */
    condition: jsonb()
      .notNull()
      .default(sql`'{}'::jsonb`),
    minimumOrderMinor: integer(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }),
    bannerMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    isActive: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
    ...timestamps
  },
  (table) => [index("promotion_window_idx").on(table.isActive, table.startsAt, table.endsAt)]
);

export const promotionTranslation = pgTable(
  "promotion_translation",
  {
    promotionId: uuid()
      .notNull()
      .references(() => promotion.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull(),
    slug: text().notNull(),
    summary: text(),
    body: text(),
    seoTitle: text(),
    seoDescription: text()
  },
  (table) => [
    primaryKey({ columns: [table.promotionId, table.locale] }),
    unique("promotion_translation_slug_key").on(table.locale, table.slug)
  ]
);

/** Customer-entered codes; a separate lever from automatic promotions. */
export const promoCode = pgTable(
  "promo_code",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    code: text().notNull().unique(),
    discountKind: discountKind().notNull(),
    discountValue: integer().notNull(),
    minimumOrderMinor: integer(),
    maxRedemptions: integer(),
    redemptionCount: integer().notNull().default(0),
    perCustomerLimit: integer().notNull().default(1),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }),
    isActive: boolean().notNull().default(true),
    ...timestamps
  },
  (table) => [index("promo_code_window_idx").on(table.isActive, table.startsAt, table.endsAt)]
);
