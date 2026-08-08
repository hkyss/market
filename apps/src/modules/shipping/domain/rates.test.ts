import { describe, expect, it } from "vitest";
import { money } from "@/modules/shared";
import { quote, type ShippingOption } from "./rates";

const base: ShippingOption = {
  id: "m-1",
  code: "standard",
  name: "Standard",
  kind: "flat",
  rate: { amountMinor: 990 }
};

const input = { goodsTotal: money(20_000), weightGrams: 3_600, countryCode: "US" };

describe("shipping quote", () => {
  it("charges a flat rate regardless of basket", () => {
    expect(quote(base, input).price).toEqual(money(990));
  });

  it("charges nothing for collection", () => {
    const collected = quote({ ...base, kind: "pickup", rate: {} }, input);
    expect(collected.price).toEqual(money(0));
    expect(collected.isFree).toBe(true);
  });

  it("waives the fee once the basket clears the threshold", () => {
    const option: ShippingOption = {
      ...base,
      kind: "free_over",
      rate: { thresholdMinor: 50_000, belowMinor: 990 }
    };

    expect(quote(option, input).price).toEqual(money(990));
    expect(quote(option, { ...input, goodsTotal: money(50_000) }).price).toEqual(money(0));
  });

  it("rounds weight up to the next whole kilogram", () => {
    const option: ShippingOption = {
      ...base,
      kind: "by_weight",
      rate: { baseMinor: 500, perKilogramMinor: 200 }
    };

    expect(quote(option, { ...input, weightGrams: 3_001 }).price).toEqual(money(1_300));
    expect(quote(option, { ...input, weightGrams: 4_000 }).price).toEqual(money(1_300));
  });
});
