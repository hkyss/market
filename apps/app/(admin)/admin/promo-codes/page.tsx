import { adminPromoCodes, togglePromoCodeAction, type PromoCodeRow } from "@/modules/admin";
import { formatMoney } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/ui";

export default async function AdminPromoCodesPage() {
  const copy = dictionary(LOCALE);
  const rows = await adminPromoCodes();

  const columns: Column<PromoCodeRow>[] = [
    {
      key: "code",
      header: "Code",
      cell: (row) => <span className="font-mono text-2xs">{row.code}</span>
    },
    {
      key: "discount",
      header: "Discount",
      cell: (row) =>
        row.discountKind === "percentage"
          ? `${row.discountValue}%`
          : formatMoney({ amountMinor: row.discountValue, currency: "USD" }, LOCALE)
    },
    {
      key: "minimum",
      header: "Minimum order",
      cell: (row) => (row.minimumOrder ? formatMoney(row.minimumOrder, LOCALE) : "—")
    },
    {
      key: "used",
      header: "Used",
      align: "end",
      cell: (row) => (
        <span className="tabular-nums">
          {row.redemptionCount}
          {row.maxRedemptions ? ` / ${row.maxRedemptions}` : ""}
        </span>
      )
    },
    {
      key: "ends",
      header: "Ends",
      cell: (row) => (row.endsAt ? formatDate(row.endsAt, LOCALE) : "—")
    },
    {
      key: "active",
      header: "",
      align: "end",
      cell: (row) => (
        <form action={togglePromoCodeAction} className="flex items-center justify-end gap-2">
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="isActive" value={String(!row.isActive)} />
          <Badge tone={row.isActive ? "positive" : "neutral"}>
            {row.isActive ? "active" : "off"}
          </Badge>
          <Button type="submit" size="sm" variant="outline">
            {row.isActive ? "Disable" : "Enable"}
          </Button>
        </form>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl tracking-tightest">Promo codes</h1>
        <p className="mt-1 text-sm text-[var(--content-muted)]">
          Applied after any automatic promotion and after the loyalty tier discount.
        </p>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No promo codes" />}
      />
      <p className="text-2xs text-[var(--content-subtle)]">
        {copy.admin.promotions}: {rows.length}
      </p>
    </div>
  );
}
