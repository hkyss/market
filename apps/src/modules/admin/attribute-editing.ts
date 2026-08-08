import { sql } from "drizzle-orm";
import { AppError, db } from "@/modules/shared";
import type { AttributeType, FilterWidget } from "@/modules/catalog";
import type {
  AdminAttribute,
  AdminAttributeOption,
  AttributeInput,
  CategoryFilterConfig
} from "./domain/attributes";

export async function adminAttributes(locale: string): Promise<AdminAttribute[]> {
  const rows = await db().execute<{
    id: string;
    key: string;
    type: AttributeType;
    unit: string | null;
    label: string | null;
    default_widget: FilterWidget;
    is_filterable: boolean;
    is_comparable: boolean;
    show_in_specs: boolean;
    sort_order: number;
    usage_count: string;
  }>(sql`
    SELECT ad.id, ad.key, ad.type, ad.unit, adt.name AS label, ad.default_widget,
           ad.is_filterable, ad.is_comparable, ad.show_in_specs, ad.sort_order,
           (SELECT COUNT(*)::text FROM product p
             WHERE p.status = 'active' AND p.attributes ? ad.key) AS usage_count
    FROM attribute_definition ad
    LEFT JOIN attribute_definition_translation adt
      ON adt.attribute_definition_id = ad.id AND adt.locale = ${locale}
    ORDER BY ad.sort_order, ad.key
  `);

  const options = await db().execute<{
    id: string;
    attribute_definition_id: string;
    value: string;
    label: string | null;
    hex_color: string | null;
    sort_order: number;
    usage_count: string;
  }>(sql`
    SELECT ao.id, ao.attribute_definition_id, ao.value, aot.label, ao.hex_color, ao.sort_order,
           (SELECT COUNT(*)::text FROM product p
             JOIN attribute_definition d ON d.id = ao.attribute_definition_id
             WHERE p.status = 'active' AND p.attributes -> d.key ? ao.value) AS usage_count
    FROM attribute_option ao
    LEFT JOIN attribute_option_translation aot
      ON aot.attribute_option_id = ao.id AND aot.locale = ${locale}
    ORDER BY ao.sort_order, ao.value
  `);

  const byDefinition = new Map<string, AdminAttributeOption[]>();
  for (const option of options) {
    const list = byDefinition.get(option.attribute_definition_id) ?? [];
    list.push({
      id: option.id,
      value: option.value,
      label: option.label ?? option.value,
      sortOrder: Number(option.sort_order),
      usageCount: Number(option.usage_count),
      ...(option.hex_color ? { hexColor: option.hex_color } : {})
    });
    byDefinition.set(option.attribute_definition_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    type: row.type,
    label: row.label ?? row.key,
    defaultWidget: row.default_widget,
    isFilterable: row.is_filterable,
    isComparable: row.is_comparable,
    showInSpecs: row.show_in_specs,
    sortOrder: Number(row.sort_order),
    usageCount: Number(row.usage_count),
    options: byDefinition.get(row.id) ?? [],
    ...(row.unit ? { unit: row.unit } : {})
  }));
}

export async function createAttribute(locale: string, input: AttributeInput): Promise<string> {
  return db().transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      INSERT INTO attribute_definition
        (key, type, unit, default_widget, is_filterable, is_comparable, show_in_specs, sort_order)
      VALUES (${input.key}, ${input.type}::attribute_type, ${input.unit ?? null},
              ${input.defaultWidget}::filter_widget, ${input.isFilterable},
              ${input.isComparable}, ${input.showInSpecs}, ${input.sortOrder})
      RETURNING id
    `);
    const id = rows[0]?.id;
    if (!id) throw AppError.conflict("Attribute could not be created");
    await tx.execute(sql`
      INSERT INTO attribute_definition_translation (attribute_definition_id, locale, name)
      VALUES (${id}::uuid, ${locale}, ${input.label})
    `);
    return id;
  });
}

/** The key is immutable: product rows are addressed by it. */
export async function updateAttribute(
  id: string,
  locale: string,
  input: Omit<AttributeInput, "key" | "type">
): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`
      UPDATE attribute_definition SET
        unit = ${input.unit ?? null},
        default_widget = ${input.defaultWidget}::filter_widget,
        is_filterable = ${input.isFilterable},
        is_comparable = ${input.isComparable},
        show_in_specs = ${input.showInSpecs},
        sort_order = ${input.sortOrder},
        updated_at = now()
      WHERE id = ${id}::uuid
    `);
    await tx.execute(sql`
      INSERT INTO attribute_definition_translation (attribute_definition_id, locale, name)
      VALUES (${id}::uuid, ${locale}, ${input.label})
      ON CONFLICT (attribute_definition_id, locale) DO UPDATE SET name = EXCLUDED.name
    `);
  });
}

/**
 * Refuses while any active product still carries the key: deleting would leave
 * values in `product.attributes` that nothing can interpret.
 */
export async function deleteAttribute(id: string): Promise<void> {
  const rows = await db().execute<{ usage: string; key: string }>(sql`
    SELECT ad.key,
           (SELECT COUNT(*)::text FROM product p WHERE p.attributes ? ad.key) AS usage
    FROM attribute_definition ad WHERE ad.id = ${id}::uuid
  `);
  const row = rows[0];
  if (!row) throw AppError.notFound("Attribute", id);
  if (Number(row.usage) > 0) {
    throw AppError.conflict(
      `${row.key} is still set on ${row.usage} products; clear it from them first`
    );
  }
  await db().execute(sql`DELETE FROM attribute_definition WHERE id = ${id}::uuid`);
}

export async function addAttributeOption(
  attributeId: string,
  locale: string,
  option: { value: string; label: string; hexColor?: string; sortOrder: number }
): Promise<void> {
  await db().transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      INSERT INTO attribute_option (attribute_definition_id, value, hex_color, sort_order)
      VALUES (${attributeId}::uuid, ${option.value}, ${option.hexColor ?? null},
              ${option.sortOrder})
      ON CONFLICT (attribute_definition_id, value) DO NOTHING
      RETURNING id
    `);
    const id = rows[0]?.id;
    if (!id) throw AppError.conflict(`${option.value} already exists`);
    await tx.execute(sql`
      INSERT INTO attribute_option_translation (attribute_option_id, locale, label)
      VALUES (${id}::uuid, ${locale}, ${option.label})
    `);
  });
}

export async function deleteAttributeOption(optionId: string): Promise<void> {
  const rows = await db().execute<{ usage: string; value: string }>(sql`
    SELECT ao.value,
           (SELECT COUNT(*)::text FROM product p
             JOIN attribute_definition d ON d.id = ao.attribute_definition_id
             WHERE p.attributes -> d.key ? ao.value) AS usage
    FROM attribute_option ao WHERE ao.id = ${optionId}::uuid
  `);
  const row = rows[0];
  if (!row) throw AppError.notFound("Option", optionId);
  if (Number(row.usage) > 0) {
    throw AppError.conflict(`${row.value} is still used by ${row.usage} products`);
  }
  await db().execute(sql`DELETE FROM attribute_option WHERE id = ${optionId}::uuid`);
}

export async function categoryFilterConfig(
  categoryId: string,
  locale: string
): Promise<CategoryFilterConfig | undefined> {
  const names = await db().execute<{ name: string }>(sql`
    SELECT name FROM category_translation
    WHERE category_id = ${categoryId}::uuid AND locale = ${locale}
  `);
  if (!names[0]) return undefined;

  const assigned = await db().execute<{
    id: string;
    attribute_id: string;
    key: string;
    label: string | null;
    widget: FilterWidget;
    sort_order: number;
    collapsed: boolean;
  }>(sql`
    SELECT cf.id, ad.id AS attribute_id, ad.key, adt.name AS label, cf.widget, cf.sort_order,
           cf.is_collapsed_by_default AS collapsed
    FROM category_filter cf
    JOIN attribute_definition ad ON ad.id = cf.attribute_definition_id
    LEFT JOIN attribute_definition_translation adt
      ON adt.attribute_definition_id = ad.id AND adt.locale = ${locale}
    WHERE cf.category_id = ${categoryId}::uuid
    ORDER BY cf.sort_order
  `);

  // Only attributes products in this subtree actually carry are worth offering.
  const available = await db().execute<{
    id: string;
    key: string;
    label: string | null;
    usage_count: string;
  }>(sql`
    WITH RECURSIVE subtree AS (
      SELECT id FROM category WHERE id = ${categoryId}::uuid
      UNION ALL
      SELECT child.id FROM category child JOIN subtree ON child.parent_id = subtree.id
    )
    SELECT ad.id, ad.key, adt.name AS label, COUNT(p.id)::text AS usage_count
    FROM attribute_definition ad
    LEFT JOIN attribute_definition_translation adt
      ON adt.attribute_definition_id = ad.id AND adt.locale = ${locale}
    JOIN product p ON p.status = 'active'
      AND p.attributes ? ad.key
      AND (p.primary_category_id IN (SELECT id FROM subtree)
           OR EXISTS (SELECT 1 FROM product_category pc
                      WHERE pc.product_id = p.id AND pc.category_id IN (SELECT id FROM subtree)))
    WHERE ad.is_filterable
      AND ad.id NOT IN (
        SELECT attribute_definition_id FROM category_filter
        WHERE category_id = ${categoryId}::uuid
      )
    GROUP BY ad.id, ad.key, adt.name
    ORDER BY usage_count DESC, ad.key
  `);

  return {
    categoryId,
    categoryName: names[0].name,
    assigned: assigned.map((row) => ({
      id: row.id,
      attributeId: row.attribute_id,
      key: row.key,
      label: row.label ?? row.key,
      widget: row.widget,
      sortOrder: Number(row.sort_order),
      isCollapsedByDefault: row.collapsed
    })),
    available: available.map((row) => ({
      id: row.id,
      key: row.key,
      label: row.label ?? row.key,
      usageCount: Number(row.usage_count)
    }))
  };
}

export async function assignCategoryFilter(categoryId: string, attributeId: string): Promise<void> {
  await db().execute(sql`
    INSERT INTO category_filter (category_id, attribute_definition_id, widget, sort_order)
    SELECT ${categoryId}::uuid, ad.id, ad.default_widget,
           COALESCE((SELECT MAX(sort_order) + 1 FROM category_filter
                     WHERE category_id = ${categoryId}::uuid), 0)
    FROM attribute_definition ad WHERE ad.id = ${attributeId}::uuid
    ON CONFLICT (category_id, attribute_definition_id) DO NOTHING
  `);
}

export async function removeCategoryFilter(filterId: string): Promise<void> {
  await db().execute(sql`DELETE FROM category_filter WHERE id = ${filterId}::uuid`);
}

export async function saveCategoryFilters(
  categoryId: string,
  rows: readonly { id: string; widget: FilterWidget; sortOrder: number; collapsed: boolean }[]
): Promise<void> {
  await db().transaction(async (tx) => {
    for (const row of rows) {
      await tx.execute(sql`
        UPDATE category_filter SET widget = ${row.widget}::filter_widget,
          sort_order = ${row.sortOrder}, is_collapsed_by_default = ${row.collapsed}
        WHERE id = ${row.id}::uuid AND category_id = ${categoryId}::uuid
      `);
    }
  });
}

export async function categoriesWithFilterCounts(
  locale: string
): Promise<
  { id: string; name: string; slug: string; filterCount: number; productCount: number }[]
> {
  const rows = await db().execute<{
    id: string;
    name: string;
    slug: string;
    filter_count: string;
    product_count: string;
  }>(sql`
    SELECT c.id, ct.name, ct.slug,
           (SELECT COUNT(*)::text FROM category_filter cf WHERE cf.category_id = c.id)
             AS filter_count,
           (SELECT COUNT(*)::text FROM product p
             WHERE p.primary_category_id = c.id AND p.status = 'active') AS product_count
    FROM category c
    JOIN category_translation ct ON ct.category_id = c.id AND ct.locale = ${locale}
    WHERE c.is_active
    ORDER BY c.sort_order, ct.name
  `);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    filterCount: Number(row.filter_count),
    productCount: Number(row.product_count)
  }));
}
