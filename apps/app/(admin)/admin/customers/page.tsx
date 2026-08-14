import Link from "next/link";
import { adminCustomers, type AdminCustomerRow } from "@/modules/admin";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, DataTable, EmptyState, Input, type Column } from "@/ui";

export default async function AdminCustomersPage({
  searchParams
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const copy = dictionary(LOCALE);
  const { search } = await searchParams;
  const rows = await adminCustomers(search);

  const columns: Column<AdminCustomerRow>[] = [
    {
      key: "email",
      header: "Email",
      cell: (row) => (
        <Link href={`/admin/customers/${row.id}`} className="hover:text-[var(--accent)]">
          {row.email}
        </Link>
      )
    },
    { key: "name", header: "Name", cell: (row) => row.name ?? "—" },
    {
      key: "account",
      header: "Account",
      cell: (row) => (
        <Badge tone={row.hasAccount ? "positive" : "neutral"}>
          {row.hasAccount ? "registered" : "guest"}
        </Badge>
      )
    },
    { key: "tier", header: "Tier", cell: (row) => <Badge tone="accent">{row.tier}</Badge> },
    { key: "orders", header: "Orders", align: "end", cell: (row) => row.orderCount },
    {
      key: "spend",
      header: "Spend",
      align: "end",
      cell: (row) => <span className="tabular-nums">{formatMoney(row.spend, LOCALE)}</span>
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl tracking-tightest">{copy.admin.customers}</h1>
        <form className="w-64">
          <Input name="search" defaultValue={search ?? ""} placeholder={copy.common.search} />
        </form>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No customers yet" />}
      />
    </div>
  );
}
