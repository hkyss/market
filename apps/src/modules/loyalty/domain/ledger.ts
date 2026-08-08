export interface LedgerEntry {
  readonly points: number;
  readonly kind: "earned" | "redeemed" | "expired" | "adjusted" | "reverted";
  readonly expiresAt?: Date;
}

export interface TierDefinition {
  readonly code: string;
  readonly name: string;
  readonly thresholdMinor: number;
  readonly discountPercent: number;
  readonly earnRateBasisPoints: number;
}

/** The balance is a fold over the ledger; expired credits stop counting. */
export function balanceOf(entries: readonly LedgerEntry[], now: Date): number {
  return entries.reduce((total, entry) => {
    const expired = entry.points > 0 && entry.expiresAt && entry.expiresAt <= now;
    return expired ? total : total + entry.points;
  }, 0);
}

/** Highest tier whose threshold the rolling spend has reached. */
export function tierFor(
  tiers: readonly TierDefinition[],
  rollingSpendMinor: number
): TierDefinition | undefined {
  return [...tiers]
    .sort((left, right) => left.thresholdMinor - right.thresholdMinor)
    .reduce<TierDefinition | undefined>(
      (best, tier) => (rollingSpendMinor >= tier.thresholdMinor ? tier : best),
      undefined
    );
}
