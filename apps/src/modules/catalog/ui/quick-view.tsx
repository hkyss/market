"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { formatMoney, variantChannel } from "@/modules/shared/domain";
import { AddToCart } from "@/modules/cart/ui";
import { useChannels } from "@/modules/realtime/ui";
import { Badge, Dialog, DialogContent, DialogTrigger, RadioGroup, RadioGroupItem } from "@/ui";
import { quickViewAction, type QuickViewProduct } from "../application/quick-view";
import { availabilityOf, isPurchasable, type Availability } from "../domain/availability";

export interface QuickViewLabels {
  readonly trigger: string;
  readonly inStock: string;
  readonly lowStock: string;
  readonly lastOne: string;
  readonly outOfStock: string;
  readonly options: string;
  readonly addToCart: string;
  readonly addedToCart: string;
  readonly fullDetails: string;
  readonly loading: string;
  /** Announced to a screen reader instead of echoing the title back at it. */
  readonly description: string;
}

export interface QuickViewProps {
  slug: string;
  locale: string;
  labels: QuickViewLabels;
}

function availabilityLabel(availability: Availability, labels: QuickViewLabels): string {
  switch (availability.state) {
    case "in_stock":
      return labels.inStock;
    case "low_stock":
      return availability.remaining === 1
        ? labels.lastOne
        : labels.lowStock.replace("{count}", String(availability.remaining));
    case "out_of_stock":
      return labels.outOfStock;
  }
}

/**
 * A decision without a page load. It carries price, availability and the few
 * specifications that usually settle a choice; description and reviews stay on
 * the product page, which is one link away.
 *
 * The product is fetched when the dialog opens rather than with the listing:
 * a catalogue page of twenty-four cards should not pay for twenty-four
 * detail queries nobody asked for.
 */
export function QuickView({ slug, locale, labels }: QuickViewProps) {
  const [product, setProduct] = useState<QuickViewProduct | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [live, setLive] = useState<Record<string, Availability>>({});

  useChannels(
    (product?.variants ?? []).map((variant) => variantChannel(variant.id)),
    (event) => {
      if (event.name !== "stock.changed" || !product) return;
      setLive((current) => ({
        ...current,
        [event.payload.variantId]: availabilityOf(
          event.payload.available,
          product.lowStockThreshold
        )
      }));
    }
  );

  const load = async (): Promise<void> => {
    if (product || loading) return;
    setLoading(true);
    const found = await quickViewAction(slug);
    setProduct(found);
    setSelectedId(found?.variants[0]?.id);
    setLoading(false);
  };

  const selected = product?.variants.find((variant) => variant.id === selectedId);
  const availability = selected ? (live[selected.id] ?? selected.availability) : undefined;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={labels.trigger}
          title={labels.trigger}
          onClick={() => void load()}
          className="flex size-8 items-center justify-center rounded-md bg-[var(--surface)]/90 text-[var(--content-muted)] shadow-sm backdrop-blur hover:text-[var(--content)]"
        >
          <Eye className="size-4" />
        </button>
      </DialogTrigger>

      <DialogContent
        title={product?.name ?? labels.trigger}
        {...(product ? { description: labels.description } : {})}
      >
        {!product ? (
          <p className="text-sm text-[var(--content-muted)]">{labels.loading}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {product.imageUrl ? (
              <div className="aspect-4/3 overflow-hidden rounded-md bg-[var(--surface-sunken)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={product.imageUrl} alt={product.name} className="size-full object-cover" />
              </div>
            ) : null}

            {product.brandName ? (
              <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
                {product.brandName}
              </p>
            ) : null}

            {product.summary ? (
              <p className="text-sm text-[var(--content-muted)]">{product.summary}</p>
            ) : null}

            {selected && availability ? (
              <p className="flex items-baseline gap-3">
                <span className="text-xl tabular-nums">{formatMoney(selected.price, locale)}</span>
                {selected.compareAtPrice ? (
                  <span className="text-sm text-[var(--content-subtle)] line-through tabular-nums">
                    {formatMoney(selected.compareAtPrice, locale)}
                  </span>
                ) : null}
                <Badge
                  tone={
                    availability.state === "in_stock"
                      ? "positive"
                      : availability.state === "low_stock"
                        ? "caution"
                        : "neutral"
                  }
                  aria-live="polite"
                >
                  {availabilityLabel(availability, labels)}
                </Badge>
              </p>
            ) : null}

            {product.variants.length > 1 && selected ? (
              <RadioGroup
                value={selected.id}
                onValueChange={setSelectedId}
                aria-label={labels.options}
                className="flex flex-col gap-1.5"
              >
                {product.variants.map((variant) => (
                  <label
                    key={variant.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-1.5 text-sm ${
                      variant.id === selected.id
                        ? "border-[var(--accent)]"
                        : "border-[var(--line)] hover:border-[var(--line-strong)]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <RadioGroupItem
                        value={variant.id}
                        aria-label={[variant.sku, ...Object.values(variant.options)].join(" ")}
                      />
                      <span className="font-mono text-2xs text-[var(--content-subtle)]">
                        {variant.sku}
                      </span>
                      {Object.entries(variant.options).map(([key, value]) => (
                        <span key={key}>{value}</span>
                      ))}
                    </span>
                    <span className="tabular-nums">{formatMoney(variant.price, locale)}</span>
                  </label>
                ))}
              </RadioGroup>
            ) : null}

            {product.specifications.length > 0 ? (
              <dl className="text-sm">
                {product.specifications.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex justify-between gap-6 border-t border-[var(--line)] py-1.5 first:border-t-0"
                  >
                    <dt className="text-[var(--content-muted)]">{entry.label}</dt>
                    <dd className="text-right">{entry.displayValue}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              {selected && availability && isPurchasable(availability) ? (
                <AddToCart
                  variantId={selected.id}
                  labels={{
                    add: labels.addToCart,
                    added: labels.addedToCart,
                    unavailable: labels.outOfStock
                  }}
                />
              ) : null}
              <Link
                href={`/product/${product.slug}`}
                className="text-sm underline underline-offset-4 hover:text-[var(--accent)]"
              >
                {labels.fullDetails}
              </Link>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
