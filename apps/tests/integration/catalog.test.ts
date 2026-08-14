import { describe, expect, it } from "vitest";
import {
  attributeDefinitions,
  EMPTY_SELECTION,
  facetsFor,
  findCategoryBySlug,
  findProductBySlug,
  listProducts,
  navigationTree,
  rootCategories,
  trailTo,
  type FilterSelection
} from "@/modules/catalog";
import { pageRequest } from "@/modules/shared";

const LOCALE = "en";
const request = pageRequest(1, 50);

async function guitarSelection(overrides: Partial<FilterSelection> = {}): Promise<FilterSelection> {
  const category = await findCategoryBySlug("electric-guitars", LOCALE);
  return { ...EMPTY_SELECTION, categoryId: category?.id, ...overrides };
}

describe("catalog listing", () => {
  it("returns active products with a price and stock flag", async () => {
    const result = await listProducts(EMPTY_SELECTION, LOCALE, request);

    expect(result.total).toBeGreaterThan(10);
    const strat = result.items.find((item) => item.slug === "player-ii-stratocaster");
    expect(strat?.price?.amountMinor).toBe(89_900);
    expect(strat?.inStock).toBe(true);
    expect(strat?.brandName).toBe("Fender");
  });

  it("scopes a category to its whole subtree", async () => {
    const guitars = await findCategoryBySlug("guitars", LOCALE);
    const result = await listProducts(
      { ...EMPTY_SELECTION, categoryId: guitars?.id },
      LOCALE,
      request
    );

    const slugs = result.items.map((item) => item.slug);
    expect(slugs).toContain("player-ii-stratocaster");
    expect(slugs).toContain("fg9-r-dreadnought");
    expect(slugs).toContain("player-ii-jazz-bass");
  });

  it("includes a product placed in a secondary category", async () => {
    const guitars = await findCategoryBySlug("guitars", LOCALE);
    const result = await listProducts(
      { ...EMPTY_SELECTION, categoryId: guitars?.id },
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toContain("braided-instrument-cable");
  });

  it("filters on a JSONB option attribute", async () => {
    const result = await listProducts(
      await guitarSelection({ attributes: { pickups: { kind: "values", values: ["hh"] } } }),
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toEqual(["les-paul-standard-60s"]);
  });

  it("treats several values in one dimension as OR", async () => {
    const result = await listProducts(
      await guitarSelection({
        attributes: { pickups: { kind: "values", values: ["hh", "hss"] } }
      }),
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug).sort()).toEqual([
      "les-paul-standard-60s",
      "pacifica-612-vii"
    ]);
  });

  it("treats separate dimensions as AND", async () => {
    const result = await listProducts(
      await guitarSelection({
        attributes: {
          pickups: { kind: "values", values: ["hh"] },
          body_wood: { kind: "values", values: ["alder"] }
        }
      }),
      LOCALE,
      request
    );

    expect(result.items).toHaveLength(0);
  });

  it("filters on a numeric attribute range", async () => {
    const result = await listProducts(
      await guitarSelection({ attributes: { scale_length_mm: { kind: "range", max: 630 } } }),
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toEqual(["les-paul-standard-60s"]);
  });

  it("filters on price computed from the cheapest variant", async () => {
    const result = await listProducts(
      { ...EMPTY_SELECTION, priceMaxMinor: 3_000 },
      LOCALE,
      request
    );

    expect(result.items.every((item) => (item.price?.amountMinor ?? 0) <= 3_000)).toBe(true);
    expect(result.items.map((item) => item.slug)).toContain("regular-slinky-nickel");
  });

  it("hides products with no stock when asked", async () => {
    const all = await listProducts(await guitarSelection(), LOCALE, request);
    const inStock = await listProducts(
      await guitarSelection({ inStockOnly: true }),
      LOCALE,
      request
    );

    expect(all.items.map((item) => item.slug)).toContain("pacifica-612-vii");
    expect(inStock.items.every((item) => item.inStock)).toBe(true);
  });

  it("finds a product by a misspelled name through trigram similarity", async () => {
    const result = await listProducts(
      { ...EMPTY_SELECTION, query: "stratocasterr" },
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toContain("player-ii-stratocaster");
  });

  it("sorts by price in both directions", async () => {
    const ascending = await listProducts(
      { ...EMPTY_SELECTION, sort: "price_asc" },
      LOCALE,
      request
    );
    const descending = await listProducts(
      { ...EMPTY_SELECTION, sort: "price_desc" },
      LOCALE,
      request
    );

    const first = ascending.items[0]?.price?.amountMinor ?? 0;
    const last = descending.items[0]?.price?.amountMinor ?? 0;
    expect(first).toBeLessThan(last);
  });
});

describe("facets", () => {
  it("counts values for the filters an operator configured on the category", async () => {
    const category = await findCategoryBySlug("electric-guitars", LOCALE);
    const definitions = await attributeDefinitions(LOCALE, category?.id);
    const facets = await facetsFor(
      { ...EMPTY_SELECTION, categoryId: category?.id },
      LOCALE,
      definitions
    );

    expect(definitions.map((entry) => entry.key)).toEqual([
      "finish",
      "pickups",
      "body_wood",
      "frets",
      "scale_length_mm"
    ]);
    const pickups = facets.find((facet) => facet.key === "pickups");
    expect(pickups?.values.find((value) => value.value === "hh")?.count).toBe(1);
    expect(pickups?.values.find((value) => value.value === "sss")?.count).toBe(1);
  });

  it("keeps a dimension countable after it has been selected", async () => {
    const category = await findCategoryBySlug("electric-guitars", LOCALE);
    const definitions = await attributeDefinitions(LOCALE, category?.id);
    const facets = await facetsFor(
      {
        ...EMPTY_SELECTION,
        categoryId: category?.id,
        attributes: { pickups: { kind: "values", values: ["hh"] } }
      },
      LOCALE,
      definitions
    );

    const pickups = facets.find((facet) => facet.key === "pickups");
    expect(pickups?.values.find((value) => value.value === "sss")?.count).toBe(1);
    expect(pickups?.values.find((value) => value.value === "hh")?.selected).toBe(true);
  });

  it("narrows other dimensions by the current selection", async () => {
    const category = await findCategoryBySlug("electric-guitars", LOCALE);
    const definitions = await attributeDefinitions(LOCALE, category?.id);
    const facets = await facetsFor(
      {
        ...EMPTY_SELECTION,
        categoryId: category?.id,
        attributes: { pickups: { kind: "values", values: ["hh"] } }
      },
      LOCALE,
      definitions
    );

    const wood = facets.find((facet) => facet.key === "body_wood");
    expect(wood?.values.map((value) => value.value)).toEqual(["mahogany"]);
  });

  it("reports numeric bounds for a range facet", async () => {
    const category = await findCategoryBySlug("electric-guitars", LOCALE);
    const definitions = await attributeDefinitions(LOCALE, category?.id);
    const facets = await facetsFor(
      { ...EMPTY_SELECTION, categoryId: category?.id },
      LOCALE,
      definitions
    );

    expect(facets.find((facet) => facet.key === "scale_length_mm")?.bounds).toEqual({
      min: 628,
      max: 648
    });
  });
});

describe("product detail", () => {
  it("loads variants, breadcrumb and brand for a product", async () => {
    const product = await findProductBySlug("player-ii-stratocaster", LOCALE);

    expect(product?.name).toBe("Player II Stratocaster");
    expect(product?.variants).toHaveLength(3);
    expect(product?.variants[0]?.price.amountMinor).toBe(89_900);
    expect(product?.categoryPath.map((node) => node.slug)).toEqual(["guitars", "electric-guitars"]);
  });

  it("returns nothing for an unknown slug", async () => {
    expect(await findProductBySlug("no-such-product", LOCALE)).toBeUndefined();
  });
});

describe("category navigation", () => {
  const ROOTS = ["guitars", "amplification", "studio", "accessories"];

  it("loads roots only when no category is open", async () => {
    const tree = await navigationTree(LOCALE);

    expect(tree.map((node) => node.slug)).toEqual(ROOTS);
    expect(tree.every((node) => node.children.length === 0)).toBe(true);
  });

  it("opens only the branch the active category sits on", async () => {
    const tree = await navigationTree(LOCALE, "electric-guitars");
    const guitars = tree.find((node) => node.slug === "guitars");

    expect(tree.map((node) => node.slug)).toEqual(ROOTS);
    expect(guitars?.children.map((node) => node.slug)).toEqual([
      "electric-guitars",
      "acoustic-guitars",
      "bass-guitars"
    ]);
    // Sibling roots stay closed, which is what keeps the query bounded.
    expect(
      tree.filter((node) => node.slug !== "guitars").every((n) => n.children.length === 0)
    ).toBe(true);
  });

  it("reports children a node has but has not loaded", async () => {
    const tree = await navigationTree(LOCALE);
    const guitars = tree.find((node) => node.slug === "guitars");

    expect(guitars?.childCount).toBe(3);
    expect(guitars?.children).toHaveLength(0);
  });

  it("derives the ancestor trail from the loaded tree", async () => {
    const tree = await navigationTree(LOCALE, "electric-guitars");

    expect(trailTo(tree, "electric-guitars").map((node) => node.slug)).toEqual([
      "guitars",
      "electric-guitars"
    ]);
    expect(trailTo(tree, undefined)).toEqual([]);
  });

  it("lists top-level categories with their child counts", async () => {
    const roots = await rootCategories(LOCALE);

    expect(roots.map((node) => node.slug)).toEqual(ROOTS);
    expect(roots.find((node) => node.slug === "guitars")?.childCount).toBe(3);
  });
});

describe("scalar attribute filters", () => {
  /*
   * A filter value always arrives as text, but the attribute it is compared
   * against may be a boolean or a number, and JSONB containment does not
   * convert. This used to match nothing at all for those, silently: the
   * `balanced-xlr-cables` landing page showed an empty catalogue.
   */
  it("matches a boolean attribute stored as a boolean", async () => {
    const result = await listProducts(
      { ...EMPTY_SELECTION, attributes: { balanced: { kind: "values", values: ["true"] } } },
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toContain("microphone-cable-xlr");
    expect(result.items.map((item) => item.slug)).not.toContain("braided-instrument-cable");
  });

  it("still matches a multi-valued attribute stored as an array", async () => {
    const result = await listProducts(
      { ...EMPTY_SELECTION, attributes: { connector: { kind: "values", values: ["xlr"] } } },
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toContain("microphone-cable-xlr");
  });

  it("does not confuse the string 'false' with the boolean", async () => {
    const result = await listProducts(
      { ...EMPTY_SELECTION, attributes: { balanced: { kind: "values", values: ["false"] } } },
      LOCALE,
      request
    );

    expect(result.items.map((item) => item.slug)).toContain("braided-instrument-cable");
    expect(result.items.map((item) => item.slug)).not.toContain("microphone-cable-xlr");
  });
});
