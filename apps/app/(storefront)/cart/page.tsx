import type { Metadata } from "next";
import Link from "next/link";
import { currentCart, priceCart } from "@/modules/cart";
import { OrderSummaryPanel, QuantityStepper, RemoveButton } from "@/modules/cart/ui";
import { applyPromoCodeFormAction, setPointsFormAction } from "@/modules/cart";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, interpolate } from "@/i18n";
import { Button, Card, EmptyState, Input } from "@/ui";

/** Reads the session on every request; never prerendered. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: dictionary(LOCALE).cart.title };

export default async function CartPage() {
  const copy = dictionary(LOCALE);
  const cart = await currentCart();
  const priced = cart ? await priceCart(cart, { locale: LOCALE }) : undefined;

  if (!priced || priced.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h1 className="mb-8 text-3xl tracking-tightest">{copy.cart.title}</h1>
        <EmptyState
          title={copy.cart.empty}
          description={copy.cart.emptyBody}
          action={
            <Button asChild>
              <Link href="/catalog">{copy.cart.continueShopping}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="mb-10 text-3xl tracking-tightest">{copy.cart.title}</h1>

      <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {priced.basket.lines.map((line, index) => {
            const source = priced.lines[index];
            if (!source) return null;
            const image = source.imageUrl;
            return (
              <li key={source.cartItemId} className="flex gap-4 py-5">
                <Link
                  href={`/product/${source.slug}`}
                  className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--surface-sunken)]"
                >
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={line.name} className="size-full object-cover" />
                  ) : (
                    <span className="font-mono text-2xs text-[var(--content-subtle)]">
                      {source.sku.slice(0, 3)}
                    </span>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link
                    href={`/product/${source.slug}`}
                    className="text-sm hover:text-[var(--accent)]"
                  >
                    {line.name}
                  </Link>
                  <p className="font-mono text-2xs text-[var(--content-subtle)]">
                    {copy.product.sku} {source.sku}
                  </p>
                  {source.stockQuantity < line.quantity ? (
                    <p className="text-2xs text-[var(--color-critical)]">
                      {copy.catalog.outOfStock}
                    </p>
                  ) : null}
                  <div className="mt-2">
                    <QuantityStepper
                      cartItemId={source.cartItemId}
                      quantity={line.quantity}
                      max={Math.max(1, source.stockQuantity)}
                      label={copy.product.quantity}
                    />
                  </div>
                </div>

                <div className="flex flex-col items-end justify-between">
                  <RemoveButton cartItemId={source.cartItemId} label={copy.common.remove} />
                  <div className="text-right">
                    <p className="text-sm tabular-nums">{formatMoney(line.payable, LOCALE)}</p>
                    {line.discount.amountMinor > 0 ? (
                      <p className="text-2xs text-[var(--content-subtle)] line-through tabular-nums">
                        {formatMoney(line.lineTotal, LOCALE)}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="flex flex-col gap-5">
          <Card>
            <OrderSummaryPanel
              basket={priced.basket}
              locale={LOCALE}
              labels={{
                subtotal: copy.cart.subtotal,
                shipping: copy.cart.shipping,
                total: copy.cart.total
              }}
            />
            <Button asChild size="lg" className="mt-5 w-full">
              <Link href="/checkout">{copy.cart.checkout}</Link>
            </Button>
          </Card>

          <Card>
            <form action={applyPromoCodeFormAction} className="flex flex-col gap-2">
              <label
                htmlFor="promo"
                className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]"
              >
                {copy.cart.promoCode}
              </label>
              <div className="flex gap-2">
                <Input
                  id="promo"
                  name="code"
                  defaultValue={priced.cart.promoCode ?? ""}
                  placeholder="WELCOME50"
                />
                <Button type="submit" variant="outline">
                  {copy.common.apply}
                </Button>
              </div>
              {priced.promoCodeRejected ? (
                <p className="text-2xs text-[var(--color-critical)]">
                  That code is not valid right now.
                </p>
              ) : null}
            </form>
          </Card>

          {priced.pointsAvailable > 0 ? (
            <Card>
              <form action={setPointsFormAction} className="flex flex-col gap-2">
                <label
                  htmlFor="points"
                  className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]"
                >
                  {copy.cart.redeemPoints}
                </label>
                <p className="text-2xs text-[var(--content-muted)]">
                  {interpolate(copy.cart.pointsAvailable, { count: priced.pointsAvailable })}
                </p>
                <div className="flex gap-2">
                  <Input
                    id="points"
                    name="points"
                    type="number"
                    min={0}
                    max={priced.pointsAvailable}
                    defaultValue={priced.cart.pointsToRedeem}
                  />
                  <Button type="submit" variant="outline">
                    {copy.common.apply}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
