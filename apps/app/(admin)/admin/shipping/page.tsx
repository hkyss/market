import {
  adminShippingMethods,
  toggleShippingMethodAction,
  type ShippingMethodRow
} from "@/modules/admin";
import { formatMoney, money } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, Button, DataTable, EmptyState, type Column } from "@/ui";

function describeRate(row: ShippingMethodRow): string {
  switch (row.kind) {
    case "flat":
      return formatMoney(money(row.rate.amountMinor ?? 0), LOCALE);
    case "free_over":
      return `Free over ${formatMoney(money(row.rate.thresholdMinor ?? 0), LOCALE)}, otherwise ${formatMoney(money(row.rate.belowMinor ?? 0), LOCALE)}`;
    case "by_weight":
      return `${formatMoney(money(row.rate.baseMinor ?? 0), LOCALE)} + ${formatMoney(money(row.rate.perKilogramMinor ?? 0), LOCALE)}/kg`;
    case "pickup":
      return "No charge";
    default:
      return "—";
  }
}

export default async function AdminShippingPage() {
  const copy = dictionary(LOCALE);
  const rows = await adminShippingMethods(LOCALE);

  const columns: Column<ShippingMethodRow>[] = [
    { key: "zone", header: "Zone", cell: (row) => row.zoneName },
    { key: "countries", header: "Countries", cell: (row) => row.countryCodes.join(", ") },
    { key: "name", header: "Method", cell: (row) => row.name },
    { key: "kind", header: "Rule", cell: (row) => <Badge>{row.kind.replace("_", " ")}</Badge> },
    { key: "rate", header: "Rate", cell: (row) => describeRate(row) },
    {
      key: "active",
      header: "",
      align: "end",
      cell: (row) => (
        <form action={toggleShippingMethodAction} className="flex items-center justify-end gap-2">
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
        <h1 className="text-2xl tracking-tightest">{copy.admin.shipping}</h1>
        <p className="mt-1 text-sm text-[var(--content-muted)]">
          Rates are computed from these rules at checkout; a carrier API would be another
          implementation of the same port.
        </p>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<EmptyState title="No shipping methods configured" />}
      />
    </div>
  );
}
