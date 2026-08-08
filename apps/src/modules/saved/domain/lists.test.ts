import { describe, expect, it } from "vitest";
import { isSavedList, LIST_LIMITS, toggle } from "./lists";

describe("saved list toggle", () => {
  it("adds an id that is absent", () => {
    expect(toggle([], "p1", "favorites").ids).toEqual(["p1"]);
  });

  it("removes an id that is present", () => {
    expect(toggle(["p1", "p2"], "p1", "favorites").ids).toEqual(["p2"]);
  });

  it("refuses to exceed the comparison limit", () => {
    const full = Array.from({ length: LIST_LIMITS.compare }, (_, index) => `p${index}`);
    const result = toggle(full, "extra", "compare");

    expect(result.ids).toEqual(full);
    expect(result.rejected).toBe("limit");
  });

  it("still removes from a full list", () => {
    const full = Array.from({ length: LIST_LIMITS.compare }, (_, index) => `p${index}`);
    expect(toggle(full, "p0", "compare").ids).toHaveLength(LIST_LIMITS.compare - 1);
  });

  it("recognises only the known lists", () => {
    expect(isSavedList("favorites")).toBe(true);
    expect(isSavedList("wishlist")).toBe(false);
  });
});
