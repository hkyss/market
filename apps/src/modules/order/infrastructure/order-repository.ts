import { sql } from "drizzle-orm";
import {
  AppError,
  db,
  money,
  offsetOf,
  outbox,
  page,
  systemClock,
  toDate,
  type Page,
  type PageRequest
} from "@/modules/shared";
import type { IntegrationEvent, Money } from "@/modules/shared";
import {
  canTransition,
  shouldRestock,
  type OrderStatus,
  type PaymentStatus
} from "../domain/status";

export interface OrderSummary {
  readonly id: string;
  readonly number: string;
  readonly status: OrderStatus;
  readonly paymentStatus: PaymentStatus;
  readonly total: Money;
  readonly email: string;
  readonly customerName?: string;
  readonly itemCount: number;
  readonly placedAt: Date;
}

export interface OrderLine {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPrice: Money;
  readonly total: Money;
}

export interface OrderAdjustmentView {
  readonly kind: string;
  readonly label: string;
  readonly amount: Money;
}

export interface OrderDetail extends OrderSummary {
  readonly subtotal: Money;
  readonly discount: Money;
  readonly shipping: Money;
  readonly pointsRedeemed: number;
  readonly pointsEarned: number;
  readonly phone?: string;
  readonly customerId: string;
  readonly customerNote?: string;
  readonly staffNote?: string;
  readonly shippingAddress: Record<string, string>;
  readonly items: readonly OrderLine[];
  readonly adjustments: readonly OrderAdjustmentView[];
  readonly history: readonly { toStatus: OrderStatus; note?: string; changedAt: Date }[];
}

interface SummaryRow extends Record<string, unknown> {
  id: string;
  number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total_minor: number;
  email: string;
  customer_name: string | null;
  item_count: string;
  placed_at: Date;
  total_rows?: string;
}

function toSummary(row: SummaryRow): OrderSummary {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    paymentStatus: row.payment_status,
    total: money(Number(row.total_minor), "USD"),
    email: row.email,
    itemCount: Number(row.item_count),
    placedAt: toDate(row.placed_at),
    ...(row.customer_name ? { customerName: row.customer_name } : {})
  };
}

const SUMMARY_SELECT = sql`
  o.id, o.number, o.status, o.payment_status, o.total_minor, o.email,
  NULLIF(TRIM(CONCAT(c.first_name, ' ', c.last_name)), '') AS customer_name,
  (SELECT COUNT(*)::text FROM order_item oi WHERE oi.order_id = o.id) AS item_count,
  o.placed_at
`;

export async function listOrders(
  request: PageRequest,
  filters: { status?: OrderStatus; query?: string } = {}
): Promise<Page<OrderSummary>> {
  const conditions = [sql`TRUE`];
  if (filters.status) conditions.push(sql`o.status = ${filters.status}::order_status`);
  if (filters.query) {
    conditions.push(
      sql`(o.number ILIKE ${`%${filters.query}%`} OR o.email ILIKE ${`%${filters.query}%`})`
    );
  }
  const where = conditions.reduce((acc, clause, index) =>
    index === 0 ? clause : sql`${acc} AND ${clause}`
  );

  const rows = await db().execute<SummaryRow>(sql`
    SELECT ${SUMMARY_SELECT}, COUNT(*) OVER () AS total_rows
    FROM "order" o
    JOIN customer c ON c.id = o.customer_id
    WHERE ${where}
    ORDER BY o.placed_at DESC
    LIMIT ${request.perPage} OFFSET ${offsetOf(request)}
  `);

  return page(rows.map(toSummary), Number(rows[0]?.total_rows ?? 0), request);
}

export async function ordersForCustomer(customerId: string): Promise<OrderSummary[]> {
  const rows = await db().execute<SummaryRow>(sql`
    SELECT ${SUMMARY_SELECT}
    FROM "order" o
    JOIN customer c ON c.id = o.customer_id
    WHERE o.customer_id = ${customerId}::uuid
    ORDER BY o.placed_at DESC
  `);
  return rows.map(toSummary);
}

export async function findOrderByNumber(number: string): Promise<OrderDetail | undefined> {
  const rows = await db().execute<
    SummaryRow & {
      subtotal_minor: number;
      discount_minor: number;
      shipping_minor: number;
      points_redeemed: number;
      points_earned: number;
      phone: string | null;
      customer_id: string;
      customer_note: string | null;
      staff_note: string | null;
      shipping_address: Record<string, string>;
    }
  >(sql`
    SELECT ${SUMMARY_SELECT}, o.subtotal_minor, o.discount_minor, o.shipping_minor,
           o.points_redeemed, o.points_earned, o.phone, o.customer_id,
           o.customer_note, o.staff_note, o.shipping_address
    FROM "order" o
    JOIN customer c ON c.id = o.customer_id
    WHERE o.number = ${number}
    LIMIT 1
  `);

  const row = rows[0];
  if (!row) return undefined;

  const [items, adjustments, history] = await Promise.all([
    db().execute<{
      id: string;
      sku: string;
      name: string;
      quantity: number;
      unit_price_minor: number;
      total_minor: number;
    }>(sql`
      SELECT id, sku, name, quantity, unit_price_minor, total_minor
      FROM order_item WHERE order_id = ${row.id}::uuid ORDER BY name
    `),
    db().execute<{ kind: string; label: string; amount_minor: number }>(sql`
      SELECT kind, label, amount_minor FROM order_adjustment
      WHERE order_id = ${row.id}::uuid ORDER BY sort_order
    `),
    db().execute<{ to_status: OrderStatus; note: string | null; changed_at: Date }>(sql`
      SELECT to_status, note, changed_at FROM order_status_history
      WHERE order_id = ${row.id}::uuid ORDER BY changed_at
    `)
  ]);

  return {
    ...toSummary(row),
    customerId: row.customer_id,
    subtotal: money(Number(row.subtotal_minor), "USD"),
    discount: money(Number(row.discount_minor), "USD"),
    shipping: money(Number(row.shipping_minor), "USD"),
    pointsRedeemed: Number(row.points_redeemed),
    pointsEarned: Number(row.points_earned),
    shippingAddress: row.shipping_address,
    ...(row.phone ? { phone: row.phone } : {}),
    ...(row.customer_note ? { customerNote: row.customer_note } : {}),
    ...(row.staff_note ? { staffNote: row.staff_note } : {}),
    items: items.map((item) => ({
      id: item.id,
      sku: item.sku,
      name: item.name,
      quantity: Number(item.quantity),
      unitPrice: money(Number(item.unit_price_minor), "USD"),
      total: money(Number(item.total_minor), "USD")
    })),
    adjustments: adjustments.map((entry) => ({
      kind: entry.kind,
      label: entry.label,
      amount: money(Number(entry.amount_minor), "USD")
    })),
    history: history.map((entry) => ({
      toStatus: entry.to_status,
      changedAt: toDate(entry.changed_at),
      ...(entry.note ? { note: entry.note } : {})
    }))
  };
}

/**
 * Status changes go through the machine, and cancelling before dispatch puts
 * the stock back in the same transaction that records the move.
 */
export async function changeOrderStatus(
  orderId: string,
  to: OrderStatus,
  changedBy: string,
  note?: string
): Promise<void> {
  await db().transaction(async (tx) => {
    const rows = await tx.execute<{
      status: OrderStatus;
      payment_status: PaymentStatus;
      points_earned: number;
      customer_id: string;
      number: string;
    }>(sql`
      SELECT status, payment_status, points_earned, customer_id, number FROM "order"
      WHERE id = ${orderId}::uuid FOR UPDATE
    `);
    const current = rows[0];
    if (!current) throw AppError.notFound("Order", orderId);
    if (!canTransition(current.status, to)) {
      throw AppError.conflict(`Cannot move an order from ${current.status} to ${to}`);
    }

    await tx.execute(sql`
      UPDATE "order" SET status = ${to}::order_status, updated_at = now()
      WHERE id = ${orderId}::uuid
    `);
    await tx.execute(sql`
      INSERT INTO order_status_history (order_id, from_status, to_status, note, changed_by)
      VALUES (${orderId}::uuid, ${current.status}::order_status, ${to}::order_status,
              ${note ?? null}, ${changedBy})
    `);

    const events: IntegrationEvent[] = [
      {
        name: "order.state_changed",
        payload: {
          orderId,
          number: current.number,
          customerId: current.customer_id,
          status: to,
          paymentStatus: current.payment_status
        }
      }
    ];

    if (shouldRestock(current.status, to)) {
      const restocked = await tx.execute<{
        id: string;
        product_id: string;
        stock_quantity: number;
      }>(sql`
        UPDATE variant v SET stock_quantity = v.stock_quantity + oi.quantity
        FROM order_item oi
        WHERE oi.order_id = ${orderId}::uuid AND oi.variant_id = v.id
        RETURNING v.id, v.product_id, v.stock_quantity
      `);
      for (const row of restocked) {
        events.push({
          name: "stock.changed",
          payload: {
            variantId: row.id,
            productId: row.product_id,
            available: Number(row.stock_quantity)
          }
        });
      }
    }

    // Points are earned on delivery, not on payment: an undelivered order can
    // still be cancelled, and reversing a credit is worse than delaying it.
    if (to === "delivered" && Number(current.points_earned) > 0) {
      await tx.execute(sql`
        INSERT INTO loyalty_transaction (customer_id, kind, points, order_id, reason)
        VALUES (${current.customer_id}::uuid, 'earned', ${Number(current.points_earned)},
                ${orderId}::uuid, ${`Earned on ${current.number}`})
      `);
    }

    await outbox(tx).append(events, systemClock.now());
  });
}

export async function setPaymentStatus(orderId: string, status: PaymentStatus): Promise<void> {
  await db().transaction(async (tx) => {
    const rows = await tx.execute<{
      status: OrderStatus;
      number: string;
      customer_id: string;
    }>(sql`
      UPDATE "order" SET payment_status = ${status}::payment_status, updated_at = now()
      WHERE id = ${orderId}::uuid
      RETURNING status, number, customer_id
    `);
    const row = rows[0];
    if (!row) throw AppError.notFound("Order", orderId);

    await outbox(tx).append(
      [
        {
          name: "order.state_changed",
          payload: {
            orderId,
            number: row.number,
            customerId: row.customer_id,
            status: row.status,
            paymentStatus: status
          }
        }
      ],
      systemClock.now()
    );
  });
}

export async function saveStaffNote(orderId: string, note: string): Promise<void> {
  await db().execute(sql`
    UPDATE "order" SET staff_note = ${note}, updated_at = now() WHERE id = ${orderId}::uuid
  `);
}

export interface ReorderableLine {
  readonly variantId: string;
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly available: number;
}

/**
 * What an old order could put back in a basket today. A variant that has since
 * been withdrawn reports zero, so the caller can say what it skipped instead of
 * silently dropping it.
 */
export async function reorderableLines(
  orderId: string,
  customerId: string
): Promise<ReorderableLine[]> {
  const rows = await db().execute<{
    variant_id: string | null;
    sku: string;
    name: string;
    quantity: number;
    available: string | null;
  }>(sql`
    SELECT oi.variant_id, oi.sku, oi.name, oi.quantity,
           CASE WHEN v.id IS NULL OR NOT v.is_active OR p.status <> 'active'
                THEN NULL ELSE v.stock_quantity::text END AS available
    FROM order_item oi
    JOIN "order" o ON o.id = oi.order_id
    LEFT JOIN variant v ON v.id = oi.variant_id
    LEFT JOIN product p ON p.id = v.product_id
    WHERE oi.order_id = ${orderId}::uuid AND o.customer_id = ${customerId}::uuid
    ORDER BY oi.name
  `);

  return rows
    .filter((row): row is typeof row & { variant_id: string } => row.variant_id !== null)
    .map((row) => ({
      variantId: row.variant_id,
      sku: row.sku,
      name: row.name,
      quantity: Number(row.quantity),
      available: row.available === null ? 0 : Number(row.available)
    }));
}

export async function findOrderIdForCustomer(
  number: string,
  customerId: string
): Promise<string | undefined> {
  const rows = await db().execute<{ id: string }>(sql`
    SELECT id FROM "order" WHERE number = ${number} AND customer_id = ${customerId}::uuid
  `);
  return rows[0]?.id;
}
