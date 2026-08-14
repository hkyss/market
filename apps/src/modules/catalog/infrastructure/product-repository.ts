import { sql } from "drizzle-orm";
import {
  db,
  money,
  offsetOf,
  page,
  pageRequest,
  type Page,
  type PageRequest
} from "@/modules/shared";
import { lowStockThreshold } from "@/modules/settings";
import { availabilityOf } from "../domain/availability";
import {
  EMPTY_SELECTION,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  SUGGESTION_LIMIT,
  type FilterSelection
} from "../domain/filter";
import type { AttributeDefinitionView } from "../domain/attribute";
import type {
  BreadcrumbNode,
  ComparisonRow,
  Facet,
  ProductCard,
  ProductDetail,
  SearchSuggestions
} from "../domain/product";
import {
  boundArray,
  buildPredicates,
  orderBy,
  variantRollup,
  type QueryScope
} from "./product-query";
import { attributeDefinitions } from "./taxonomy-repository";
import { displayAttributeValue } from "../domain/attribute";
import { mediaUrl } from "@/modules/media";

interface CardRow extends Record<string, unknown> {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  brand_name: string | null;
  category_slug: string;
  min_price_minor: string | null;
  compare_at_minor: string | null;
  stock_quantity: string | null;
  image_key: string | null;
  blur_data_url: string | null;
  is_featured: boolean;
  total: string;
}

const CURRENCY = "USD";

function scopeOf(selection: FilterSelection, locale: string): QueryScope {
  return { locale, currency: CURRENCY, selection };
}

/** Listing and total share one query so the count can never drift from the rows. */
export async function listProducts(
  selection: FilterSelection,
  locale: string,
  request: PageRequest
): Promise<Page<ProductCard>> {
  const scope = scopeOf(selection, locale);
  const rows = await db().execute<CardRow>(sql`
    SELECT
      p.id,
      t.slug,
      t.name,
      t.summary,
      b.name AS brand_name,
      ct.slug AS category_slug,
      agg.min_price_minor,
      agg.compare_at_minor,
      agg.stock_quantity,
      m.storage_key AS image_key,
      m.blur_data_url,
      p.is_featured,
      COUNT(*) OVER () AS total
    FROM product p
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN locale loc ON loc.code = ${locale}
    JOIN category_translation ct ON ct.category_id = p.primary_category_id AND ct.locale = ${locale}
    LEFT JOIN brand b ON b.id = p.brand_id
    ${variantRollup(CURRENCY)}
    LEFT JOIN LATERAL (
      SELECT md.storage_key, md.blur_data_url
      FROM product_media pm
      JOIN media md ON md.id = pm.media_id
      WHERE pm.product_id = p.id
      ORDER BY pm.sort_order
      LIMIT 1
    ) m ON TRUE
    WHERE ${buildPredicates(scope)}
    ORDER BY ${orderBy(selection.sort, Boolean(selection.query))}
    LIMIT ${request.perPage} OFFSET ${offsetOf(request)}
  `);

  const items = rows.map(toCard);
  const total = rows.length > 0 ? Number(rows[0]?.total ?? 0) : await countProducts(scope);
  return page(items, total, request);
}

/**
 * The typeahead runs the same predicates as the catalog, so what the dropdown
 * shows is the head of what the full result page shows — never a second,
 * differently-matched list.
 */
export async function searchSuggestions(
  rawQuery: string,
  locale: string,
  limit: number = SUGGESTION_LIMIT
): Promise<SearchSuggestions> {
  const query = rawQuery.trim().slice(0, MAX_QUERY_LENGTH);
  if (query.length < MIN_QUERY_LENGTH) return { query, items: [], total: 0 };

  const found = await listProducts(
    { ...EMPTY_SELECTION, query },
    locale,
    pageRequest(1, Math.max(1, limit))
  );
  return { query, items: found.items, total: found.total };
}

async function countProducts(scope: QueryScope): Promise<number> {
  const rows = await db().execute<{ total: string }>(sql`
    SELECT COUNT(*)::text AS total
    FROM product p
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${scope.locale}
    JOIN locale loc ON loc.code = ${scope.locale}
    ${variantRollup(scope.currency)}
    WHERE ${buildPredicates(scope)}
  `);
  return Number(rows[0]?.total ?? 0);
}

function toCard(row: CardRow): ProductCard {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    categorySlug: row.category_slug,
    inStock: Number(row.stock_quantity ?? 0) > 0,
    isFeatured: row.is_featured,
    ...(row.summary ? { summary: row.summary } : {}),
    ...(row.brand_name ? { brandName: row.brand_name } : {}),
    ...(row.min_price_minor ? { price: money(Number(row.min_price_minor), "USD") } : {}),
    ...(row.compare_at_minor ? { compareAtPrice: money(Number(row.compare_at_minor), "USD") } : {}),
    ...(row.image_key ? { imageUrl: mediaUrl(row.image_key) } : {}),
    ...(row.blur_data_url ? { blurDataUrl: row.blur_data_url } : {})
  };
}

/**
 * Counts are computed per dimension with that dimension's own selection lifted,
 * which is what lets a shopper widen a filter without first clearing it.
 */
export async function facetsFor(
  selection: FilterSelection,
  locale: string,
  definitions: readonly AttributeDefinitionView[]
): Promise<Facet[]> {
  const scope = scopeOf(selection, locale);
  /*
   * Each dimension is an independent query, so they go out together. Run in
   * sequence, a category with fifteen filters cost fifteen round trips before
   * the panel could render.
   */
  const facets = await Promise.all(
    definitions.map((definition) =>
      definition.isFilterable ? facetFor(definition, scope, locale) : undefined
    )
  );
  return facets.filter((facet): facet is Facet => facet !== undefined);
}

/** More values than this is a list nobody scrolls, and a count nobody reads. */
const MAX_FACET_VALUES = 100;

async function facetFor(
  definition: AttributeDefinitionView,
  scope: QueryScope,
  locale: string
): Promise<Facet | undefined> {
  if (definition.defaultWidget === "range" || definition.type === "number") {
    const bounds = await db().execute<{ min: string | null; max: string | null }>(sql`
      SELECT MIN(n.value)::text AS min, MAX(n.value)::text AS max
      FROM product p
      JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
      JOIN locale loc ON loc.code = ${locale}
      ${variantRollup(CURRENCY)}
      JOIN product_attribute_number n ON n.product_id = p.id AND n.key = ${definition.key}
      WHERE ${buildPredicates(scope, { excludeAttributeKey: definition.key })}
    `);
    const min = Number(bounds[0]?.min ?? 0);
    const max = Number(bounds[0]?.max ?? 0);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return undefined;
    return {
      key: definition.key,
      label: definition.label,
      widget: "range",
      collapsedByDefault: false,
      values: [],
      bounds: { min, max },
      ...(definition.unit ? { unit: definition.unit } : {})
    };
  }

  const counts = await db().execute<{ value: string; count: string }>(sql`
    SELECT value, COUNT(*)::text AS count
    FROM (
      SELECT jsonb_array_elements_text(
               CASE WHEN jsonb_typeof(p.attributes -> ${definition.key}) = 'array'
                    THEN p.attributes -> ${definition.key}
                    ELSE jsonb_build_array(p.attributes -> ${definition.key})
               END
             ) AS value
      FROM product p
      JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
      JOIN locale loc ON loc.code = ${locale}
      ${variantRollup(CURRENCY)}
      WHERE ${buildPredicates(scope, { excludeAttributeKey: definition.key })}
        AND p.attributes ? ${definition.key}
    ) expanded
    GROUP BY value
    ORDER BY count DESC, value ASC
    LIMIT ${MAX_FACET_VALUES}
  `);
  if (counts.length === 0) return undefined;

  const chosen = scope.selection.attributes[definition.key];
  const selectedValues = chosen?.kind === "values" ? chosen.values : [];

  return {
    key: definition.key,
    label: definition.label,
    widget: definition.defaultWidget,
    collapsedByDefault: counts.length > 8,
    ...(definition.unit ? { unit: definition.unit } : {}),
    values: counts.map((row) => {
      const option = definition.options.find((entry) => entry.value === row.value);
      return {
        value: row.value,
        label: option?.label ?? row.value,
        count: Number(row.count),
        selected: selectedValues.includes(row.value),
        ...(option?.hexColor ? { hexColor: option.hexColor } : {})
      };
    })
  };
}

interface DetailRow extends Record<string, unknown> {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  brand_id: string | null;
  brand_name: string | null;
  brand_slug: string | null;
  category_id: string;
  category_slug: string;
  category_name: string;
  attributes: Record<string, unknown>;
  average_rating: string | null;
  review_count: string;
}

export async function findProductBySlug(
  slug: string,
  locale: string
): Promise<ProductDetail | undefined> {
  const rows = await db().execute<DetailRow>(sql`
    SELECT
      p.id, t.slug, t.name, t.summary, t.description, t.seo_title, t.seo_description,
      p.brand_id, b.name AS brand_name, b.slug AS brand_slug,
      p.primary_category_id AS category_id, ct.slug AS category_slug, ct.name AS category_name,
      p.attributes,
      r.average_rating, r.review_count
    FROM product p
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN category_translation ct ON ct.category_id = p.primary_category_id AND ct.locale = ${locale}
    LEFT JOIN brand b ON b.id = p.brand_id
    LEFT JOIN LATERAL (
      SELECT AVG(rating)::numeric(3,2)::text AS average_rating, COUNT(*)::text AS review_count
      FROM review
      WHERE review.product_id = p.id AND review.status = 'approved'
    ) r ON TRUE
    WHERE t.slug = ${slug} AND p.status = 'active'
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) return undefined;

  const [images, variants, path] = await Promise.all([
    loadImages(row.id),
    loadVariants(row.id),
    loadBreadcrumb(row.category_id, locale)
  ]);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    categoryId: row.category_id,
    categorySlug: row.category_slug,
    categoryName: row.category_name,
    categoryPath: path,
    attributes: row.attributes,
    specifications: [],
    images,
    variants,
    reviewCount: Number(row.review_count ?? 0),
    ...(row.summary ? { summary: row.summary } : {}),
    ...(row.description ? { description: row.description } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {}),
    ...(row.brand_id ? { brandId: row.brand_id } : {}),
    ...(row.brand_name ? { brandName: row.brand_name } : {}),
    ...(row.brand_slug ? { brandSlug: row.brand_slug } : {}),
    ...(row.average_rating ? { averageRating: Number(row.average_rating) } : {})
  };
}

async function loadImages(productId: string) {
  const rows = await db().execute<{
    storage_key: string;
    width: number | null;
    height: number | null;
    blur_data_url: string | null;
  }>(sql`
    SELECT m.storage_key, m.width, m.height, m.blur_data_url
    FROM product_media pm
    JOIN media m ON m.id = pm.media_id
    WHERE pm.product_id = ${productId}::uuid
    ORDER BY pm.sort_order
  `);
  return rows.map((row) => ({
    url: mediaUrl(row.storage_key),
    ...(row.width ? { width: row.width } : {}),
    ...(row.height ? { height: row.height } : {}),
    ...(row.blur_data_url ? { blurDataUrl: row.blur_data_url } : {})
  }));
}

async function loadVariants(productId: string) {
  const rows = await db().execute<{
    id: string;
    sku: string;
    options: Record<string, string>;
    amount_minor: number;
    compare_at_minor: number | null;
    stock_quantity: number;
    weight_grams: number;
  }>(sql`
    SELECT v.id, v.sku, v.options, vp.amount_minor, vp.compare_at_minor,
           v.stock_quantity, v.weight_grams
    FROM variant v
    JOIN variant_price vp ON vp.variant_id = v.id AND vp.currency = ${CURRENCY}
    WHERE v.product_id = ${productId}::uuid AND v.is_active
    ORDER BY v.sort_order, v.sku
  `);
  const threshold = await lowStockThreshold();
  return rows.map((row) => ({
    id: row.id,
    sku: row.sku,
    options: row.options,
    price: money(Number(row.amount_minor), "USD"),
    availability: availabilityOf(Number(row.stock_quantity), threshold),
    weightGrams: Number(row.weight_grams),
    ...(row.compare_at_minor ? { compareAtPrice: money(Number(row.compare_at_minor), "USD") } : {})
  }));
}

async function loadBreadcrumb(categoryId: string, locale: string): Promise<BreadcrumbNode[]> {
  const rows = await db().execute<{ id: string; slug: string; name: string; depth: number }>(sql`
    WITH RECURSIVE trail AS (
      SELECT c.id, c.parent_id, 0 AS depth FROM category c WHERE c.id = ${categoryId}::uuid
      UNION ALL
      SELECT parent.id, parent.parent_id, trail.depth + 1
      FROM category parent JOIN trail ON trail.parent_id = parent.id
    )
    SELECT trail.id, ct.slug, ct.name, trail.depth
    FROM trail
    JOIN category_translation ct ON ct.category_id = trail.id AND ct.locale = ${locale}
    ORDER BY trail.depth DESC
  `);
  return rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name }));
}

/** Card data for an explicit id list; used by the client-held saved lists. */
export async function productCardsByIds(
  productIds: readonly string[],
  locale: string
): Promise<ProductCard[]> {
  if (productIds.length === 0) return [];
  const rows = await db().execute<CardRow>(sql`
    SELECT
      p.id, t.slug, t.name, t.summary, b.name AS brand_name, ct.slug AS category_slug,
      agg.min_price_minor, agg.compare_at_minor, agg.stock_quantity,
      m.storage_key AS image_key, m.blur_data_url, p.is_featured,
      '0' AS total
    FROM product p
    JOIN product_translation t ON t.product_id = p.id AND t.locale = ${locale}
    JOIN category_translation ct ON ct.category_id = p.primary_category_id AND ct.locale = ${locale}
    LEFT JOIN brand b ON b.id = p.brand_id
    ${variantRollup(CURRENCY)}
    LEFT JOIN LATERAL (
      SELECT md.storage_key, md.blur_data_url FROM product_media pm
      JOIN media md ON md.id = pm.media_id
      WHERE pm.product_id = p.id ORDER BY pm.sort_order LIMIT 1
    ) m ON TRUE
    WHERE p.id = ANY(${boundArray(productIds, "uuid")}) AND p.status = 'active'
    ORDER BY t.name
  `);
  return rows.map(toCard);
}

/**
 * Only attributes at least one candidate defines become rows, and identical
 * rows are dropped — a comparison table is useful for its differences.
 */
export async function comparisonMatrix(
  productIds: readonly string[],
  locale: string
): Promise<{ products: ProductCard[]; rows: ComparisonRow[] }> {
  const products = await productCardsByIds(productIds, locale);
  if (products.length === 0) return { products, rows: [] };

  const attributeRows = await db().execute<{ id: string; attributes: Record<string, unknown> }>(sql`
    SELECT id, attributes FROM product WHERE id = ANY(${boundArray(productIds, "uuid")})
  `);
  const byId = new Map(attributeRows.map((row) => [row.id, row.attributes]));
  const definitions = await attributeDefinitions(locale);

  const rows: ComparisonRow[] = [];
  for (const definition of definitions) {
    if (!definition.isComparable) continue;
    const values = products.map((product) => {
      const attributes = byId.get(product.id);
      if (!attributes || !(definition.key in attributes)) return undefined;
      return displayAttributeValue(definition, attributes[definition.key]);
    });
    if (values.every((value) => value === undefined)) continue;
    const distinct = new Set(values.map((value) => value ?? "—"));
    if (distinct.size === 1 && products.length > 1) continue;
    rows.push({
      key: definition.key,
      label: definition.label,
      values,
      ...(definition.unit ? { unit: definition.unit } : {})
    });
  }

  return { products, rows };
}

/**
 * Ranked ids become cards through the shared mapping, then are put back into
 * rank order — `productCardsByIds` sorts by name, which is right for a saved
 * list and wrong for a recommendation.
 */
async function cardsInOrder(ids: readonly string[], locale: string): Promise<ProductCard[]> {
  const cards = await productCardsByIds(ids, locale);
  const byId = new Map(cards.map((card) => [card.id, card]));
  return ids.flatMap((id) => {
    const card = byId.get(id);
    return card ? [card] : [];
  });
}

/**
 * What people actually put in the same basket. Computed from frozen order
 * lines, so it reflects what was bought rather than what is merchandised.
 */
export async function boughtTogether(
  productId: string,
  locale: string,
  limit = 4
): Promise<ProductCard[]> {
  const rows = await db().execute<{ product_id: string }>(sql`
    SELECT other_v.product_id, count(*) AS times
    FROM order_item mine
    JOIN variant mine_v ON mine_v.id = mine.variant_id
    JOIN order_item other ON other.order_id = mine.order_id AND other.id <> mine.id
    JOIN variant other_v ON other_v.id = other.variant_id
    JOIN product other_p ON other_p.id = other_v.product_id AND other_p.status = 'active'
    WHERE mine_v.product_id = ${productId}::uuid
      AND other_v.product_id <> ${productId}::uuid
    GROUP BY other_v.product_id
    ORDER BY times DESC, other_v.product_id
    LIMIT ${limit}
  `);
  return cardsInOrder(
    rows.map((row) => row.product_id),
    locale
  );
}

/**
 * Nearest neighbours inside the same category: most specifications in common
 * first, then closest in price. No second datastore, and no model to train —
 * the same reasoning as ADR-0005 applied to recommendations.
 */
export async function similarProducts(
  productId: string,
  locale: string,
  limit = 4
): Promise<ProductCard[]> {
  const rows = await db().execute<{ product_id: string }>(sql`
    WITH me AS (
      SELECT p.id, p.primary_category_id, p.attributes,
             (SELECT min(vp.amount_minor)
              FROM variant v JOIN variant_price vp ON vp.variant_id = v.id
              WHERE v.product_id = p.id AND vp.currency = ${CURRENCY}) AS price
      FROM product p WHERE p.id = ${productId}::uuid
    )
    SELECT p.id AS product_id
    FROM product p, me
    WHERE p.id <> me.id
      AND p.primary_category_id = me.primary_category_id
      AND p.status = 'active'
    ORDER BY
      (SELECT count(*) FROM jsonb_each(me.attributes) e
       WHERE p.attributes -> e.key = e.value) DESC,
      abs(COALESCE((SELECT min(vp.amount_minor)
                    FROM variant v JOIN variant_price vp ON vp.variant_id = v.id
                    WHERE v.product_id = p.id AND vp.currency = ${CURRENCY}), 0)
          - COALESCE(me.price, 0)),
      p.id
    LIMIT ${limit}
  `);
  return cardsInOrder(
    rows.map((row) => row.product_id),
    locale
  );
}
