import { sql } from "drizzle-orm";
import { db, toDate } from "@/modules/shared";
import type { TierRule } from "@/modules/pricing";
import { balanceOf, tierFor, type LedgerEntry, type TierDefinition } from "./domain/ledger";

export { balanceOf, tierFor };
export type { LedgerEntry, TierDefinition };

/** Spend window that decides a customer's tier. */
const ROLLING_MONTHS = 12;

export async function listTiers(): Promise<TierDefinition[]> {
  const rows = await db().execute<{
    code: string;
    name: string;
    threshold_minor: number;
    discount_percent: number;
    earn_rate_basis_points: number;
  }>(sql`
    SELECT code, name, threshold_minor, discount_percent, earn_rate_basis_points
    FROM loyalty_tier ORDER BY sort_order
  `);
  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    thresholdMinor: Number(row.threshold_minor),
    discountPercent: Number(row.discount_percent),
    earnRateBasisPoints: Number(row.earn_rate_basis_points)
  }));
}

export async function pointsBalance(customerId: string, now: Date): Promise<number> {
  const rows = await db().execute<{ points: number; expires_at: Date | null }>(sql`
    SELECT points, expires_at FROM loyalty_transaction WHERE customer_id = ${customerId}::uuid
  `);
  const entries: LedgerEntry[] = rows.map((row) => ({
    points: Number(row.points),
    kind: "adjusted",
    ...(row.expires_at ? { expiresAt: toDate(row.expires_at) } : {})
  }));
  return balanceOf(entries, now);
}

export async function rollingSpend(customerId: string): Promise<number> {
  const rows = await db().execute<{ total: string }>(sql`
    SELECT COALESCE(SUM(total_minor), 0)::text AS total
    FROM "order"
    WHERE customer_id = ${customerId}::uuid
      AND status NOT IN ('cancelled', 'refunded')
      AND placed_at > now() - interval '${sql.raw(String(ROLLING_MONTHS))} months'
  `);
  return Number(rows[0]?.total ?? 0);
}

export async function tierRuleFor(customerId: string): Promise<TierRule | undefined> {
  const [tiers, spend] = await Promise.all([listTiers(), rollingSpend(customerId)]);
  const tier = tierFor(tiers, spend);
  if (!tier) return undefined;
  return {
    code: tier.code,
    name: tier.name,
    discountPercent: tier.discountPercent,
    earnRateBasisPoints: tier.earnRateBasisPoints
  };
}

export interface LedgerRow {
  readonly id: string;
  readonly points: number;
  readonly kind: string;
  readonly reason: string;
  readonly createdAt: Date;
}

export async function ledgerFor(customerId: string): Promise<LedgerRow[]> {
  const rows = await db().execute<{
    id: string;
    points: number;
    kind: string;
    reason: string;
    created_at: Date;
  }>(sql`
    SELECT id, points, kind, reason, created_at
    FROM loyalty_transaction
    WHERE customer_id = ${customerId}::uuid
    ORDER BY created_at DESC
    LIMIT 100
  `);
  return rows.map((row) => ({
    id: row.id,
    points: Number(row.points),
    kind: row.kind,
    reason: row.reason,
    createdAt: toDate(row.created_at)
  }));
}
