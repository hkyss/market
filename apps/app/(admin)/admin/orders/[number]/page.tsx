import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  allowedTransitions,
  findOrderByNumber,
  markPaidAction,
  saveStaffNoteAction
} from "@/modules/order";
import { StatusControl } from "@/modules/order/ui";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Button, Card, Separator, Textarea } from "@/ui";

interface PageProps {
  params: Promise<{ number: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { number } = await params;
  return { title: `Order ${number}`, robots: { index: false, follow: false } };
}

export default async function AdminOrderPage({ params }: PageProps) {
  const { number } = await params;
  const order = await findOrderByNumber(number);
  if (!order) notFound();

  const copy = dictionary(LOCALE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin/orders"
            className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
          >
            ← {copy.admin.orders}
          </Link>
          <h1 className="mt-1 font-mono text-2xl tracking-tightest">{order.number}</h1>
          <p className="mt-1 text-sm text-[var(--content-muted)]">
            {formatDate(order.placedAt, LOCALE)} · {order.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={order.paymentStatus === "paid" ? "positive" : "caution"}>
            {order.paymentStatus.replace("_", " ")}
          </Badge>
          <Badge>{order.status}</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              Items
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4">
                  <span>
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
                  label={`${adjustment.label} (${adjustment.kind})`}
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

          <Card>
            <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              History
            </h2>
            <ol className="flex flex-col gap-2 text-sm">
              {order.history.map((entry, index) => (
                <li key={index} className="flex items-baseline gap-3">
                  <Badge>{entry.toStatus}</Badge>
                  <span className="text-[var(--content-muted)]">
                    {formatDate(entry.changedAt, LOCALE)}
                  </span>
                  {entry.note ? (
                    <span className="text-[var(--content-muted)]">{entry.note}</span>
                  ) : null}
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              Move to
            </h2>
            <StatusControl
              orderId={order.id}
              number={order.number}
              current={order.status}
              allowed={allowedTransitions(order.status)}
            />
          </Card>

          {order.paymentStatus !== "paid" ? (
            <Card>
              <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
                {copy.checkout.payment}
              </h2>
              <p className="mb-3 text-sm text-[var(--content-muted)]">
                Manual payment: confirm once funds have cleared.
              </p>
              <form action={markPaidAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="number" value={order.number} />
                <Button type="submit" size="sm">
                  Mark as paid
                </Button>
              </form>
            </Card>
          ) : null}

          <Card>
            <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              {copy.checkout.delivery}
            </h2>
            <address className="text-sm not-italic text-[var(--content-muted)]">
              {order.shippingAddress.recipientName}
              <br />
              {order.shippingAddress.line1}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.postalCode}
              <br />
              {order.shippingAddress.countryCode}
            </address>
            {order.customerNote ? (
              <p className="mt-3 border-t border-[var(--line)] pt-3 text-sm">
                {order.customerNote}
              </p>
            ) : null}
          </Card>

          <Card>
            <form action={saveStaffNoteAction} className="flex flex-col gap-2">
              <label
                htmlFor="note"
                className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]"
              >
                Internal note
              </label>
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="number" value={order.number} />
              <Textarea id="note" name="note" rows={3} defaultValue={order.staffNote ?? ""} />
              <Button type="submit" size="sm" variant="outline">
                {copy.common.save}
              </Button>
            </form>
          </Card>
        </aside>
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
