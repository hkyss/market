import Link from "next/link";
import {
  listSubmissions,
  setSubmissionStatusAction,
  type FormType,
  type SubmissionRow
} from "@/modules/forms";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/ui";

const TYPES: FormType[] = [
  "contact",
  "callback",
  "product_question",
  "back_in_stock",
  "price_drop",
  "trade_in"
];

export default async function AdminSubmissionsPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  const copy = dictionary(LOCALE);
  const params = await searchParams;
  const rows = await listSubmissions(
    params.status as SubmissionRow["status"] | undefined,
    params.type as FormType | undefined
  );

  const columns: Column<SubmissionRow>[] = [
    { key: "type", header: "Form", cell: (row) => <Badge>{row.type.replace("_", " ")}</Badge> },
    { key: "contact", header: "Contact", cell: (row) => row.email ?? row.phone ?? "—" },
    {
      key: "payload",
      header: "Details",
      cell: (row) => (
        <span className="line-clamp-2 max-w-md font-mono text-2xs text-[var(--content-muted)]">
          {Object.entries(row.payload)
            .map(([key, value]) => `${key}: ${String(value)}`)
            .join(" · ")}
        </span>
      )
    },
    { key: "date", header: "Received", cell: (row) => formatDate(row.createdAt, LOCALE) },
    {
      key: "status",
      header: "Status",
      align: "end",
      cell: (row) => (
        <form action={setSubmissionStatusAction} className="flex items-center justify-end gap-2">
          <input type="hidden" name="id" value={row.id} />
          <Badge tone={row.status === "new" ? "caution" : "neutral"}>
            {row.status.replace("_", " ")}
          </Badge>
          {row.status !== "closed" ? (
            <Button
              type="submit"
              name="status"
              value={row.status === "new" ? "in_progress" : "closed"}
              size="sm"
              variant="outline"
            >
              {row.status === "new" ? "Take" : "Close"}
            </Button>
          ) : null}
        </form>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl tracking-tightest">{copy.admin.submissions}</h1>
      <div className="flex flex-wrap gap-3 text-2xs">
        <Link href="/admin/submissions" className="underline underline-offset-4">
          {copy.common.all}
        </Link>
        {TYPES.map((type) => (
          <Link
            key={type}
            href={`/admin/submissions?type=${type}`}
            className="text-[var(--content-muted)] hover:text-[var(--content)]"
          >
            {type.replace("_", " ")}
          </Link>
        ))}
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No submissions yet" />}
      />
    </div>
  );
}
