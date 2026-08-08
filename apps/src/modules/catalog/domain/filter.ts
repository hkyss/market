export type SortKey = "relevance" | "price_asc" | "price_desc" | "newest" | "name";

export const SORT_KEYS: readonly SortKey[] = [
  "relevance",
  "price_asc",
  "price_desc",
  "newest",
  "name"
];

/** Option-style attributes select by value; numeric ones select by range. */
export type AttributeSelection =
  | { readonly kind: "values"; readonly values: readonly string[] }
  | { readonly kind: "range"; readonly min?: number; readonly max?: number };

export interface FilterSelection {
  readonly categoryId?: string;
  readonly brandIds: readonly string[];
  readonly priceMinMinor?: number;
  readonly priceMaxMinor?: number;
  readonly inStockOnly: boolean;
  readonly attributes: Readonly<Record<string, AttributeSelection>>;
  readonly query?: string;
  readonly sort: SortKey;
}

export const EMPTY_SELECTION: FilterSelection = {
  brandIds: [],
  inStockOnly: false,
  attributes: {},
  sort: "relevance"
};

/** Below this a query matches most of the catalog, so the typeahead stays quiet. */
export const MIN_QUERY_LENGTH = 2;

/** How many matches a typeahead shows before it offers the full result page. */
export const SUGGESTION_LIMIT = 5;

/** A longer query is a paste or an attack, never something a shopper typed. */
export const MAX_QUERY_LENGTH = 120;

const RESERVED = new Set([
  "page",
  "per_page",
  "sort",
  "search",
  "brand",
  "price",
  "price_min",
  "price_max",
  "in_stock"
]);

const MINOR_UNITS = 100;

/**
 * Reads a selection out of query parameters. Unknown keys become attribute
 * filters, which is what makes an admin-added attribute filterable with no
 * code change.
 */
export function parseFilterSelection(
  params: URLSearchParams,
  knownAttributeKeys: ReadonlySet<string>
): FilterSelection {
  const attributes: Record<string, AttributeSelection> = {};

  for (const key of new Set(params.keys())) {
    if (RESERVED.has(key)) continue;
    const attributeKey = key.endsWith("_min") || key.endsWith("_max") ? key.slice(0, -4) : key;
    if (!knownAttributeKeys.has(attributeKey)) continue;

    if (key.endsWith("_min") || key.endsWith("_max")) {
      const existing = attributes[attributeKey];
      const range = existing?.kind === "range" ? existing : { kind: "range" as const };
      const bound = Number(params.get(key));
      attributes[attributeKey] = Number.isFinite(bound)
        ? { ...range, [key.endsWith("_min") ? "min" : "max"]: bound }
        : range;
      continue;
    }

    const values = params
      .getAll(key)
      .flatMap((value) => value.split(","))
      .filter(Boolean);
    if (values.length > 0) attributes[attributeKey] = { kind: "values", values };
  }

  // A plain GET form cannot compose one parameter from two fields, so the
  // major-unit pair is accepted on input; output is always the canonical form.
  const [rangeMin, rangeMax] = parseRange(params.get("price"));
  const priceMin = rangeMin ?? toMinor(params.get("price_min"));
  const priceMax = rangeMax ?? toMinor(params.get("price_max"));

  return {
    brandIds: params
      .getAll("brand")
      .flatMap((value) => value.split(","))
      .filter(Boolean),
    inStockOnly: params.get("in_stock") === "1",
    attributes,
    sort: parseSort(params.get("sort")),
    ...(priceMin === undefined ? {} : { priceMinMinor: priceMin }),
    ...(priceMax === undefined ? {} : { priceMaxMinor: priceMax }),
    ...(params.get("search") ? { query: params.get("search") as string } : {})
  };
}

function parseRange(raw: string | null): [number | undefined, number | undefined] {
  if (!raw) return [undefined, undefined];
  const [min, max] = raw.split("-", 2);
  const asNumber = (value: string | undefined): number | undefined => {
    const parsed = Number(value);
    return value && Number.isFinite(parsed) ? parsed : undefined;
  };
  return [asNumber(min), asNumber(max)];
}

function toMinor(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.round(parsed * MINOR_UNITS) : undefined;
}

function parseSort(raw: string | null): SortKey {
  return SORT_KEYS.includes(raw as SortKey) ? (raw as SortKey) : "relevance";
}

/** Inverse of the parser; used for filter links and for landing-page canonicals. */
export function toSearchParams(selection: FilterSelection): URLSearchParams {
  const params = new URLSearchParams();
  if (selection.query) params.set("search", selection.query);
  if (selection.sort !== "relevance") params.set("sort", selection.sort);
  if (selection.brandIds.length > 0) params.set("brand", selection.brandIds.join(","));
  if (selection.inStockOnly) params.set("in_stock", "1");
  if (selection.priceMinMinor !== undefined || selection.priceMaxMinor !== undefined) {
    params.set("price", `${selection.priceMinMinor ?? ""}-${selection.priceMaxMinor ?? ""}`);
  }
  for (const [key, value] of Object.entries(selection.attributes)) {
    if (value.kind === "values") {
      if (value.values.length > 0) params.set(key, value.values.join(","));
      continue;
    }
    if (value.min !== undefined) params.set(`${key}_min`, String(value.min));
    if (value.max !== undefined) params.set(`${key}_max`, String(value.max));
  }
  return params;
}

export function isFiltered(selection: FilterSelection): boolean {
  return (
    selection.brandIds.length > 0 ||
    selection.inStockOnly ||
    selection.priceMinMinor !== undefined ||
    selection.priceMaxMinor !== undefined ||
    Object.keys(selection.attributes).length > 0 ||
    Boolean(selection.query)
  );
}

/** Returns the selection with one attribute value toggled on or off. */
export function toggleAttributeValue(
  selection: FilterSelection,
  key: string,
  value: string
): FilterSelection {
  const current = selection.attributes[key];
  const values = current?.kind === "values" ? current.values : [];
  const next = values.includes(value)
    ? values.filter((entry) => entry !== value)
    : [...values, value];

  const attributes = { ...selection.attributes };
  if (next.length === 0) delete attributes[key];
  else attributes[key] = { kind: "values", values: next };

  return { ...selection, attributes };
}

export function toggleBrand(selection: FilterSelection, brandId: string): FilterSelection {
  const brandIds = selection.brandIds.includes(brandId)
    ? selection.brandIds.filter((entry) => entry !== brandId)
    : [...selection.brandIds, brandId];
  return { ...selection, brandIds };
}
