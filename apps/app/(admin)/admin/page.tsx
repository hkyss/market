import type { Metadata } from "next";
import Link from "next/link";
import { dashboardMetrics, lowStock, revenueByDay } from "@/modules/admin";
import { formatMoney, money } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, Card, EmptyState } from "@/ui";

export const metadata: Metadata = {
  title: dictionary(LOCALE).admin.dashboard,
  robots: { index: false, follow: false }
};

export default async function AdminDashboardPage() {
  const copy = dictionary(LOCALE);
  const [metrics, series, stock] = await Promise.all([
    dashboardMetrics(),
    revenueByDay(14),
    lowStock(LOCALE)
  ]);

  const peak = Math.max(1, ...series.map((point) => point.totalMinor));

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl tracking-tightest">{copy.admin.dashboard}</h1>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Revenue, 30 days" value={formatMoney(metrics.revenue30d, LOCALE)} />
        <Metric label="Orders, 30 days" value={String(metrics.orders30d)} />
        <Metric label="Average order" value={formatMoney(metrics.averageOrder, LOCALE)} />
        <Metric
          label="Awaiting action"
          value={String(metrics.pendingOrders)}
          href="/admin/orders"
        />
      </div>

      <Card>
        <p className="mb-4 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          Revenue, last 14 days
        </p>
        <div className="flex h-32 items-end gap-1.5" role="img" aria-label="Revenue by day">
          {series.map((point) => (
            <div key={point.day} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className="w-full rounded-sm bg-[var(--accent)]"
                style={{ height: `${Math.max(2, (point.totalMinor / peak) * 100)}%` }}
                title={`${point.day}: ${formatMoney(money(point.totalMinor), LOCALE)}`}
              />
              <span className="text-[0.5rem] tabular-nums text-[var(--content-subtle)]">
                {point.day.slice(8)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Metric
          label={copy.admin.reviews}
          value={`${metrics.pendingReviews} pending`}
          href="/admin/reviews"
        />
        <Metric
          label={copy.admin.submissions}
          value={`${metrics.newSubmissions} new`}
          href="/admin/submissions"
        />
        <Metric
          label={copy.admin.products}
          value={`${metrics.activeProducts} active`}
          href="/admin/products"
        />
      </div>

      <section>
        <h2 className="mb-4 text-lg tracking-tightest">Low stock</h2>
        {stock.length === 0 ? (
          <EmptyState title="Nothing is running low" />
        ) : (
          <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {stock.map((row) => (
              <li key={row.variantId} className="flex items-center gap-4 py-3 text-sm">
                <Link href={`/product/${row.slug}`} className="hover:text-[var(--accent)]">
                  {row.productName}
                </Link>
                <span className="font-mono text-2xs text-[var(--content-subtle)]">{row.sku}</span>
                <Badge tone={row.stockQuantity === 0 ? "critical" : "caution"} className="ml-auto">
                  {row.stockQuantity} left
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, href }: { label: string; value: string; href?: string }) {
  const body = (
    <Card className={href ? "transition-colors hover:border-[var(--line-strong)]" : undefined}>
      <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">{label}</p>
      <p className="mt-2 text-xl tabular-nums">{value}</p>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
