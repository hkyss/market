import { currentCustomer } from "@/modules/identity";
import { ordersForCustomer } from "@/modules/order";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { LiveOrderStatus, ReorderButton } from "@/modules/order/ui";
import { DataTable, EmptyState, type Column } from "@/ui";
import type { OrderSummary } from "@/modules/order";

export default async function AccountOrdersPage() {
  const copy = dictionary(LOCALE);
  const customer = await currentCustomer();
  const orders = customer ? await ordersForCustomer(customer.id) : [];

  const columns: Column<OrderSummary>[] = [
    {
      key: "number",
      header: "Order",
      cell: (row) => <span className="font-mono text-2xs">{row.number}</span>
    },
    { key: "date", header: "Placed", cell: (row) => formatDate(row.placedAt, LOCALE) },
    { key: "items", header: "Items", align: "end", cell: (row) => row.itemCount },
    {
      key: "status",
      header: "Status",
      cell: (row) => <LiveOrderStatus orderId={row.id} status={row.status} />
    },
    {
      key: "total",
      header: copy.cart.total,
      align: "end",
      cell: (row) => <span className="tabular-nums">{formatMoney(row.total, LOCALE)}</span>
    },
    {
      key: "reorder",
      header: "",
      align: "end",
      cell: (row) => <ReorderButton number={row.number} label={copy.account.reorder} />
    }
  ];

  return (
    <section>
      <h2 className="mb-4 text-lg tracking-tightest">{copy.account.orderHistory}</h2>
      <DataTable
        columns={columns}
        rows={orders}
        rowKey={(row) => row.id}
        empty={<EmptyState title={copy.account.noOrders} />}
      />
    </section>
  );
}
