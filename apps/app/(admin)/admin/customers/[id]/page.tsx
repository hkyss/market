import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminCustomerDetail, saveCustomerNoteAction } from "@/modules/admin";
import { PointsAdjuster } from "@/modules/admin/ui";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Button, Card, DataTable, EmptyState, Textarea, type Column } from "@/ui";
import type { CustomerLedgerRow, CustomerOrderRow } from "@/modules/admin";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const customer = await adminCustomerDetail(id);
  return { title: customer?.email ?? "Customer", robots: { index: false, follow: false } };
}

export default async function AdminCustomerPage({ params }: PageProps) {
  const { id } = await params;
  const customer = await adminCustomerDetail(id);
  if (!customer) notFound();

  const copy = dictionary(LOCALE);
  const name = [customer.firstName, customer.lastName].filter(Boolean).join(" ");

  const orderColumns: Column<CustomerOrderRow>[] = [
    {
      key: "number",
      header: "Order",
      cell: (row) => (
        <Link
          href={`/admin/orders/${row.number}`}
          className="font-mono text-2xs hover:text-[var(--accent)]"
        >
          {row.number}
        </Link>
      )
    },
    { key: "placed", header: "Placed", cell: (row) => formatDate(row.placedAt, LOCALE) },
    { key: "status", header: "Status", cell: (row) => <Badge>{row.status}</Badge> },
    {
      key: "total",
      header: copy.cart.total,
      align: "end",
      cell: (row) => <span className="tabular-nums">{formatMoney(row.total, LOCALE)}</span>
    }
  ];

  const ledgerColumns: Column<CustomerLedgerRow>[] = [
    { key: "date", header: "Date", cell: (row) => formatDate(row.createdAt, LOCALE) },
    { key: "kind", header: "Type", cell: (row) => <Badge>{row.kind}</Badge> },
    { key: "reason", header: "Reason", cell: (row) => row.reason },
    { key: "by", header: "By", cell: (row) => row.createdBy ?? "system" },
    {
      key: "points",
      header: "Points",
      align: "end",
      cell: (row) => (
        <span className="tabular-nums">{row.points > 0 ? `+${row.points}` : row.points}</span>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/customers"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← {copy.admin.customers}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl tracking-tightest">{name || customer.email}</h1>
          <Badge tone={customer.hasAccount ? "positive" : "neutral"}>
            {customer.hasAccount ? "registered" : "guest"}
          </Badge>
          <Badge tone="accent">{customer.tier}</Badge>
        </div>
        <p className="mt-1 text-sm text-[var(--content-muted)]">
          {customer.email}
          {customer.phone ? ` · ${customer.phone}` : ""} · since{" "}
          {formatDate(customer.createdAt, LOCALE)}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            Lifetime spend
          </p>
          <p className="mt-2 text-xl tabular-nums">{formatMoney(customer.lifetimeSpend, LOCALE)}</p>
        </Card>
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            Rolling 12 months
          </p>
          <p className="mt-2 text-xl tabular-nums">{formatMoney(customer.rollingSpend, LOCALE)}</p>
        </Card>
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {copy.account.pointsBalance}
          </p>
          <p className="mt-2 text-xl tabular-nums">{customer.pointsBalance}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-6">
          <section>
            <h2 className="mb-3 text-lg tracking-tightest">{copy.account.orderHistory}</h2>
            <DataTable
              columns={orderColumns}
              rows={customer.orders}
              rowKey={(row) => row.id}
              empty={<EmptyState title={copy.account.noOrders} />}
            />
          </section>

          <section>
            <h2 className="mb-3 text-lg tracking-tightest">Points ledger</h2>
            <DataTable
              columns={ledgerColumns}
              rows={customer.ledger}
              rowKey={(row) => row.id}
              empty={<EmptyState title="No points activity" />}
            />
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
              Adjust points
            </h2>
            <PointsAdjuster customerId={customer.id} balance={customer.pointsBalance} />
          </Card>

          {customer.addresses.length > 0 ? (
            <Card>
              <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
                {copy.account.addresses}
              </h2>
              <ul className="flex flex-col gap-3 text-sm">
                {customer.addresses.map((address, index) => (
                  <li key={index} className="text-[var(--content-muted)]">
                    {address.recipient_name}
                    <br />
                    {address.line1}
                    <br />
                    {address.city}, {address.postal_code} {address.country_code}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card>
            <form action={saveCustomerNoteAction} className="flex flex-col gap-2">
              <label
                htmlFor="note"
                className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]"
              >
                Internal note
              </label>
              <input type="hidden" name="customerId" value={customer.id} />
              <Textarea id="note" name="note" rows={4} defaultValue={customer.notes ?? ""} />
              <Button type="submit" size="sm" variant="outline" className="w-fit">
                {copy.common.save}
              </Button>
            </form>
          </Card>
        </aside>
      </div>
    </div>
  );
}
