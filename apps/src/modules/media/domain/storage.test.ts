import { describe, expect, it } from "vitest";
import { IMAGE_WIDTHS, srcSetFor, variantKey } from "./storage";
import { memoryStorage } from "../infrastructure/memory-storage";

describe("image variants", () => {
  it("addresses a size by convention rather than by another row", () => {
    expect(variantKey("images/ab/abcd", 640)).toBe("images/ab/abcd-640.webp");
  });

  it("offers every width as a candidate, smallest first", () => {
    const srcset = srcSetFor("images/ab/abcd", (key) => `https://cdn.example/${key}`);
    expect(srcset.split(", ")).toEqual(
      IMAGE_WIDTHS.map((width) => `https://cdn.example/images/ab/abcd-${width}.webp ${width}w`)
    );
  });
});

describe("memory storage", () => {
  it("stores, reports and removes", async () => {
    const storage = memoryStorage();
    expect(await storage.has("a")).toBe(false);

    await storage.put("a", new Uint8Array([1, 2, 3]), "image/webp");
    expect(await storage.has("a")).toBe(true);
    expect(storage.keys()).toEqual(["a"]);

    await storage.remove("a");
    expect(await storage.has("a")).toBe(false);
  });
});
