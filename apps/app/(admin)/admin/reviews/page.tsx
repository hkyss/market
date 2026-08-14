import Link from "next/link";
import { listReviews, moderateReviewAction, type ReviewRow } from "@/modules/review";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/ui";

export default async function AdminReviewsPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const copy = dictionary(LOCALE);
  const { status } = await searchParams;
  const rows = await listReviews(LOCALE, status as ReviewRow["status"] | undefined);

  const columns: Column<ReviewRow>[] = [
    {
      key: "product",
      header: "Product",
      cell: (row) => (
        <Link href={`/product/${row.productSlug}`} className="hover:text-[var(--accent)]">
          {row.productName}
        </Link>
      )
    },
    { key: "rating", header: "Rating", align: "end", cell: (row) => `${row.rating}/5` },
    {
      key: "body",
      header: "Review",
      cell: (row) => <span className="line-clamp-2 max-w-md">{row.body}</span>
    },
    { key: "author", header: "Author", cell: (row) => row.customerEmail },
    {
      key: "verified",
      header: "Verified",
      cell: (row) => (row.isVerifiedPurchase ? <Badge tone="positive">purchase</Badge> : "—")
    },
    { key: "date", header: "Date", cell: (row) => formatDate(row.createdAt, LOCALE) },
    {
      key: "actions",
      header: "",
      align: "end",
      cell: (row) =>
        row.status === "pending" ? (
          <div className="flex justify-end gap-2">
            <form action={moderateReviewAction}>
              <input type="hidden" name="reviewId" value={row.id} />
              <input type="hidden" name="status" value="approved" />
              <Button type="submit" size="sm" variant="outline">
                Approve
              </Button>
            </form>
            <form action={moderateReviewAction}>
              <input type="hidden" name="reviewId" value={row.id} />
              <input type="hidden" name="status" value="rejected" />
              <Button type="submit" size="sm" variant="ghost">
                Reject
              </Button>
            </form>
          </div>
        ) : (
          <Badge tone={row.status === "approved" ? "positive" : "critical"}>{row.status}</Badge>
        )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl tracking-tightest">{copy.admin.reviews}</h1>
      <div className="flex gap-3 text-2xs">
        <Link href="/admin/reviews" className="underline underline-offset-4">
          {copy.common.all}
        </Link>
        {(["pending", "approved", "rejected"] as const).map((entry) => (
          <Link
            key={entry}
            href={`/admin/reviews?status=${entry}`}
            className="text-[var(--content-muted)] hover:text-[var(--content)]"
          >
            {entry}
          </Link>
        ))}
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No reviews to moderate" />}
      />
    </div>
  );
}
