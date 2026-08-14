import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  AppError,
  asTimestamp,
  db,
  outbox,
  systemClock,
  type Clock,
  type IntegrationEvent
} from "@/modules/shared";
import { markConverted, priceCart, type CartRecord } from "@/modules/cart";
import { recordPromoCodeRedemption } from "@/modules/promotion";
import { configuredShippingProvider } from "@/modules/shipping";
import type { PricedBasket } from "@/modules/pricing";

export interface ShippingAddressInput {
  readonly recipientName: string;
  readonly phone?: string;
  readonly countryCode: string;
  readonly region?: string;
  readonly city: string;
  readonly postalCode: string;
  readonly line1: string;
  readonly line2?: string;
}

export interface PlaceOrderInput {
  readonly cart: CartRecord;
  readonly customerId: string;
  readonly email: string;
  readonly phone?: string;
  readonly shippingMethodId: string;
  readonly shippingAddress: ShippingAddressInput;
  readonly customerNote?: string;
  readonly locale: string;
  readonly clock?: Clock;
}

export interface PlacedOrder {
  readonly id: string;
  readonly number: string;
  readonly basket: PricedBasket;
}

function orderNumber(now: Date): string {
  const day = now.toISOString().slice(2, 10).replace(/-/g, "");
  return `R-${day}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

/**
 * Everything that must be true together happens in one transaction: stock is
 * decremented conditionally, so two shoppers racing for the last unit cannot
 * both win, and the loser's whole order rolls back.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<PlacedOrder> {
  const clock = input.clock ?? systemClock;
  const now = clock.now();

  const withoutShipping = await priceCart(input.cart, { locale: input.locale, clock });
  if (withoutShipping.lines.length === 0) {
    throw AppError.validation("Cart is empty");
  }

  const quotes = await configuredShippingProvider(input.locale).quotesFor({
    goodsTotal: withoutShipping.basket.total,
    weightGrams: withoutShipping.weightGrams,
    countryCode: input.shippingAddress.countryCode
  });
  const chosen = quotes.find((quote) => quote.id === input.shippingMethodId);
  if (!chosen) throw AppError.validation("Shipping method is not available");

  const priced = await priceCart(input.cart, {
    locale: input.locale,
    shipping: chosen.price,
    clock
  });
  const { basket } = priced;
  const number = orderNumber(now);

  const orderId = await db().transaction(async (tx) => {
    const events: IntegrationEvent[] = [];

    for (const line of priced.lines) {
      const claimed = await tx.execute<{
        id: string;
        product_id: string;
        stock_quantity: number;
      }>(sql`
        UPDATE variant SET stock_quantity = stock_quantity - ${line.quantity}
        WHERE id = ${line.variantId}::uuid AND stock_quantity >= ${line.quantity}
        RETURNING id, product_id, stock_quantity
      `);
      const row = claimed[0];
      if (!row) {
        throw AppError.outOfStock(line.variantId, line.stockQuantity);
      }
      events.push({
        name: "stock.changed",
        payload: {
          variantId: row.id,
          productId: row.product_id,
          available: Number(row.stock_quantity)
        }
      });
    }

    const created = await tx.execute<{ id: string }>(sql`
      INSERT INTO "order" (
        number, customer_id, status, payment_status, currency,
        subtotal_minor, discount_minor, shipping_minor, total_minor,
        points_redeemed, points_earned, email, phone,
        shipping_method_id, shipping_address, payment_provider, customer_note, placed_at
      ) VALUES (
        ${number}, ${input.customerId}::uuid, 'pending', 'awaiting_payment', ${basket.currency},
        ${basket.subtotal.amountMinor}, ${basket.discountTotal.amountMinor},
        ${basket.shippingTotal.amountMinor}, ${basket.total.amountMinor},
        ${basket.pointsRedeemed}, ${basket.pointsEarned}, ${input.email},
        ${input.phone ?? null}, ${chosen.id}::uuid,
        ${JSON.stringify(input.shippingAddress)}::jsonb, 'manual',
        ${input.customerNote ?? null}, ${asTimestamp(now)}
      )
      RETURNING id
    `);
    const id = created[0]?.id;
    if (!id) throw AppError.conflict("Order could not be created");

    for (const line of basket.lines) {
      await tx.execute(sql`
        INSERT INTO order_item (order_id, variant_id, sku, name, quantity,
                                unit_price_minor, discount_minor, total_minor)
        VALUES (${id}::uuid, ${line.variantId}::uuid, ${line.sku}, ${line.name},
                ${line.quantity}, ${line.unitPrice.amountMinor},
                ${line.discount.amountMinor}, ${line.payable.amountMinor})
      `);
    }

    for (const [index, adjustment] of basket.adjustments.entries()) {
      await tx.execute(sql`
        INSERT INTO order_adjustment (order_id, kind, label, amount_minor, source_id, sort_order)
        VALUES (${id}::uuid, ${adjustment.kind}::adjustment_kind, ${adjustment.label},
                ${adjustment.amount.amountMinor}, ${adjustment.sourceId ?? null}, ${index})
      `);
    }

    await tx.execute(sql`
      INSERT INTO order_status_history (order_id, from_status, to_status, note)
      VALUES (${id}::uuid, NULL, 'pending', 'Order placed')
    `);

    if (basket.pointsRedeemed > 0) {
      await tx.execute(sql`
        INSERT INTO loyalty_transaction (customer_id, kind, points, order_id, reason)
        VALUES (${input.customerId}::uuid, 'redeemed', ${-basket.pointsRedeemed},
                ${id}::uuid, ${`Redeemed on ${number}`})
      `);
    }

    events.push({
      name: "order.placed",
      payload: {
        orderId: id,
        number,
        customerId: input.customerId,
        totalMinor: basket.total.amountMinor,
        currency: basket.currency
      }
    });
    await outbox(tx).append(events, now);

    return id;
  });

  if (priced.cart.promoCode && basket.adjustments.some((entry) => entry.kind === "promo_code")) {
    const source = basket.adjustments.find((entry) => entry.kind === "promo_code")?.sourceId;
    if (source) await recordPromoCodeRedemption(source);
  }

  await markConverted(input.cart.id, orderId);

  return { id: orderId, number, basket };
}
