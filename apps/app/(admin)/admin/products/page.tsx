import Link from "next/link";
import { adminProducts, type AdminProductRow } from "@/modules/admin";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, DataTable, EmptyState, Input, type Column } from "@/ui";

export default async function AdminProductsPage({
  searchParams
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const copy = dictionary(LOCALE);
  const { search } = await searchParams;
  const rows = await adminProducts(LOCALE, search);

  const columns: Column<AdminProductRow>[] = [
    {
      key: "name",
      header: "Product",
      cell: (row) => (
        <Link href={`/admin/products/${row.id}`} className="hover:text-[var(--accent)]">
          {row.name}
        </Link>
      )
    },
    { key: "brand", header: "Brand", cell: (row) => row.brandName ?? "—" },
    { key: "category", header: "Category", cell: (row) => row.categoryName },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge tone={row.status === "active" ? "positive" : "neutral"}>{row.status}</Badge>
      )
    },
    { key: "variants", header: "Variants", align: "end", cell: (row) => row.variantCount },
    {
      key: "stock",
      header: "Stock",
      align: "end",
      cell: (row) => (
        <span className={row.stockTotal === 0 ? "text-[var(--color-critical)]" : "tabular-nums"}>
          {row.stockTotal}
        </span>
      )
    },
    {
      key: "price",
      header: "From",
      align: "end",
      cell: (row) => (
        <span className="tabular-nums">
          {row.minPrice ? formatMoney(row.minPrice, LOCALE) : "—"}
        </span>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl tracking-tightest">{copy.admin.products}</h1>
        <form className="w-64">
          <Input name="search" defaultValue={search ?? ""} placeholder={copy.common.search} />
        </form>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No products match" />}
      />
    </div>
  );
}
