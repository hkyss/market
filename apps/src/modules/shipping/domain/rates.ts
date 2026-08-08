import { money, type Money } from "@/modules/shared";

export type ShippingRateKind = "flat" | "by_weight" | "free_over" | "pickup";

export interface ShippingQuoteInput {
  readonly goodsTotal: Money;
  readonly weightGrams: number;
  readonly countryCode: string;
}

export interface ShippingOption {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description?: string;
  readonly kind: ShippingRateKind;
  readonly rate: Readonly<Record<string, number>>;
  readonly minDays?: number;
  readonly maxDays?: number;
}

export interface ShippingQuote extends ShippingOption {
  readonly price: Money;
  readonly isFree: boolean;
}

/**
 * A quote is derived from operator-configured rules, never hard-coded. Adding a
 * carrier API later means another implementation of this shape, not a change
 * to checkout.
 */
export function quote(option: ShippingOption, input: ShippingQuoteInput): ShippingQuote {
  const currency = input.goodsTotal.currency;
  const price = ((): Money => {
    switch (option.kind) {
      case "pickup":
        return money(0, currency);
      case "flat":
        return money(option.rate.amountMinor ?? 0, currency);
      case "free_over":
        return input.goodsTotal.amountMinor >= (option.rate.thresholdMinor ?? 0)
          ? money(0, currency)
          : money(option.rate.belowMinor ?? 0, currency);
      case "by_weight": {
        const base = option.rate.baseMinor ?? 0;
        const perKilo = option.rate.perKilogramMinor ?? 0;
        const kilos = Math.ceil(input.weightGrams / 1000);
        return money(base + perKilo * kilos, currency);
      }
    }
  })();

  return { ...option, price, isFree: price.amountMinor === 0 };
}

export interface ShippingProvider {
  quotesFor(input: ShippingQuoteInput): Promise<ShippingQuote[]>;
}
