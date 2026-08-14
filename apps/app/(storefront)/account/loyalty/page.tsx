import { currentCustomer } from "@/modules/identity";
import { ledgerFor, listTiers, pointsBalance, tierRuleFor } from "@/modules/loyalty";
import { formatMoney, money, systemClock } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge, Card, DataTable, EmptyState, type Column } from "@/ui";
import type { LedgerRow } from "@/modules/loyalty";

export default async function AccountLoyaltyPage() {
  const copy = dictionary(LOCALE);
  const customer = await currentCustomer();
  if (!customer) return null;

  const [balance, tier, tiers, ledger] = await Promise.all([
    pointsBalance(customer.id, systemClock.now()),
    tierRuleFor(customer.id),
    listTiers(),
    ledgerFor(customer.id)
  ]);

  const columns: Column<LedgerRow>[] = [
    { key: "date", header: "Date", cell: (row) => formatDate(row.createdAt, LOCALE) },
    { key: "reason", header: "Reason", cell: (row) => row.reason },
    { key: "kind", header: "Type", cell: (row) => <Badge>{row.kind}</Badge> },
    {
      key: "points",
      header: "Points",
      align: "end",
      cell: (row) => (
        <span className={`tabular-nums ${row.points < 0 ? "text-[var(--content-muted)]" : ""}`}>
          {row.points > 0 ? `+${row.points}` : row.points}
        </span>
      )
    }
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {copy.account.pointsBalance}
          </p>
          <p className="mt-2 text-3xl tabular-nums">{balance}</p>
        </Card>
        <Card>
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {copy.account.tier}
          </p>
          <p className="mt-2 text-3xl">{tier?.name ?? "Bronze"}</p>
        </Card>
      </div>

      <section>
        <h2 className="mb-4 text-lg tracking-tightest">Tiers</h2>
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
          {tiers.map((entry) => (
            <li key={entry.code} className="flex items-center gap-4 py-3">
              <span className={entry.code === tier?.code ? "font-medium" : undefined}>
                {entry.name}
              </span>
              <span className="text-[var(--content-muted)]">
                from {formatMoney(money(entry.thresholdMinor), LOCALE)}
              </span>
              <span className="ml-auto tabular-nums text-[var(--content-muted)]">
                {entry.discountPercent}% · {entry.earnRateBasisPoints / 100}× points
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 text-lg tracking-tightest">Ledger</h2>
        <DataTable
          columns={columns}
          rows={ledger}
          rowKey={(row) => row.id}
          empty={<EmptyState title="No points activity yet" />}
        />
      </section>
    </div>
  );
}
