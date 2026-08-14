import { currentCustomer } from "@/modules/identity";
import { ordersForCustomer } from "@/modules/order";
import { pointsBalance, tierRuleFor } from "@/modules/loyalty";
import { formatMoney, systemClock } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Card, EmptyState } from "@/ui";
import { PushToggle } from "@/modules/notification/ui";

export default async function AccountOverviewPage() {
  const copy = dictionary(LOCALE);
  const customer = await currentCustomer();
  if (!customer) return null;

  const [orders, points, tier] = await Promise.all([
    ordersForCustomer(customer.id),
    pointsBalance(customer.id, systemClock.now()),
    tierRuleFor(customer.id)
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {copy.account.pointsBalance}
          </p>
          <p className="mt-2 text-2xl tabular-nums">{points}</p>
        </Card>
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {copy.account.tier}
          </p>
          <p className="mt-2 text-2xl">{tier?.name ?? "Bronze"}</p>
          {tier && tier.discountPercent > 0 ? (
            <p className="mt-1 text-2xs text-[var(--content-muted)]">
              {tier.discountPercent}% on every order
            </p>
          ) : null}
        </Card>
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {copy.account.orders}
          </p>
          <p className="mt-2 text-2xl tabular-nums">{orders.length}</p>
        </Card>
      </div>

      <section>
        <h2 className="mb-4 text-lg tracking-tightest">{copy.account.orderHistory}</h2>
        {orders.length === 0 ? (
          <EmptyState title={copy.account.noOrders} />
        ) : (
          <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {orders.slice(0, 5).map((order) => (
              <li key={order.id} className="flex flex-wrap items-center gap-4 py-4 text-sm">
                <span className="font-mono text-2xs">{order.number}</span>
                <Badge tone={order.status === "delivered" ? "positive" : "neutral"}>
                  {order.status}
                </Badge>
                <span className="text-[var(--content-muted)]">
                  {formatDate(order.placedAt, LOCALE)}
                </span>
                <span className="ml-auto tabular-nums">{formatMoney(order.total, LOCALE)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg tracking-tightest">{copy.push.enable}</h2>
        <PushToggle
          labels={{
            enable: copy.push.enable,
            enabled: copy.push.enabled,
            blocked: copy.push.blocked,
            unsupported: copy.push.unsupported
          }}
        />
      </section>
    </div>
  );
}
