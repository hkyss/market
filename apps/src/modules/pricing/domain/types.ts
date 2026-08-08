import type { CurrencyCode, Money } from "@/modules/shared/domain/money";

export type AdjustmentKind =
  "promotion" | "loyalty_tier" | "promo_code" | "loyalty_points" | "shipping";

export type DiscountKind = "percentage" | "fixed_amount";

export interface BasketLine {
  readonly variantId: string;
  readonly productId: string;
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPrice: Money;
  readonly imageUrl?: string;
  /** Everything a promotion condition can match on. */
  readonly categoryIds: readonly string[];
  readonly brandId?: string;
}

export interface PromotionRule {
  readonly id: string;
  readonly name: string;
  readonly discountKind: DiscountKind;
  readonly discountValue: number;
  readonly minimumOrderMinor?: number;
  readonly condition: PromotionCondition;
}

/** Empty condition matches everything; each present key narrows the match. */
export interface PromotionCondition {
  readonly categoryIds?: readonly string[];
  readonly brandIds?: readonly string[];
  readonly productIds?: readonly string[];
}

export interface TierRule {
  readonly code: string;
  readonly name: string;
  readonly discountPercent: number;
  readonly earnRateBasisPoints: number;
}

export interface PromoCodeRule {
  readonly id: string;
  readonly code: string;
  readonly discountKind: DiscountKind;
  readonly discountValue: number;
  readonly minimumOrderMinor?: number;
}

export interface PointsPolicy {
  /** Minor units one point is worth when redeemed. */
  readonly minorPerPoint: number;
  /** Share of the goods total points may cover, 0-100. */
  readonly maxRedemptionPercent: number;
  readonly balance: number;
}

export interface PricingInput {
  readonly currency: CurrencyCode;
  readonly lines: readonly BasketLine[];
  readonly promotions: readonly PromotionRule[];
  readonly tier?: TierRule;
  readonly promoCode?: PromoCodeRule;
  readonly points?: PointsPolicy;
  readonly pointsToRedeem: number;
  readonly shipping?: Money;
}

export interface Adjustment {
  readonly kind: AdjustmentKind;
  readonly label: string;
  /** Negative for discounts, positive for surcharges. */
  readonly amount: Money;
  readonly sourceId?: string;
}

export interface PricedLine extends BasketLine {
  readonly lineTotal: Money;
  readonly discount: Money;
  readonly payable: Money;
}

export interface PricedBasket {
  readonly currency: CurrencyCode;
  readonly lines: readonly PricedLine[];
  readonly adjustments: readonly Adjustment[];
  readonly subtotal: Money;
  readonly discountTotal: Money;
  readonly shippingTotal: Money;
  readonly total: Money;
  readonly pointsRedeemed: number;
  readonly pointsEarned: number;
}
