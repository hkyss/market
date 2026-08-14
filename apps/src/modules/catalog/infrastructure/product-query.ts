import { sql, type SQL } from "drizzle-orm";
import type { AttributeSelection, FilterSelection, SortKey } from "../domain/filter";

/**
 * Predicates are built once and reused by the listing, the count, and every
 * facet query, so those three can never disagree about what is being filtered.
 */
export interface QueryScope {
  readonly locale: string;
  readonly currency: string;
  readonly selection: FilterSelection;
}

/** All descendants of a category, including itself. */
export function categorySubtree(categoryId: string): SQL {
  return sql`
    WITH RECURSIVE subtree AS (
      SELECT id FROM category WHERE id = ${categoryId}::uuid
      UNION ALL
      SELECT child.id FROM category child JOIN subtree ON child.parent_id = subtree.id
    )
    SELECT id FROM subtree
  `;
}

/**
 * A filter value always arrives as text — it came from a query string or from a
 * stored landing-page filter. The attribute it is compared against may be a
 * string, a boolean or a number, and JSONB containment does not convert: the
 * document `{"balanced": true}` is not contained by `{"balanced": ["true"]}`
 * nor by `{"balanced": "true"}`.
 */
function containmentForms(key: string, value: string): SQL[] {
  const typed: unknown[] = [value];
  if (value === "true") typed.push(true);
  else if (value === "false") typed.push(false);
  else if (value.trim() !== "" && Number.isFinite(Number(value))) typed.push(Number(value));

  return typed.flatMap((candidate) => [
    // A multi-valued attribute holds an array...
    sql`p.attributes @> ${JSON.stringify({ [key]: [candidate] })}::jsonb`,
    // ...and a single-valued one holds the value itself.
    sql`p.attributes @> ${JSON.stringify({ [key]: candidate })}::jsonb`
  ]);
}

export function attributePredicate(key: string, selection: AttributeSelection): SQL | undefined {
  if (selection.kind === "values") {
    if (selection.values.length === 0) return undefined;
    /*
     * Containment against the whole column is what the GIN index on
     * `attributes` can answer. `attributes -> key ?| …` reads the same and
     * returns the same rows, but its left side is an expression the index does
     * not cover, so it scans the table instead.
     */
    const matches = selection.values.flatMap((value) => containmentForms(key, value));
    return sql`(${sql.join(matches, sql` OR `)})`;
  }

  const bounds: SQL[] = [];
  if (selection.min !== undefined) bounds.push(sql`n.value >= ${selection.min}`);
  if (selection.max !== undefined) bounds.push(sql`n.value <= ${selection.max}`);
  if (bounds.length === 0) return undefined;

  // The same comparison against the extracted column, which is indexed.
  return sql`EXISTS (
    SELECT 1 FROM product_attribute_number n
    WHERE n.product_id = p.id AND n.key = ${key} AND ${joinAnd(bounds)}
  )`;
}

export interface PredicateOptions {
  /** Facet counts for a dimension must ignore that dimension's own selection. */
  readonly excludeAttributeKey?: string;
  readonly excludeBrands?: boolean;
  readonly excludePrice?: boolean;
}

export function buildPredicates(scope: QueryScope, options: PredicateOptions = {}): SQL {
  const { selection } = scope;
  const clauses: SQL[] = [sql`p.status = 'active'`];

  if (selection.categoryId) {
    clauses.push(sql`(
      p.primary_category_id IN (${categorySubtree(selection.categoryId)})
      OR EXISTS (
        SELECT 1 FROM product_category pc
        WHERE pc.product_id = p.id
          AND pc.category_id IN (${categorySubtree(selection.categoryId)})
      )
    )`);
  }

  if (!options.excludeBrands && selection.brandIds.length > 0) {
    clauses.push(sql`p.brand_id = ANY(${boundArray(selection.brandIds, "uuid")})`);
  }

  if (selection.inStockOnly) {
    clauses.push(sql`agg.stock_quantity > 0`);
  }

  if (!options.excludePrice) {
    if (selection.priceMinMinor !== undefined) {
      clauses.push(sql`agg.min_price_minor >= ${selection.priceMinMinor}`);
    }
    if (selection.priceMaxMinor !== undefined) {
      clauses.push(sql`agg.min_price_minor <= ${selection.priceMaxMinor}`);
    }
  }

  for (const [key, value] of Object.entries(selection.attributes)) {
    if (key === options.excludeAttributeKey) continue;
    const predicate = attributePredicate(key, value);
    if (predicate) clauses.push(predicate);
  }

  if (selection.query) {
    clauses.push(sql`(
      t.search_vector @@ plainto_tsquery(loc.text_search_config::regconfig, ${selection.query})
      OR t.name ILIKE ${"%" + selection.query + "%"}
      OR t.name % ${selection.query}
    )`);
  }

  return joinAnd(clauses);
}

/**
 * A product's price and stock come from its variants, read here from the rollup
 * a trigger keeps current. As a LATERAL aggregate every candidate had to fold
 * all of its variants before the price or stock predicate could reject it, so
 * the cost tracked the number of variants rather than the number of results.
 */
export function variantRollup(currency: string): SQL {
  return sql`
    LEFT JOIN product_variant_rollup agg
      ON agg.product_id = p.id AND agg.currency = ${currency}
  `;
}

export function orderBy(sort: SortKey, hasQuery: boolean): SQL {
  switch (sort) {
    case "price_asc":
      return sql`agg.min_price_minor ASC NULLS LAST, t.name ASC`;
    case "price_desc":
      return sql`agg.min_price_minor DESC NULLS LAST, t.name ASC`;
    case "newest":
      return sql`p.published_at DESC NULLS LAST, p.created_at DESC`;
    case "name":
      return sql`t.name ASC`;
    case "relevance":
    default:
      return hasQuery
        ? sql`p.is_featured DESC, t.name ASC`
        : sql`p.is_featured DESC, p.published_at DESC NULLS LAST, t.name ASC`;
  }
}

/**
 * Drizzle spreads a JS array into a parameter list, which Postgres reads as a
 * record. Binding each element and rebuilding the literal keeps it an array
 * without ever concatenating a caller-supplied value into the statement.
 */
export function boundArray(values: readonly string[], type: "uuid" | "text"): SQL {
  const elements = sql.join(
    values.map((value) => sql`${value}`),
    sql`, `
  );
  return sql`ARRAY[${elements}]::${sql.raw(type)}[]`;
}

function joinAnd(clauses: readonly SQL[]): SQL {
  return clauses.reduce((acc, clause, index) => (index === 0 ? clause : sql`${acc} AND ${clause}`));
}
