export type CurrencyCode = "USD";

export const CURRENCY_MINOR_UNITS: Record<CurrencyCode, number> = { USD: 2 };

/** An exact amount of money held in minor units; never a float. */
export interface Money {
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
}

export class CurrencyMismatchError extends Error {
  constructor(left: CurrencyCode, right: CurrencyCode) {
    super(`Cannot combine ${left} and ${right}`);
    this.name = "CurrencyMismatchError";
  }
}

export function money(amountMinor: number, currency: CurrencyCode = "USD"): Money {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new TypeError(`Money must be a safe integer of minor units, got ${amountMinor}`);
  }
  return { amountMinor, currency };
}

export function zero(currency: CurrencyCode = "USD"): Money {
  return money(0, currency);
}

function assertSameCurrency(left: Money, right: Money): void {
  if (left.currency !== right.currency) {
    throw new CurrencyMismatchError(left.currency, right.currency);
  }
}

export function add(left: Money, right: Money): Money {
  assertSameCurrency(left, right);
  return money(left.amountMinor + right.amountMinor, left.currency);
}

export function subtract(left: Money, right: Money): Money {
  assertSameCurrency(left, right);
  return money(left.amountMinor - right.amountMinor, left.currency);
}

export function sum(amounts: readonly Money[], currency: CurrencyCode = "USD"): Money {
  return amounts.reduce<Money>(add, zero(currency));
}

export function multiply(value: Money, factor: number): Money {
  return money(Math.round(value.amountMinor * factor), value.currency);
}

/** Percentage off, rounded half-up on the minor unit. */
export function percentageOf(value: Money, percent: number): Money {
  return money(Math.round((value.amountMinor * percent) / 100), value.currency);
}

export function negate(value: Money): Money {
  return money(-value.amountMinor, value.currency);
}

export function isZero(value: Money): boolean {
  return value.amountMinor === 0;
}

export function isNegative(value: Money): boolean {
  return value.amountMinor < 0;
}

export function compare(left: Money, right: Money): number {
  assertSameCurrency(left, right);
  return left.amountMinor - right.amountMinor;
}

export function min(left: Money, right: Money): Money {
  return compare(left, right) <= 0 ? left : right;
}

export function max(left: Money, right: Money): Money {
  return compare(left, right) >= 0 ? left : right;
}

/** Clamps at zero so a discount can never turn a line into a payout. */
export function subtractToZero(value: Money, amount: Money): Money {
  const result = subtract(value, amount);
  return isNegative(result) ? zero(value.currency) : result;
}

/**
 * Splits an amount across weights without losing or inventing minor units;
 * remainders go to the largest weights first.
 */
export function allocate(value: Money, weights: readonly number[]): Money[] {
  const total = weights.reduce((acc, weight) => acc + weight, 0);
  if (total <= 0) {
    return weights.map(() => zero(value.currency));
  }

  const shares = weights.map((weight) => Math.floor((value.amountMinor * weight) / total));
  let remainder = value.amountMinor - shares.reduce((acc, share) => acc + share, 0);

  const order = weights
    .map((weight, index) => ({ weight, index }))
    .sort((left, right) => right.weight - left.weight);

  for (const { index } of order) {
    if (remainder === 0) break;
    const step = remainder > 0 ? 1 : -1;
    shares[index] = (shares[index] ?? 0) + step;
    remainder -= step;
  }

  return shares.map((share) => money(share, value.currency));
}

export function formatMoney(value: Money, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: value.currency,
    minimumFractionDigits: CURRENCY_MINOR_UNITS[value.currency]
  }).format(value.amountMinor / 10 ** CURRENCY_MINOR_UNITS[value.currency]);
}
