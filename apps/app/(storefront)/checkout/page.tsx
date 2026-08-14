import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentCart, priceCart } from "@/modules/cart";
import { OrderSummaryPanel } from "@/modules/cart/ui";
import { CheckoutForm, type ShippingChoice } from "@/modules/order/ui";
import { currentCustomer } from "@/modules/identity";
import { configuredShippingProvider } from "@/modules/shipping";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Card } from "@/ui";

/** Reads the session on every request; never prerendered. */
export const dynamic = "force-dynamic";

const DEFAULT_COUNTRY = "US";

export const metadata: Metadata = { title: dictionary(LOCALE).checkout.title };

export default async function CheckoutPage() {
  const copy = dictionary(LOCALE);
  const cart = await currentCart();
  const priced = cart ? await priceCart(cart, { locale: LOCALE }) : undefined;
  if (!priced || priced.lines.length === 0) redirect("/cart");

  const [customer, quotes] = await Promise.all([
    currentCustomer(),
    configuredShippingProvider(LOCALE).quotesFor({
      goodsTotal: priced.basket.total,
      weightGrams: priced.weightGrams,
      countryCode: DEFAULT_COUNTRY
    })
  ]);

  const choices: ShippingChoice[] = quotes.map((quote) => ({
    id: quote.id,
    name: quote.name,
    priceLabel: quote.isFree ? "Free" : formatMoney(quote.price, LOCALE),
    ...(quote.description ? { description: quote.description } : {}),
    ...(quote.minDays !== undefined && quote.maxDays !== undefined
      ? { days: `${quote.minDays}–${quote.maxDays} days` }
      : {})
  }));

  const withCheapestShipping = await priceCart(priced.cart, {
    locale: LOCALE,
    ...(quotes[0] ? { shipping: quotes[0].price } : {})
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="mb-10 text-3xl tracking-tightest">{copy.checkout.title}</h1>

      <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
        <CheckoutForm
          shippingChoices={choices}
          {...(customer?.email ? { defaultEmail: customer.email } : {})}
          labels={{
            contact: copy.checkout.contact,
            delivery: copy.checkout.delivery,
            placeOrder: copy.checkout.placeOrder,
            email: copy.forms.email,
            phone: copy.forms.phone,
            name: copy.forms.name,
            country: "Country",
            region: "Region",
            city: "City",
            postalCode: "Postal code",
            line1: "Address",
            line2: "Address line 2",
            note: copy.forms.message,
            optional: copy.common.optional
          }}
        />

        <aside>
          <Card className="sticky top-24">
            <ul className="mb-4 flex flex-col gap-2 text-sm">
              {withCheapestShipping.basket.lines.map((line) => (
                <li key={line.variantId} className="flex justify-between gap-4">
                  <span className="min-w-0 truncate text-[var(--content-muted)]">
                    {line.quantity} × {line.name}
                  </span>
                  <span className="tabular-nums">{formatMoney(line.payable, LOCALE)}</span>
                </li>
              ))}
            </ul>
            <OrderSummaryPanel
              basket={withCheapestShipping.basket}
              locale={LOCALE}
              labels={{
                subtotal: copy.cart.subtotal,
                shipping: copy.cart.shipping,
                total: copy.cart.total
              }}
            />
          </Card>
        </aside>
      </div>
    </div>
  );
}
