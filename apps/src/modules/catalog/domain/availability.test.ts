import { describe, expect, it } from "vitest";
import { availabilityOf, isPurchasable } from "./availability";

describe("availability", () => {
  it("reports nothing but the state while stock is comfortable", () => {
    expect(availabilityOf(40, 5)).toEqual({ state: "in_stock" });
  });

  it("discloses the count only once it reaches the threshold", () => {
    expect(availabilityOf(5, 5)).toEqual({ state: "low_stock", remaining: 5 });
    expect(availabilityOf(6, 5)).toEqual({ state: "in_stock" });
  });

  it("is out of stock at zero", () => {
    expect(availabilityOf(0, 5)).toEqual({ state: "out_of_stock" });
  });

  it("treats a negative count as empty rather than as a low stock offer", () => {
    expect(availabilityOf(-3, 5)).toEqual({ state: "out_of_stock" });
  });

  it("never offers a fractional unit", () => {
    expect(availabilityOf(2.7, 5)).toEqual({ state: "low_stock", remaining: 2 });
  });

  it("only refuses purchase when there is none left", () => {
    expect(isPurchasable(availabilityOf(1, 5))).toBe(true);
    expect(isPurchasable(availabilityOf(0, 5))).toBe(false);
  });
});
