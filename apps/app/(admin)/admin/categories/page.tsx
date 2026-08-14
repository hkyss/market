import type { Metadata } from "next";
import Link from "next/link";
import { categoriesWithFilterCounts } from "@/modules/admin";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, DataTable, EmptyState, type Column } from "@/ui";

interface Row {
  id: string;
  name: string;
  slug: string;
  filterCount: number;
  productCount: number;
}

export const metadata: Metadata = {
  title: dictionary(LOCALE).admin.categories,
  robots: { index: false, follow: false }
};

export default async function AdminCategoriesPage() {
  const copy = dictionary(LOCALE);
  const rows = await categoriesWithFilterCounts(LOCALE);

  const columns: Column<Row>[] = [
    {
      key: "name",
      header: "Category",
      cell: (row) => (
        <Link href={`/admin/categories/${row.id}`} className="hover:text-[var(--accent)]">
          {row.name}
        </Link>
      )
    },
    {
      key: "slug",
      header: "Slug",
      cell: (row) => <span className="font-mono text-2xs">{row.slug}</span>
    },
    { key: "products", header: "Products", align: "end", cell: (row) => row.productCount },
    {
      key: "filters",
      header: "Filters",
      align: "end",
      cell: (row) => (
        <Badge tone={row.filterCount > 0 ? "accent" : "neutral"}>{row.filterCount}</Badge>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl tracking-tightest">{copy.admin.categories}</h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--content-muted)]">
          Each category decides which attributes appear as filters, in what order, and as which
          control.
        </p>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No categories" />}
      />
    </div>
  );
}
