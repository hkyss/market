import Link from "next/link";
import { listOrders, type OrderStatus, type OrderSummary } from "@/modules/order";
import { formatMoney, pageRequest } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, DataTable, EmptyState, Input, Pagination, type Column } from "@/ui";

const STATUS_TONE: Record<OrderStatus, "neutral" | "positive" | "caution" | "critical"> = {
  pending: "caution",
  confirmed: "neutral",
  processing: "neutral",
  shipped: "neutral",
  delivered: "positive",
  cancelled: "critical",
  refunded: "critical"
};

export default async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<{ search?: string; status?: string; page?: string }>;
}) {
  const copy = dictionary(LOCALE);
  const params = await searchParams;
  const request = pageRequest(Number(params.page ?? 1), 25);
  const orders = await listOrders(request, {
    ...(params.search ? { query: params.search } : {}),
    ...(params.status ? { status: params.status as OrderStatus } : {})
  });

  const columns: Column<OrderSummary>[] = [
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
    { key: "customer", header: "Customer", cell: (row) => row.customerName ?? row.email },
    { key: "items", header: "Items", align: "end", cell: (row) => row.itemCount },
    {
      key: "payment",
      header: "Payment",
      cell: (row) => (
        <Badge tone={row.paymentStatus === "paid" ? "positive" : "caution"}>
          {row.paymentStatus.replace("_", " ")}
        </Badge>
      )
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <Badge tone={STATUS_TONE[row.status]}>{row.status}</Badge>
    },
    {
      key: "total",
      header: copy.cart.total,
      align: "end",
      cell: (row) => <span className="tabular-nums">{formatMoney(row.total, LOCALE)}</span>
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl tracking-tightest">{copy.admin.orders}</h1>
        <form className="w-64">
          <Input
            name="search"
            defaultValue={params.search ?? ""}
            placeholder="Order number or email"
          />
        </form>
      </div>

      <div className="flex flex-wrap gap-2 text-2xs">
        <Link href="/admin/orders" className="underline underline-offset-4">
          {copy.common.all}
        </Link>
        {(Object.keys(STATUS_TONE) as OrderStatus[]).map((status) => (
          <Link
            key={status}
            href={`/admin/orders?status=${status}`}
            className="text-[var(--content-muted)] hover:text-[var(--content)]"
          >
            {status}
          </Link>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={orders.items}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No orders match" />}
      />
      <Pagination
        page={orders.page}
        pageCount={orders.pageCount}
        hrefFor={(target) => `/admin/orders?page=${target}`}
      />
    </div>
  );
}
