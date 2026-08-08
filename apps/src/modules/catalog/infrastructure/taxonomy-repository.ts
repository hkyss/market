import { sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/modules/shared";
import { mediaUrl } from "@/modules/media";
import type {
  AttributeDefinitionView,
  AttributeOptionView,
  AttributeType,
  FilterWidget
} from "../domain/attribute";
import { boundArray } from "./product-query";

export interface CategoryNode {
  readonly id: string;
  readonly parentId?: string;
  readonly slug: string;
  readonly name: string;
  readonly description?: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  readonly imageUrl?: string;
  /** Active children this node has in the database, loaded or not. */
  readonly childCount: number;
  /** Children that were actually loaded; empty off the open path. */
  readonly children: readonly CategoryNode[];
}

interface CategoryRow extends Record<string, unknown> {
  id: string;
  parent_id: string | null;
  slug: string;
  name: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  image_key: string | null;
  child_count: string;
}

/** A node's active children, counted through `category_parent_idx`. */
const childCount = sql`
  (SELECT COUNT(*)::text FROM category k WHERE k.parent_id = c.id AND k.is_active)
`;

/**
 * The rows a sidebar needs to draw one open branch: every root, plus the
 * children of each category on the trail down to `activeSlug`. A closed branch
 * costs nothing, so the query stays the same size whether the store has fifty
 * categories or fifty thousand — only its depth changes.
 */
export const navigationTree = cache(
  async (locale: string, activeSlug?: string): Promise<CategoryNode[]> => {
    const rows = await db().execute<CategoryRow>(sql`
      WITH RECURSIVE trail AS (
        SELECT c.id, c.parent_id
        FROM category c
        JOIN category_translation ct ON ct.category_id = c.id AND ct.locale = ${locale}
        WHERE ct.slug = ${activeSlug ?? null} AND c.is_active
        UNION ALL
        SELECT parent.id, parent.parent_id
        FROM category parent
        JOIN trail ON trail.parent_id = parent.id
      )
      SELECT c.id, c.parent_id, ct.slug, ct.name, ct.description,
             ct.seo_title, ct.seo_description, m.storage_key AS image_key,
             ${childCount} AS child_count
      FROM category c
      JOIN category_translation ct ON ct.category_id = c.id AND ct.locale = ${locale}
      LEFT JOIN media m ON m.id = c.image_media_id
      WHERE c.is_active
        AND (c.parent_id IS NULL OR c.parent_id IN (SELECT id FROM trail))
      ORDER BY c.sort_order, ct.name
    `);
    return buildTree(rows);
  }
);

/** Top-level categories only, for the home grid and the footer. */
export const rootCategories = cache(
  async (locale: string, limit: number = 12): Promise<CategoryNode[]> => {
    const rows = await db().execute<CategoryRow>(sql`
      SELECT c.id, c.parent_id, ct.slug, ct.name, ct.description,
             ct.seo_title, ct.seo_description, m.storage_key AS image_key,
             ${childCount} AS child_count
      FROM category c
      JOIN category_translation ct ON ct.category_id = c.id AND ct.locale = ${locale}
      LEFT JOIN media m ON m.id = c.image_media_id
      WHERE c.is_active AND c.parent_id IS NULL
      ORDER BY c.sort_order, ct.name
      LIMIT ${limit}
    `);
    return rows.map((row) => toNode(row));
  }
);

/**
 * A slug is unique per locale and indexed, so this is one index lookup. It is
 * memoized per request because `generateMetadata` and the page body both need
 * the same node.
 */
export const findCategoryBySlug = cache(
  async (slug: string, locale: string): Promise<CategoryNode | undefined> => {
    const rows = await db().execute<CategoryRow>(sql`
      SELECT c.id, c.parent_id, ct.slug, ct.name, ct.description,
             ct.seo_title, ct.seo_description, m.storage_key AS image_key,
             ${childCount} AS child_count
      FROM category c
      JOIN category_translation ct ON ct.category_id = c.id AND ct.locale = ${locale}
      LEFT JOIN media m ON m.id = c.image_media_id
      WHERE ct.slug = ${slug} AND c.is_active
      LIMIT 1
    `);
    return rows[0] ? toNode(rows[0]) : undefined;
  }
);

/**
 * Root-to-node path through an already-loaded tree. The trail is a by-product
 * of `navigationTree`, so a breadcrumb costs no extra query.
 */
export function trailTo(nodes: readonly CategoryNode[], slug: string | undefined): CategoryNode[] {
  if (!slug) return [];
  for (const node of nodes) {
    if (node.slug === slug) return [node];
    const below = trailTo(node.children, slug);
    if (below.length > 0) return [node, ...below];
  }
  return [];
}

function toNode(row: CategoryRow, children: readonly CategoryNode[] = []): CategoryNode {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    childCount: Number(row.child_count),
    children,
    ...(row.parent_id ? { parentId: row.parent_id } : {}),
    ...(row.description ? { description: row.description } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {}),
    ...(row.image_key ? { imageUrl: mediaUrl(row.image_key) } : {})
  };
}

function buildTree(rows: readonly CategoryRow[]): CategoryNode[] {
  const byParent = new Map<string | null, CategoryRow[]>();
  for (const row of rows) {
    const siblings = byParent.get(row.parent_id) ?? [];
    siblings.push(row);
    byParent.set(row.parent_id, siblings);
  }
  const build = (parentId: string | null): CategoryNode[] =>
    (byParent.get(parentId) ?? []).map((row) => toNode(row, build(row.id)));
  return build(null);
}

interface AttributeRow extends Record<string, unknown> {
  id: string;
  key: string;
  type: AttributeType;
  unit: string | null;
  label: string;
  default_widget: FilterWidget;
  is_filterable: boolean;
  is_comparable: boolean;
  show_in_specs: boolean;
  sort_order: number;
  widget_override: FilterWidget | null;
  collapsed: boolean | null;
}

/**
 * When a category id is given, only the attributes an operator configured for
 * that category come back, in the order they configured — that is the
 * admin-managed filter set.
 */
export async function attributeDefinitions(
  locale: string,
  categoryId?: string
): Promise<AttributeDefinitionView[]> {
  const rows = categoryId
    ? await db().execute<AttributeRow>(sql`
        SELECT ad.id, ad.key, ad.type, ad.unit, adt.name AS label, ad.default_widget,
               ad.is_filterable, ad.is_comparable, ad.show_in_specs,
               cf.sort_order, cf.widget AS widget_override,
               cf.is_collapsed_by_default AS collapsed
        FROM category_filter cf
        JOIN attribute_definition ad ON ad.id = cf.attribute_definition_id
        JOIN attribute_definition_translation adt
          ON adt.attribute_definition_id = ad.id AND adt.locale = ${locale}
        WHERE cf.category_id = ${categoryId}::uuid
        ORDER BY cf.sort_order
      `)
    : await db().execute<AttributeRow>(sql`
        SELECT ad.id, ad.key, ad.type, ad.unit, adt.name AS label, ad.default_widget,
               ad.is_filterable, ad.is_comparable, ad.show_in_specs,
               ad.sort_order, NULL AS widget_override, NULL AS collapsed
        FROM attribute_definition ad
        JOIN attribute_definition_translation adt
          ON adt.attribute_definition_id = ad.id AND adt.locale = ${locale}
        ORDER BY ad.sort_order, adt.name
      `);

  if (rows.length === 0) return [];
  const options = await loadOptions(
    rows.map((row) => row.id),
    locale
  );

  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    type: row.type,
    label: row.label,
    defaultWidget: row.widget_override ?? row.default_widget,
    isFilterable: row.is_filterable,
    isComparable: row.is_comparable,
    showInSpecs: row.show_in_specs,
    sortOrder: Number(row.sort_order),
    options: options.get(row.id) ?? [],
    ...(row.unit ? { unit: row.unit } : {})
  }));
}

async function loadOptions(
  definitionIds: readonly string[],
  locale: string
): Promise<Map<string, AttributeOptionView[]>> {
  const rows = await db().execute<{
    id: string;
    attribute_definition_id: string;
    value: string;
    label: string | null;
    hex_color: string | null;
    sort_order: number;
  }>(sql`
    SELECT ao.id, ao.attribute_definition_id, ao.value, aot.label, ao.hex_color, ao.sort_order
    FROM attribute_option ao
    LEFT JOIN attribute_option_translation aot
      ON aot.attribute_option_id = ao.id AND aot.locale = ${locale}
    WHERE ao.attribute_definition_id = ANY(${boundArray(definitionIds, "uuid")})
    ORDER BY ao.sort_order, ao.value
  `);

  const grouped = new Map<string, AttributeOptionView[]>();
  for (const row of rows) {
    const list = grouped.get(row.attribute_definition_id) ?? [];
    list.push({
      id: row.id,
      value: row.value,
      label: row.label ?? row.value,
      sortOrder: Number(row.sort_order),
      ...(row.hex_color ? { hexColor: row.hex_color } : {})
    });
    grouped.set(row.attribute_definition_id, list);
  }
  return grouped;
}

export async function listBrands(): Promise<{ id: string; slug: string; name: string }[]> {
  return db().execute<{ id: string; slug: string; name: string }>(sql`
    SELECT id, slug, name FROM brand ORDER BY sort_order, name
  `);
}

export interface FilterLandingPageView {
  readonly id: string;
  readonly categoryId: string;
  readonly categorySlug: string;
  readonly slug: string;
  readonly heading: string;
  readonly intro?: string;
  readonly body?: string;
  readonly seoTitle?: string;
  readonly seoDescription?: string;
  /** Stored in the same shape the filter parser produces. */
  readonly filter: Record<string, string | string[] | number | boolean>;
}

export async function findLandingPage(
  slug: string,
  locale: string
): Promise<FilterLandingPageView | undefined> {
  const rows = await db().execute<{
    id: string;
    category_id: string;
    category_slug: string;
    slug: string;
    heading: string;
    intro: string | null;
    body: string | null;
    seo_title: string | null;
    seo_description: string | null;
    filter: Record<string, string | string[] | number | boolean>;
  }>(sql`
    SELECT l.id, l.category_id, ct.slug AS category_slug, t.slug, t.heading, t.intro, t.body,
           t.seo_title, t.seo_description, l.filter
    FROM filter_landing_page l
    JOIN filter_landing_page_translation t
      ON t.filter_landing_page_id = l.id AND t.locale = ${locale}
    JOIN category_translation ct ON ct.category_id = l.category_id AND ct.locale = ${locale}
    WHERE t.slug = ${slug} AND l.is_active
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    categoryId: row.category_id,
    categorySlug: row.category_slug,
    slug: row.slug,
    heading: row.heading,
    filter: row.filter,
    ...(row.intro ? { intro: row.intro } : {}),
    ...(row.body ? { body: row.body } : {}),
    ...(row.seo_title ? { seoTitle: row.seo_title } : {}),
    ...(row.seo_description ? { seoDescription: row.seo_description } : {})
  };
}

export async function landingPagesFor(
  categoryId: string,
  locale: string
): Promise<{ slug: string; heading: string }[]> {
  return db().execute<{ slug: string; heading: string }>(sql`
    SELECT t.slug, t.heading
    FROM filter_landing_page l
    JOIN filter_landing_page_translation t
      ON t.filter_landing_page_id = l.id AND t.locale = ${locale}
    WHERE l.category_id = ${categoryId}::uuid AND l.is_active
    ORDER BY l.sort_order
  `);
}
