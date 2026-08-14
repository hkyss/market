import { describe, expect, it } from "vitest";
import { record, RECENTLY_VIEWED_LIMIT } from "./recently-viewed";

describe("recently viewed", () => {
  it("puts the newest first", () => {
    expect(record(["a", "b"], "c")).toEqual(["c", "a", "b"]);
  });

  it("moves a revisited product to the front rather than duplicating it", () => {
    expect(record(["a", "b", "c"], "c")).toEqual(["c", "a", "b"]);
  });

  it("drops the oldest past the cap", () => {
    const full = Array.from({ length: RECENTLY_VIEWED_LIMIT }, (_, index) => `p${index}`);
    const result = record(full, "new");

    expect(result).toHaveLength(RECENTLY_VIEWED_LIMIT);
    expect(result[0]).toBe("new");
    expect(result).not.toContain(`p${RECENTLY_VIEWED_LIMIT - 1}`);
  });
});
