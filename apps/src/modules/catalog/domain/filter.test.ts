import { describe, expect, it } from "vitest";
import {
  EMPTY_SELECTION,
  isFiltered,
  parseFilterSelection,
  toSearchParams,
  toggleAttributeValue,
  toggleBrand
} from "./filter";

const known = new Set(["pickups", "frets", "body_wood"]);

function parse(query: string) {
  return parseFilterSelection(new URLSearchParams(query), known);
}

describe("parseFilterSelection", () => {
  it("returns an unfiltered selection for an empty query", () => {
    expect(isFiltered(parse(""))).toBe(false);
  });

  it("reads comma-separated option values", () => {
    expect(parse("pickups=hss,ss").attributes.pickups).toEqual({
      kind: "values",
      values: ["hss", "ss"]
    });
  });

  it("merges repeated parameters into one dimension", () => {
    expect(parse("pickups=hss&pickups=ss").attributes.pickups).toEqual({
      kind: "values",
      values: ["hss", "ss"]
    });
  });

  it("reads numeric bounds from _min and _max suffixes", () => {
    expect(parse("frets_min=21&frets_max=24").attributes.frets).toEqual({
      kind: "range",
      min: 21,
      max: 24
    });
  });

  it("ignores attribute keys the catalog does not define", () => {
    expect(parse("made_up=1").attributes).toEqual({});
  });

  it("reads an open-ended price range", () => {
    const selection = parse("price=50000-");
    expect(selection.priceMinMinor).toBe(50_000);
    expect(selection.priceMaxMinor).toBeUndefined();
  });

  it("falls back to relevance for an unknown sort key", () => {
    expect(parse("sort=cheapest").sort).toBe("relevance");
  });
});

describe("toSearchParams", () => {
  it("round-trips a selection through the query string", () => {
    const original = parse(
      "search=strat&sort=price_asc&brand=b1,b2&in_stock=1&pickups=hss&frets_min=22"
    );
    const round = parseFilterSelection(toSearchParams(original), known);
    expect(round).toEqual(original);
  });

  it("omits defaults so a clean URL stays clean", () => {
    expect(toSearchParams(EMPTY_SELECTION).toString()).toBe("");
  });
});

describe("toggles", () => {
  it("adds then removes an attribute value", () => {
    const added = toggleAttributeValue(EMPTY_SELECTION, "pickups", "hss");
    expect(added.attributes.pickups).toEqual({ kind: "values", values: ["hss"] });
    expect(toggleAttributeValue(added, "pickups", "hss").attributes).toEqual({});
  });

  it("adds then removes a brand", () => {
    const added = toggleBrand(EMPTY_SELECTION, "b1");
    expect(added.brandIds).toEqual(["b1"]);
    expect(toggleBrand(added, "b1").brandIds).toEqual([]);
  });
});
