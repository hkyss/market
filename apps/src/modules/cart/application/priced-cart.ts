import { systemClock, zero, type Clock, type Money } from "@/modules/shared";
import { priceBasket, type PricedBasket, type PricingInput } from "@/modules/pricing";
import { activePromotions, findUsablePromoCode } from "@/modules/promotion";
import { pointsBalance, tierRuleFor } from "@/modules/loyalty";
import { storeSettings } from "@/modules/settings";
import { cartLines, type CartLine, type CartRecord } from "../infrastructure/cart-repository";

export interface PricedCart {
  readonly cart: CartRecord;
  readonly lines: readonly CartLine[];
  readonly basket: PricedBasket;
  readonly pointsAvailable: number;
  readonly promoCodeRejected: boolean;
  readonly weightGrams: number;
}

export interface PriceCartOptions {
  readonly locale: string;
  readonly shipping?: Money;
  readonly clock?: Clock;
}

/**
 * The single place a cart total is computed. Nothing else may add up a basket,
 * so the cart page, the checkout and the created order cannot disagree.
 */
export async function priceCart(cart: CartRecord, options: PriceCartOptions): Promise<PricedCart> {
  const clock = options.clock ?? systemClock;
  const now = clock.now();
  const lines = await cartLines(cart.id, options.locale);

  const [promotions, settings, tier, balance, promoCode] = await Promise.all([
    activePromotions(options.locale, now),
    storeSettings(),
    cart.customerId ? tierRuleFor(cart.customerId) : undefined,
    cart.customerId ? pointsBalance(cart.customerId, now) : 0,
    cart.promoCode ? findUsablePromoCode(cart.promoCode, now) : undefined
  ]);

  const input: PricingInput = {
    currency: cart.currency,
    lines,
    promotions,
    pointsToRedeem: cart.pointsToRedeem,
    shipping: options.shipping ?? zero(cart.currency),
    ...(tier ? { tier } : {}),
    ...(promoCode ? { promoCode } : {}),
    ...(cart.customerId
      ? {
          points: {
            minorPerPoint: settings.loyalty.minorPerPoint,
            maxRedemptionPercent: settings.loyalty.maxRedemptionPercent,
            balance
          }
        }
      : {})
  };

  return {
    cart,
    lines,
    basket: priceBasket(input),
    pointsAvailable: balance,
    promoCodeRejected: Boolean(cart.promoCode) && !promoCode,
    weightGrams: lines.reduce((total, line) => total + line.weightGrams * line.quantity, 0)
  };
}
