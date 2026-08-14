import Link from "next/link";
import { adminArticles, type AdminArticleRow } from "@/modules/admin";
import { DEFAULT_LOCALE as LOCALE, formatDate } from "@/i18n";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/ui";

export default async function AdminArticlesPage() {
  const rows = await adminArticles(LOCALE);

  const columns: Column<AdminArticleRow>[] = [
    {
      key: "title",
      header: "Title",
      cell: (row) => (
        <Link href={`/admin/content/articles/${row.id}`} className="hover:text-[var(--accent)]">
          {row.title}
        </Link>
      )
    },
    {
      key: "slug",
      header: "Slug",
      cell: (row) => <span className="font-mono text-2xs">{row.slug}</span>
    },
    { key: "author", header: "Author", cell: (row) => row.authorName ?? "—" },
    {
      key: "state",
      header: "State",
      cell: (row) => (
        <Badge tone={row.state === "published" ? "positive" : "caution"}>{row.state}</Badge>
      )
    },
    {
      key: "published",
      header: "Published",
      cell: (row) => (row.publishedAt ? formatDate(row.publishedAt, LOCALE) : "—")
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl tracking-tightest">Journal</h1>
        <Button asChild size="sm">
          <Link href="/admin/content/articles/new">New article</Link>
        </Button>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No articles yet" />}
      />
    </div>
  );
}
