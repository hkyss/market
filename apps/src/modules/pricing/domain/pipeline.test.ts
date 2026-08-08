import { describe, expect, it } from "vitest";
import { money } from "@/modules/shared/domain/money";
import { priceBasket } from "./pipeline";
import type { BasketLine, PricingInput } from "./types";

const guitar: BasketLine = {
  variantId: "v-1",
  productId: "p-1",
  sku: "STRAT-SB",
  name: "Stratocaster, Sunburst",
  quantity: 1,
  unitPrice: money(100_000),
  categoryIds: ["c-guitars"],
  brandId: "b-fender"
};

function input(overrides: Partial<PricingInput> = {}): PricingInput {
  return {
    currency: "USD",
    lines: [guitar],
    promotions: [],
    pointsToRedeem: 0,
    ...overrides
  };
}

describe("priceBasket", () => {
  it("charges the plain subtotal when nothing applies", () => {
    const result = priceBasket(input());

    expect(result.subtotal).toEqual(money(100_000));
    expect(result.total).toEqual(money(100_000));
    expect(result.adjustments).toHaveLength(0);
  });

  it("walks the agreed pipeline: best promotion, tier, code, then points", () => {
    const result = priceBasket(
      input({
        promotions: [
          {
            id: "promo-bf",
            name: "Black Friday",
            discountKind: "percentage",
            discountValue: 20,
            condition: { categoryIds: ["c-guitars"] }
          }
        ],
        tier: {
          code: "gold",
          name: "Gold",
          discountPercent: 10,
          earnRateBasisPoints: 100
        },
        promoCode: {
          id: "code-1",
          code: "WELCOME50",
          discountKind: "fixed_amount",
          discountValue: 5_000
        },
        points: { minorPerPoint: 1, maxRedemptionPercent: 50, balance: 1_000 },
        pointsToRedeem: 300
      })
    );

    expect(result.adjustments.map((entry) => entry.amount.amountMinor)).toEqual([
      -20_000, -8_000, -5_000, -300
    ]);
    expect(result.total).toEqual(money(66_700));
    expect(result.pointsRedeemed).toBe(300);
  });

  it("takes the single best promotion instead of stacking them", () => {
    const result = priceBasket(
      input({
        promotions: [
          {
            id: "a",
            name: "Ten off",
            discountKind: "percentage",
            discountValue: 10,
            condition: {}
          },
          {
            id: "b",
            name: "Thirty off",
            discountKind: "percentage",
            discountValue: 30,
            condition: { brandIds: ["b-fender"] }
          }
        ]
      })
    );

    expect(result.adjustments).toHaveLength(1);
    expect(result.adjustments[0]?.label).toBe("Thirty off");
    expect(result.total).toEqual(money(70_000));
  });

  it("skips a promotion whose condition does not match the line", () => {
    const result = priceBasket(
      input({
        promotions: [
          {
            id: "drums",
            name: "Drums only",
            discountKind: "percentage",
            discountValue: 50,
            condition: { categoryIds: ["c-drums"] }
          }
        ]
      })
    );

    expect(result.total).toEqual(money(100_000));
  });

  it("caps points at the configured share of the remaining goods total", () => {
    const result = priceBasket(
      input({
        points: { minorPerPoint: 1, maxRedemptionPercent: 10, balance: 100_000 },
        pointsToRedeem: 90_000
      })
    );

    expect(result.pointsRedeemed).toBe(10_000);
    expect(result.total).toEqual(money(90_000));
  });

  it("caps points at the balance the customer actually holds", () => {
    const result = priceBasket(
      input({
        points: { minorPerPoint: 1, maxRedemptionPercent: 100, balance: 250 },
        pointsToRedeem: 5_000
      })
    );

    expect(result.pointsRedeemed).toBe(250);
  });

  it("never lets points or codes pay for shipping", () => {
    const result = priceBasket(
      input({
        shipping: money(2_500),
        points: { minorPerPoint: 1, maxRedemptionPercent: 100, balance: 1_000_000 },
        pointsToRedeem: 1_000_000
      })
    );

    expect(result.pointsRedeemed).toBe(100_000);
    expect(result.shippingTotal).toEqual(money(2_500));
    expect(result.total).toEqual(money(2_500));
  });

  it("spreads a basket-level discount across lines without losing a cent", () => {
    const result = priceBasket(
      input({
        lines: [
          { ...guitar, variantId: "v-1", unitPrice: money(3_333), quantity: 1 },
          { ...guitar, variantId: "v-2", unitPrice: money(3_333), quantity: 1 },
          { ...guitar, variantId: "v-3", unitPrice: money(3_334), quantity: 1 }
        ],
        promoCode: {
          id: "code-1",
          code: "TEN",
          discountKind: "percentage",
          discountValue: 10
        }
      })
    );

    const spread = result.lines.reduce((acc, line) => acc + line.discount.amountMinor, 0);
    expect(spread).toBe(1_000);
    expect(result.total).toEqual(money(9_000));
  });

  it("clamps a fixed discount larger than the basket to zero, never negative", () => {
    const result = priceBasket(
      input({
        promoCode: {
          id: "code-1",
          code: "HUGE",
          discountKind: "fixed_amount",
          discountValue: 500_000
        }
      })
    );

    expect(result.total).toEqual(money(0));
  });

  it("earns points on the payable goods total at the tier rate", () => {
    const result = priceBasket(
      input({
        tier: { code: "gold", name: "Gold", discountPercent: 0, earnRateBasisPoints: 200 },
        shipping: money(2_500)
      })
    );

    expect(result.pointsEarned).toBe(2_000);
  });
});
