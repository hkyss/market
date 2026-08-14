import Link from "next/link";
import { adminPages, type AdminPageRow } from "@/modules/admin";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/ui";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

export default async function AdminPagesPage() {
  const rows = await adminPages(LOCALE);

  const columns: Column<AdminPageRow>[] = [
    {
      key: "title",
      header: "Title",
      cell: (row) => (
        <Link href={`/admin/content/pages/${row.id}`} className="hover:text-[var(--accent)]">
          {row.title}
        </Link>
      )
    },
    {
      key: "slug",
      header: "Slug",
      cell: (row) => <span className="font-mono text-2xs">{row.slug}</span>
    },
    {
      key: "footer",
      header: "Footer",
      cell: (row) => (row.showInFooter ? <Badge tone="accent">linked</Badge> : "—")
    },
    { key: "order", header: "Order", align: "end", cell: (row) => row.sortOrder },
    {
      key: "state",
      header: "State",
      cell: (row) => (
        <Badge tone={row.state === "published" ? "positive" : "caution"}>{row.state}</Badge>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl tracking-tightest">Information pages</h1>
        <Button asChild size="sm">
          <Link href="/admin/content/pages/new">New page</Link>
        </Button>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No pages yet" />}
      />
    </div>
  );
}
