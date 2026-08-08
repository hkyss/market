import {
  add,
  allocate,
  money,
  multiply,
  negate,
  percentageOf,
  subtractToZero,
  sum,
  zero,
  type Money
} from "@/modules/shared/domain/money";
import type {
  Adjustment,
  BasketLine,
  DiscountKind,
  PricedBasket,
  PricedLine,
  PricingInput,
  PromotionRule
} from "./types";

/**
 * Order is fixed and total: best promotion, then tier, then promo code, then
 * points, then shipping. Every step appends an adjustment, so a total can
 * always be replayed from the rows stored on the order.
 */
export function priceBasket(input: PricingInput): PricedBasket {
  const { currency } = input;
  const lineTotals = input.lines.map((line) => multiply(line.unitPrice, line.quantity));
  const subtotal = sum(lineTotals, currency);

  const adjustments: Adjustment[] = [];
  const lineDiscounts = input.lines.map(() => zero(currency));

  applyBestPromotionPerLine(input, lineTotals, lineDiscounts, adjustments);

  let remaining = subtractToZero(subtotal, sum(lineDiscounts, currency));

  remaining = applyTier(input, remaining, lineTotals, lineDiscounts, adjustments);
  remaining = applyPromoCode(input, remaining, lineTotals, lineDiscounts, adjustments);

  const pointsRedeemed = redeemablePoints(input, remaining);
  if (pointsRedeemed > 0) {
    const pointsValue = money(pointsRedeemed * (input.points?.minorPerPoint ?? 0), currency);
    spread(pointsValue, lineTotals, lineDiscounts);
    adjustments.push({
      kind: "loyalty_points",
      label: `${pointsRedeemed} points`,
      amount: negate(pointsValue)
    });
    remaining = subtractToZero(remaining, pointsValue);
  }

  const shippingTotal = input.shipping ?? zero(currency);
  if (shippingTotal.amountMinor > 0) {
    adjustments.push({ kind: "shipping", label: "Shipping", amount: shippingTotal });
  }

  const lines: PricedLine[] = input.lines.map((line, index) => {
    const lineTotal = lineTotals[index] ?? zero(currency);
    const discount = lineDiscounts[index] ?? zero(currency);
    return { ...line, lineTotal, discount, payable: subtractToZero(lineTotal, discount) };
  });

  const discountTotal = sum(lineDiscounts, currency);

  return {
    currency,
    lines,
    adjustments,
    subtotal,
    discountTotal,
    shippingTotal,
    total: add(remaining, shippingTotal),
    pointsRedeemed,
    /** Earned on what the customer actually pays for goods, never on shipping. */
    pointsEarned: earnedPoints(input, remaining)
  };
}

function applyBestPromotionPerLine(
  input: PricingInput,
  lineTotals: readonly Money[],
  lineDiscounts: Money[],
  adjustments: Adjustment[]
): void {
  const winners = new Map<string, { rule: PromotionRule; amount: Money }>();

  input.lines.forEach((line, index) => {
    const lineTotal = lineTotals[index];
    if (!lineTotal) return;

    let best: { rule: PromotionRule; amount: Money } | undefined;
    for (const rule of input.promotions) {
      if (!matchesLine(rule, line)) continue;
      if (
        rule.minimumOrderMinor &&
        sum(lineTotals, input.currency).amountMinor < rule.minimumOrderMinor
      ) {
        continue;
      }
      const amount = discountAmount(lineTotal, rule.discountKind, rule.discountValue);
      if (!best || amount.amountMinor > best.amount.amountMinor) {
        best = { rule, amount };
      }
    }
    if (!best) return;

    lineDiscounts[index] = add(lineDiscounts[index] ?? zero(input.currency), best.amount);

    const running = winners.get(best.rule.id);
    winners.set(best.rule.id, {
      rule: best.rule,
      amount: running ? add(running.amount, best.amount) : best.amount
    });
  });

  for (const { rule, amount } of winners.values()) {
    adjustments.push({
      kind: "promotion",
      label: rule.name,
      amount: negate(amount),
      sourceId: rule.id
    });
  }
}

function applyTier(
  input: PricingInput,
  remaining: Money,
  lineTotals: readonly Money[],
  lineDiscounts: Money[],
  adjustments: Adjustment[]
): Money {
  const tier = input.tier;
  if (!tier || tier.discountPercent <= 0 || remaining.amountMinor <= 0) return remaining;

  const amount = percentageOf(remaining, tier.discountPercent);
  if (amount.amountMinor <= 0) return remaining;

  spread(amount, lineTotals, lineDiscounts);
  adjustments.push({
    kind: "loyalty_tier",
    label: `${tier.name} tier`,
    amount: negate(amount),
    sourceId: tier.code
  });
  return subtractToZero(remaining, amount);
}

function applyPromoCode(
  input: PricingInput,
  remaining: Money,
  lineTotals: readonly Money[],
  lineDiscounts: Money[],
  adjustments: Adjustment[]
): Money {
  const promoCode = input.promoCode;
  if (!promoCode || remaining.amountMinor <= 0) return remaining;
  if (promoCode.minimumOrderMinor && remaining.amountMinor < promoCode.minimumOrderMinor) {
    return remaining;
  }

  const raw = discountAmount(remaining, promoCode.discountKind, promoCode.discountValue);
  const amount = raw.amountMinor > remaining.amountMinor ? remaining : raw;
  if (amount.amountMinor <= 0) return remaining;

  spread(amount, lineTotals, lineDiscounts);
  adjustments.push({
    kind: "promo_code",
    label: promoCode.code,
    amount: negate(amount),
    sourceId: promoCode.id
  });
  return subtractToZero(remaining, amount);
}

function redeemablePoints(input: PricingInput, remaining: Money): number {
  const policy = input.points;
  if (!policy || input.pointsToRedeem <= 0 || policy.minorPerPoint <= 0) return 0;

  const capByBalance = Math.min(input.pointsToRedeem, policy.balance);
  const capByShare = Math.floor(
    percentageOf(remaining, policy.maxRedemptionPercent).amountMinor / policy.minorPerPoint
  );
  return Math.max(0, Math.min(capByBalance, capByShare));
}

function earnedPoints(input: PricingInput, payableGoods: Money): number {
  const rate = input.tier?.earnRateBasisPoints ?? 100;
  return Math.floor((payableGoods.amountMinor * rate) / 10_000);
}

function matchesLine(rule: PromotionRule, line: BasketLine): boolean {
  const { categoryIds, brandIds, productIds } = rule.condition;
  if (productIds?.length && !productIds.includes(line.productId)) return false;
  if (brandIds?.length && (!line.brandId || !brandIds.includes(line.brandId))) return false;
  if (categoryIds?.length && !categoryIds.some((id) => line.categoryIds.includes(id))) return false;
  return true;
}

function discountAmount(base: Money, kind: DiscountKind, value: number): Money {
  const raw = kind === "percentage" ? percentageOf(base, value) : money(value, base.currency);
  return raw.amountMinor > base.amountMinor ? base : raw;
}

/** Pushes a basket-level discount down onto lines so per-item totals stay honest. */
function spread(amount: Money, lineTotals: readonly Money[], lineDiscounts: Money[]): void {
  const weights = lineTotals.map((total, index) =>
    Math.max(0, total.amountMinor - (lineDiscounts[index]?.amountMinor ?? 0))
  );
  const shares = allocate(amount, weights);
  shares.forEach((share, index) => {
    lineDiscounts[index] = add(lineDiscounts[index] ?? zero(amount.currency), share);
  });
}
