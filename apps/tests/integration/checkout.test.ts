import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db, money } from "@/modules/shared";
import { addItem, createCart, priceCart, type CartRecord } from "@/modules/cart";
import { createGuestCustomer } from "@/modules/identity";
import { placeOrder } from "@/modules/order";
import { changeOrderStatus, findOrderByNumber } from "@/modules/order";
import { configuredShippingProvider } from "@/modules/shipping";

const LOCALE = "en";
const createdOrders: string[] = [];

async function variantBySku(sku: string): Promise<{ id: string; stock: number }> {
  const rows = await db().execute<{ id: string; stock_quantity: number }>(sql`
    SELECT id, stock_quantity FROM variant WHERE sku = ${sku}
  `);
  const row = rows[0];
  if (!row) throw new Error(`variant ${sku} missing; run db:seed`);
  return { id: row.id, stock: Number(row.stock_quantity) };
}

async function setStock(sku: string, quantity: number): Promise<void> {
  await db().execute(sql`UPDATE variant SET stock_quantity = ${quantity} WHERE sku = ${sku}`);
}

async function newCart(customerId?: string): Promise<CartRecord> {
  return createCart(randomUUID(), customerId);
}

async function standardShippingId(): Promise<string> {
  const quotes = await configuredShippingProvider(LOCALE).quotesFor({
    goodsTotal: money(100_000),
    weightGrams: 1000,
    countryCode: "US"
  });
  const quote = quotes.find((entry) => entry.code === "standard");
  if (!quote) throw new Error("standard shipping method missing; run db:seed");
  return quote.id;
}

const ADDRESS = {
  recipientName: "Test Buyer",
  countryCode: "US",
  city: "Portland",
  postalCode: "97209",
  line1: "48 Foundry Street"
};

afterEach(async () => {
  for (const id of createdOrders.splice(0)) {
    await db().execute(sql`DELETE FROM "order" WHERE id = ${id}::uuid`);
  }
});

describe("placing an order", () => {
  it("freezes totals, items and every adjustment onto the order", async () => {
    const customer = await createGuestCustomer(`buyer-${randomUUID()}@example.com`);
    const cart = await newCart(customer.id);
    const variant = await variantBySku("YAM-HS8-BK");
    await addItem(cart.id, variant.id, 2);

    const placed = await placeOrder({
      cart,
      customerId: customer.id,
      email: customer.email,
      shippingMethodId: await standardShippingId(),
      shippingAddress: ADDRESS,
      locale: LOCALE
    });
    createdOrders.push(placed.id);

    const order = await findOrderByNumber(placed.number);
    expect(order?.items).toHaveLength(1);
    expect(order?.items[0]?.quantity).toBe(2);
    expect(order?.subtotal.amountMinor).toBe(89_800);
    expect(order?.status).toBe("pending");
    expect(order?.total.amountMinor).toBe(placed.basket.total.amountMinor);
  });

  it("decrements stock by exactly what was bought", async () => {
    const customer = await createGuestCustomer(`buyer-${randomUUID()}@example.com`);
    const cart = await newCart(customer.id);
    const before = await variantBySku("NEU-TLM102-BK");
    await addItem(cart.id, before.id, 1);

    const placed = await placeOrder({
      cart,
      customerId: customer.id,
      email: customer.email,
      shippingMethodId: await standardShippingId(),
      shippingAddress: ADDRESS,
      locale: LOCALE
    });
    createdOrders.push(placed.id);

    const after = await variantBySku("NEU-TLM102-BK");
    expect(after.stock).toBe(before.stock - 1);
    await setStock("NEU-TLM102-BK", before.stock);
  });

  it("refuses to sell more than the shelf holds", async () => {
    const customer = await createGuestCustomer(`buyer-${randomUUID()}@example.com`);
    const cart = await newCart(customer.id);
    const variant = await variantBySku("SHU-SM7DB");
    await setStock("SHU-SM7DB", 1);
    await addItem(cart.id, variant.id, 2);

    await expect(
      placeOrder({
        cart,
        customerId: customer.id,
        email: customer.email,
        shippingMethodId: await standardShippingId(),
        shippingAddress: ADDRESS,
        locale: LOCALE
      })
    ).rejects.toMatchObject({ code: "out_of_stock" });

    const after = await variantBySku("SHU-SM7DB");
    expect(after.stock).toBe(1);
    await setStock("SHU-SM7DB", 9);
  });

  it("lets only one of two shoppers take the last unit", async () => {
    await setStock("ROL-JC40", 1);
    const variant = await variantBySku("ROL-JC40");

    const buyers = await Promise.all([
      createGuestCustomer(`race-a-${randomUUID()}@example.com`),
      createGuestCustomer(`race-b-${randomUUID()}@example.com`)
    ]);
    const carts = await Promise.all(buyers.map((buyer) => newCart(buyer.id)));
    await Promise.all(carts.map((cart) => addItem(cart.id, variant.id, 1)));
    const shippingMethodId = await standardShippingId();

    const results = await Promise.allSettled(
      carts.map((cart, index) =>
        placeOrder({
          cart,
          customerId: buyers[index]?.id ?? "",
          email: buyers[index]?.email ?? "",
          shippingMethodId,
          shippingAddress: ADDRESS,
          locale: LOCALE
        })
      )
    );

    const won = results.filter((result) => result.status === "fulfilled");
    const lost = results.filter((result) => result.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);

    for (const result of won) {
      if (result.status === "fulfilled") createdOrders.push(result.value.id);
    }

    const after = await variantBySku("ROL-JC40");
    expect(after.stock).toBe(0);
    await setStock("ROL-JC40", 5);
  });

  it("returns stock to the shelf when an order is cancelled before dispatch", async () => {
    const customer = await createGuestCustomer(`buyer-${randomUUID()}@example.com`);
    const cart = await newCart(customer.id);
    const before = await variantBySku("UA-VOLT476P");
    await addItem(cart.id, before.id, 3);

    const placed = await placeOrder({
      cart,
      customerId: customer.id,
      email: customer.email,
      shippingMethodId: await standardShippingId(),
      shippingAddress: ADDRESS,
      locale: LOCALE
    });
    createdOrders.push(placed.id);

    expect((await variantBySku("UA-VOLT476P")).stock).toBe(before.stock - 3);
    await changeOrderStatus(placed.id, "cancelled", "test");
    expect((await variantBySku("UA-VOLT476P")).stock).toBe(before.stock);
  });

  it("rejects a status jump the machine does not allow", async () => {
    const customer = await createGuestCustomer(`buyer-${randomUUID()}@example.com`);
    const cart = await newCart(customer.id);
    const variant = await variantBySku("EB-2223-1");
    await addItem(cart.id, variant.id, 1);

    const placed = await placeOrder({
      cart,
      customerId: customer.id,
      email: customer.email,
      shippingMethodId: await standardShippingId(),
      shippingAddress: ADDRESS,
      locale: LOCALE
    });
    createdOrders.push(placed.id);

    await expect(changeOrderStatus(placed.id, "delivered", "test")).rejects.toMatchObject({
      code: "conflict"
    });
  });

  it("credits loyalty points only once the order is delivered", async () => {
    const customer = await createGuestCustomer(`buyer-${randomUUID()}@example.com`);
    const cart = await newCart(customer.id);
    const variant = await variantBySku("GIB-LP60-CH");
    await setStock("GIB-LP60-CH", 5);
    await addItem(cart.id, variant.id, 1);

    const placed = await placeOrder({
      cart,
      customerId: customer.id,
      email: customer.email,
      shippingMethodId: await standardShippingId(),
      shippingAddress: ADDRESS,
      locale: LOCALE
    });
    createdOrders.push(placed.id);

    const pointsBefore = await db().execute<{ total: string }>(sql`
      SELECT COALESCE(SUM(points), 0)::text AS total FROM loyalty_transaction
      WHERE customer_id = ${customer.id}::uuid
    `);
    expect(Number(pointsBefore[0]?.total)).toBe(0);

    for (const status of ["confirmed", "processing", "shipped", "delivered"] as const) {
      await changeOrderStatus(placed.id, status, "test");
    }

    const pointsAfter = await db().execute<{ total: string }>(sql`
      SELECT COALESCE(SUM(points), 0)::text AS total FROM loyalty_transaction
      WHERE customer_id = ${customer.id}::uuid
    `);
    expect(Number(pointsAfter[0]?.total)).toBe(placed.basket.pointsEarned);
    expect(placed.basket.pointsEarned).toBeGreaterThan(0);
  });
});

describe("cart pricing", () => {
  it("applies an active promotion to a matching basket", async () => {
    const cart = await newCart();
    const variant = await variantBySku("YAM-HS8-BK");
    await addItem(cart.id, variant.id, 1);

    const priced = await priceCart(cart, { locale: LOCALE });
    const promotion = priced.basket.adjustments.find((entry) => entry.kind === "promotion");

    expect(promotion?.label).toBe("Studio season");
    expect(priced.basket.total.amountMinor).toBe(44_900 - Math.round(44_900 * 0.15));
  });

  it("rejects an unknown promo code without touching the total", async () => {
    const cart = await newCart();
    const variant = await variantBySku("EB-CBL-3M");
    await addItem(cart.id, variant.id, 1);

    const priced = await priceCart({ ...cart, promoCode: "NOPE" }, { locale: LOCALE });
    expect(priced.promoCodeRejected).toBe(true);
    expect(priced.basket.adjustments.some((entry) => entry.kind === "promo_code")).toBe(false);
  });
});
