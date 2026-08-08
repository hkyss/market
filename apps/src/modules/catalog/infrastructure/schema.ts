import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
import { locale, timestamps } from "@/modules/shared/infrastructure/schema";
import { media } from "@/modules/media/infrastructure/schema";

export const productStatus = pgEnum("product_status", ["draft", "active", "archived"]);
export const attributeType = pgEnum("attribute_type", ["text", "number", "boolean", "option"]);
export const filterWidget = pgEnum("filter_widget", [
  "checkbox",
  "range",
  "toggle",
  "select",
  "color"
]);

export const brand = pgTable("brand", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  slug: text().notNull().unique(),
  name: text().notNull(),
  logoMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  websiteUrl: text(),
  sortOrder: integer().notNull().default(0),
  ...timestamps
});

export const category = pgTable(
  "category",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    parentId: uuid().references((): AnyPgColumn => category.id, { onDelete: "restrict" }),
    imageMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    sortOrder: integer().notNull().default(0),
    isActive: boolean().notNull().default(true),
    ...timestamps
  },
  (table) => [index("category_parent_idx").on(table.parentId, table.sortOrder)]
);

export const categoryTranslation = pgTable(
  "category_translation",
  {
    categoryId: uuid()
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull(),
    slug: text().notNull(),
    description: text(),
    seoTitle: text(),
    seoDescription: text()
  },
  (table) => [
    primaryKey({ columns: [table.categoryId, table.locale] }),
    unique("category_translation_slug_key").on(table.locale, table.slug)
  ]
);

export const attributeDefinition = pgTable("attribute_definition", {
  id: uuid()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  /** Key used inside product.attributes and in filter query strings. */
  key: text().notNull().unique(),
  type: attributeType().notNull(),
  unit: text(),
  defaultWidget: filterWidget().notNull().default("checkbox"),
  isFilterable: boolean().notNull().default(true),
  isComparable: boolean().notNull().default(true),
  showInSpecs: boolean().notNull().default(true),
  sortOrder: integer().notNull().default(0),
  ...timestamps
});

export const attributeDefinitionTranslation = pgTable(
  "attribute_definition_translation",
  {
    attributeDefinitionId: uuid()
      .notNull()
      .references(() => attributeDefinition.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text()
  },
  (table) => [primaryKey({ columns: [table.attributeDefinitionId, table.locale] })]
);

export const attributeOption = pgTable(
  "attribute_option",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    attributeDefinitionId: uuid()
      .notNull()
      .references(() => attributeDefinition.id, { onDelete: "cascade" }),
    value: text().notNull(),
    /** Swatch colour for the `color` widget. */
    hexColor: text(),
    sortOrder: integer().notNull().default(0)
  },
  (table) => [unique("attribute_option_value_key").on(table.attributeDefinitionId, table.value)]
);

export const attributeOptionTranslation = pgTable(
  "attribute_option_translation",
  {
    attributeOptionId: uuid()
      .notNull()
      .references(() => attributeOption.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    label: text().notNull()
  },
  (table) => [primaryKey({ columns: [table.attributeOptionId, table.locale] })]
);

export const product = pgTable(
  "product",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    brandId: uuid().references(() => brand.id, { onDelete: "set null" }),
    /** Owns the canonical URL and the breadcrumb trail. */
    primaryCategoryId: uuid()
      .notNull()
      .references(() => category.id, { onDelete: "restrict" }),
    status: productStatus().notNull().default("draft"),
    /** Values keyed by attribute_definition.key; shape is enforced on write. */
    attributes: jsonb()
      .notNull()
      .default(sql`'{}'::jsonb`),
    isFeatured: boolean().notNull().default(false),
    publishedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index("product_attributes_idx").using("gin", table.attributes),
    index("product_primary_category_idx").on(table.primaryCategoryId, table.status),
    index("product_brand_idx").on(table.brandId)
  ]
);

export const productTranslation = pgTable(
  "product_translation",
  {
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    name: text().notNull(),
    slug: text().notNull(),
    summary: text(),
    description: text(),
    seoTitle: text(),
    seoDescription: text(),
    /**
     * Kept current by a trigger rather than generated, because the text-search
     * configuration to use lives on the `locale` row and a generated column may
     * not read another table.
     */
    searchVector: tsvector()
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.locale] }),
    unique("product_translation_slug_key").on(table.locale, table.slug),
    index("product_translation_name_trgm_idx").using("gin", sql`${table.name} gin_trgm_ops`),
    index("product_translation_search_idx").using("gin", table.searchVector)
  ]
);

/** Extra placements; the canonical URL still comes from primary_category_id. */
export const productCategory = pgTable(
  "product_category",
  {
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    categoryId: uuid()
      .notNull()
      .references(() => category.id, { onDelete: "cascade" })
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.categoryId] }),
    index("product_category_category_idx").on(table.categoryId)
  ]
);

export const productMedia = pgTable(
  "product_media",
  {
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    mediaId: uuid()
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    sortOrder: integer().notNull().default(0)
  },
  (table) => [primaryKey({ columns: [table.productId, table.mediaId] })]
);

export const variant = pgTable(
  "variant",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    sku: text().notNull().unique(),
    barcode: text(),
    /** Option values that distinguish this variant, e.g. {"color":"sunburst"}. */
    options: jsonb()
      .notNull()
      .default(sql`'{}'::jsonb`),
    stockQuantity: integer().notNull().default(0),
    weightGrams: integer().notNull().default(0),
    lengthMm: integer(),
    widthMm: integer(),
    heightMm: integer(),
    isActive: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
    ...timestamps
  },
  (table) => [index("variant_product_idx").on(table.productId, table.sortOrder)]
);

export const variantPrice = pgTable(
  "variant_price",
  {
    variantId: uuid()
      .notNull()
      .references(() => variant.id, { onDelete: "cascade" }),
    currency: text().notNull(),
    amountMinor: integer().notNull(),
    /** Struck-through reference price; presentation only, never charged. */
    compareAtMinor: integer()
  },
  (table) => [
    primaryKey({ columns: [table.variantId, table.currency] }),
    index("variant_price_amount_idx").on(table.currency, table.amountMinor)
  ]
);

/**
 * What a product's variants add up to, per currency. Derived data, maintained
 * by trigger: computing it in a LATERAL made every candidate row aggregate its
 * variants before the price and stock predicates could reject it, which is the
 * cost that grows with the number of variants rather than the number of results.
 */
export const productVariantRollup = pgTable(
  "product_variant_rollup",
  {
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    currency: text().notNull(),
    minPriceMinor: integer().notNull(),
    compareAtMinor: integer(),
    stockQuantity: integer().notNull().default(0),
    variantCount: integer().notNull().default(0)
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.currency] }),
    index("product_variant_rollup_price_idx").on(table.currency, table.minPriceMinor),
    index("product_variant_rollup_stock_idx").on(table.currency, table.stockQuantity)
  ]
);

/**
 * Numeric attribute values lifted out of `product.attributes`. A range reads
 * `(attributes ->> key)::numeric`, which no index on the JSONB column can serve;
 * here the same comparison is one index scan. Maintained by trigger from any
 * JSON number, so an operator adding a numeric attribute needs no migration.
 */
export const productAttributeNumber = pgTable(
  "product_attribute_number",
  {
    productId: uuid()
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    key: text().notNull(),
    value: numeric().notNull()
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.key] }),
    index("product_attribute_number_idx").on(table.key, table.value)
  ]
);

/** Which attributes a category exposes as filters, and how they are rendered. */
export const categoryFilter = pgTable(
  "category_filter",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    categoryId: uuid()
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    attributeDefinitionId: uuid()
      .notNull()
      .references(() => attributeDefinition.id, { onDelete: "cascade" }),
    widget: filterWidget().notNull(),
    sortOrder: integer().notNull().default(0),
    isCollapsedByDefault: boolean().notNull().default(false)
  },
  (table) => [
    unique("category_filter_key").on(table.categoryId, table.attributeDefinitionId),
    index("category_filter_order_idx").on(table.categoryId, table.sortOrder)
  ]
);

/**
 * A fixed filter combination promoted to its own indexable URL; every other
 * combination stays in the query string under noindex.
 */
export const filterLandingPage = pgTable(
  "filter_landing_page",
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    categoryId: uuid()
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    /** Selection in the same shape the catalog query builder consumes. */
    filter: jsonb().notNull(),
    isActive: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
    ...timestamps
  },
  (table) => [index("filter_landing_page_category_idx").on(table.categoryId)]
);

export const filterLandingPageTranslation = pgTable(
  "filter_landing_page_translation",
  {
    filterLandingPageId: uuid()
      .notNull()
      .references(() => filterLandingPage.id, { onDelete: "cascade" }),
    locale: text()
      .notNull()
      .references(() => locale.code, { onDelete: "cascade" }),
    slug: text().notNull(),
    heading: text().notNull(),
    intro: text(),
    body: text(),
    seoTitle: text(),
    seoDescription: text()
  },
  (table) => [
    primaryKey({ columns: [table.filterLandingPageId, table.locale] }),
    unique("filter_landing_slug_key").on(table.locale, table.slug)
  ]
);
