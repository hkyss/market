import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findOrderByNumber } from "@/modules/order";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate, interpolate } from "@/i18n";
import { Badge, Button, Card, Separator } from "@/ui";

interface PageProps {
  params: Promise<{ number: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { number } = await params;
  return {
    title: interpolate(dictionary(LOCALE).checkout.orderNumber, { number }),
    robots: { index: false, follow: false }
  };
}

export default async function OrderConfirmationPage({ params }: PageProps) {
  const { number } = await params;
  const order = await findOrderByNumber(number);
  if (!order) notFound();

  const copy = dictionary(LOCALE);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Badge tone="positive">{copy.checkout.orderPlaced}</Badge>
      <h1 className="mt-4 text-3xl tracking-tightest">
        {interpolate(copy.checkout.orderNumber, { number: order.number })}
      </h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">
        {interpolate(copy.checkout.thankYou, { email: order.email })}
      </p>

      <Card className="mt-10">
        <ul className="flex flex-col gap-3 text-sm">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span className="min-w-0">
                <span className="text-[var(--content-muted)]">{item.quantity} × </span>
                {item.name}
                <span className="ml-2 font-mono text-2xs text-[var(--content-subtle)]">
                  {item.sku}
                </span>
              </span>
              <span className="tabular-nums">{formatMoney(item.total, LOCALE)}</span>
            </li>
          ))}
        </ul>

        <Separator className="my-4" />

        <dl className="text-sm">
          <Row label={copy.cart.subtotal} value={formatMoney(order.subtotal, LOCALE)} />
          {order.adjustments.map((adjustment, index) => (
            <Row
              key={`${adjustment.kind}-${index}`}
              label={adjustment.label}
              value={formatMoney(adjustment.amount, LOCALE)}
              muted
            />
          ))}
          <Separator className="my-2" />
          <div className="flex items-baseline justify-between py-1">
            <dt className="font-medium">{copy.cart.total}</dt>
            <dd className="text-lg tabular-nums">{formatMoney(order.total, LOCALE)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="mt-5">
        <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          {copy.checkout.delivery}
        </h2>
        <address className="text-sm not-italic text-[var(--content-muted)]">
          {order.shippingAddress.recipientName}
          <br />
          {order.shippingAddress.line1}
          {order.shippingAddress.line2 ? (
            <>
              <br />
              {order.shippingAddress.line2}
            </>
          ) : null}
          <br />
          {order.shippingAddress.city}, {order.shippingAddress.postalCode}
          <br />
          {order.shippingAddress.countryCode}
        </address>
        <p className="mt-3 text-2xs text-[var(--content-subtle)]">
          {formatDate(order.placedAt, LOCALE)}
        </p>
      </Card>

      <div className="mt-8 flex gap-3">
        <Button asChild>
          <Link href="/catalog">{copy.cart.continueShopping}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/account/orders">{copy.account.orders}</Link>
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className={muted ? "text-[var(--content-muted)]" : undefined}>{label}</dt>
      <dd className={`tabular-nums ${muted ? "text-[var(--content-muted)]" : ""}`}>{value}</dd>
    </div>
  );
}
