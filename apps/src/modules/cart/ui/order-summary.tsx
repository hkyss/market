import { formatMoney } from "@/modules/shared/domain";
import type { PricedBasket } from "@/modules/pricing";
import { Separator } from "@/ui";

export interface OrderSummaryPanelProps {
  basket: PricedBasket;
  locale: string;
  labels: { subtotal: string; shipping: string; total: string };
}

/** Renders the adjustment rows the pipeline produced, in the order it produced them. */
export function OrderSummaryPanel({ basket, locale, labels }: OrderSummaryPanelProps) {
  return (
    <dl className="text-sm">
      <Row label={labels.subtotal} value={formatMoney(basket.subtotal, locale)} />
      {basket.adjustments
        .filter((adjustment) => adjustment.kind !== "shipping")
        .map((adjustment, index) => (
          <Row
            key={`${adjustment.kind}-${index}`}
            label={adjustment.label}
            value={formatMoney(adjustment.amount, locale)}
            muted
          />
        ))}
      <Row
        label={labels.shipping}
        value={
          basket.shippingTotal.amountMinor === 0 ? "—" : formatMoney(basket.shippingTotal, locale)
        }
        muted
      />
      <Separator className="my-2" />
      <div className="flex items-baseline justify-between py-1">
        <dt className="font-medium">{labels.total}</dt>
        <dd className="text-lg tabular-nums">{formatMoney(basket.total, locale)}</dd>
      </div>
    </dl>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className={muted ? "text-[var(--content-muted)]" : undefined}>{label}</dt>
      <dd className={`tabular-nums ${muted ? "text-[var(--content-muted)]" : ""}`}>{value}</dd>
    </div>
  );
}
