import { sql } from "drizzle-orm";
import { AppError, db, money, toDate, type Money } from "@/modules/shared";

export interface CustomerOrderRow {
  readonly id: string;
  readonly number: string;
  readonly status: string;
  readonly total: Money;
  readonly placedAt: Date;
}

export interface CustomerLedgerRow {
  readonly id: string;
  readonly kind: string;
  readonly points: number;
  readonly reason: string;
  readonly createdBy?: string;
  readonly createdAt: Date;
}

export interface AdminCustomerDetail {
  readonly id: string;
  readonly email: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly phone?: string;
  readonly hasAccount: boolean;
  readonly tier: string;
  readonly notes?: string;
  readonly createdAt: Date;
  readonly lifetimeSpend: Money;
  readonly rollingSpend: Money;
  readonly pointsBalance: number;
  readonly orders: readonly CustomerOrderRow[];
  readonly ledger: readonly CustomerLedgerRow[];
  readonly addresses: readonly Record<string, string>[];
}

export async function adminCustomerDetail(
  customerId: string
): Promise<AdminCustomerDetail | undefined> {
  const rows = await db().execute<{
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    phone: string | null;
    has_account: boolean;
    loyalty_tier: string;
    notes: string | null;
    created_at: Date;
    lifetime: string;
    rolling: string;
    points: string;
  }>(sql`
    SELECT c.id, c.email, c.first_name, c.last_name, c.phone,
           (c.user_id IS NOT NULL) AS has_account, c.loyalty_tier, c.notes, c.created_at,
           COALESCE((SELECT SUM(total_minor) FROM "order" o
             WHERE o.customer_id = c.id
               AND o.status NOT IN ('cancelled', 'refunded')), 0)::text AS lifetime,
           COALESCE((SELECT SUM(total_minor) FROM "order" o
             WHERE o.customer_id = c.id
               AND o.status NOT IN ('cancelled', 'refunded')
               AND o.placed_at > now() - interval '12 months'), 0)::text AS rolling,
           COALESCE((SELECT SUM(points) FROM loyalty_transaction lt
             WHERE lt.customer_id = c.id), 0)::text AS points
    FROM customer c
    WHERE c.id = ${customerId}::uuid
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) return undefined;

  const [orders, ledger, addresses] = await Promise.all([
    db().execute<{
      id: string;
      number: string;
      status: string;
      total_minor: number;
      placed_at: Date;
    }>(sql`
      SELECT id, number, status, total_minor, placed_at FROM "order"
      WHERE customer_id = ${customerId}::uuid ORDER BY placed_at DESC LIMIT 50
    `),
    db().execute<{
      id: string;
      kind: string;
      points: number;
      reason: string;
      created_by: string | null;
      created_at: Date;
    }>(sql`
      SELECT id, kind, points, reason, created_by, created_at FROM loyalty_transaction
      WHERE customer_id = ${customerId}::uuid ORDER BY created_at DESC LIMIT 50
    `),
    db().execute<Record<string, string>>(sql`
      SELECT recipient_name, country_code, city, postal_code, line1, line2, kind
      FROM address WHERE customer_id = ${customerId}::uuid ORDER BY is_default DESC
    `)
  ]);

  return {
    id: row.id,
    email: row.email,
    hasAccount: row.has_account,
    tier: row.loyalty_tier,
    createdAt: toDate(row.created_at),
    lifetimeSpend: money(Number(row.lifetime), "USD"),
    rollingSpend: money(Number(row.rolling), "USD"),
    pointsBalance: Number(row.points),
    ...(row.first_name ? { firstName: row.first_name } : {}),
    ...(row.last_name ? { lastName: row.last_name } : {}),
    ...(row.phone ? { phone: row.phone } : {}),
    ...(row.notes ? { notes: row.notes } : {}),
    orders: orders.map((order) => ({
      id: order.id,
      number: order.number,
      status: order.status,
      total: money(Number(order.total_minor), "USD"),
      placedAt: toDate(order.placed_at)
    })),
    ledger: ledger.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      points: Number(entry.points),
      reason: entry.reason,
      createdAt: toDate(entry.created_at),
      ...(entry.created_by ? { createdBy: entry.created_by } : {})
    })),
    addresses
  };
}

/**
 * Goodwill and corrections are ledger rows like any other, so the balance stays
 * a fold and the reason is always recorded against a named operator.
 */
export async function adjustPoints(
  customerId: string,
  points: number,
  reason: string,
  operator: string
): Promise<void> {
  if (points === 0) throw AppError.validation("An adjustment of zero changes nothing");

  await db().transaction(async (tx) => {
    if (points < 0) {
      const balance = await tx.execute<{ total: string }>(sql`
        SELECT COALESCE(SUM(points), 0)::text AS total FROM loyalty_transaction
        WHERE customer_id = ${customerId}::uuid
      `);
      if (Number(balance[0]?.total ?? 0) + points < 0) {
        throw AppError.conflict("That would take the balance below zero");
      }
    }
    await tx.execute(sql`
      INSERT INTO loyalty_transaction (customer_id, kind, points, reason, created_by)
      VALUES (${customerId}::uuid, 'adjusted', ${points}, ${reason}, ${operator})
    `);
    await tx.execute(sql`
      UPDATE customer SET loyalty_points_balance = (
        SELECT COALESCE(SUM(points), 0) FROM loyalty_transaction
        WHERE customer_id = ${customerId}::uuid
      ), updated_at = now()
      WHERE id = ${customerId}::uuid
    `);
  });
}

export async function saveCustomerNote(customerId: string, note: string): Promise<void> {
  await db().execute(sql`
    UPDATE customer SET notes = ${note.length > 0 ? note : null}, updated_at = now()
    WHERE id = ${customerId}::uuid
  `);
}
