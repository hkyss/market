"use client";

import { useState, type ReactNode } from "react";
import { formatMoney } from "@/modules/shared/domain";
import { AddToCart } from "@/modules/cart/ui";
import { BackInStockDialog, type BackInStockLabels } from "@/modules/forms/ui";
import { Badge, RadioGroup, RadioGroupItem } from "@/ui";
import type { VariantView } from "../domain/product";

export interface BuyBoxProps {
  variants: readonly VariantView[];
  locale: string;
  labels: {
    options: string;
    addToCart: string;
    addedToCart: string;
    inStock: string;
    outOfStock: string;
    notify: BackInStockLabels;
  };
  /** Actions that sit beside the add button but do not depend on the variant. */
  children?: ReactNode;
}

const OPTIONS_LABEL_ID = "variant-options";

/** The radio itself has no text of its own, so it carries the row's wording. */
function optionLabel(variant: VariantView): string {
  return [variant.sku, ...Object.values(variant.options)].join(" ");
}

/**
 * Price, availability and the add button all read the same selection, so the
 * page cannot advertise one variant and basket another. A product with a
 * single variant shows no chooser and adds that variant.
 */
export function BuyBox({ variants, locale, labels, children }: BuyBoxProps) {
  const [selectedId, setSelectedId] = useState(variants[0]?.id);
  const selected = variants.find((variant) => variant.id === selectedId) ?? variants[0];
  if (!selected) return null;

  const inStock = selected.stockQuantity > 0;

  return (
    <>
      <p className="mt-8 flex items-baseline gap-3">
        <span className="text-2xl tabular-nums">{formatMoney(selected.price, locale)}</span>
        {selected.compareAtPrice ? (
          <span className="text-sm text-[var(--content-subtle)] line-through tabular-nums">
            {formatMoney(selected.compareAtPrice, locale)}
          </span>
        ) : null}
        <Badge tone={inStock ? "positive" : "neutral"}>
          {inStock ? labels.inStock : labels.outOfStock}
        </Badge>
      </p>

      {variants.length > 1 ? (
        <div className="mt-8">
          <p
            id={OPTIONS_LABEL_ID}
            className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]"
          >
            {labels.options}
          </p>
          <RadioGroup
            value={selected.id}
            onValueChange={setSelectedId}
            aria-labelledby={OPTIONS_LABEL_ID}
            className="flex flex-col gap-2"
          >
            {variants.map((variant) => (
              <label
                key={variant.id}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-md border px-3 py-2 text-sm ${
                  variant.id === selected.id
                    ? "border-[var(--accent)]"
                    : "border-[var(--line)] hover:border-[var(--line-strong)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <RadioGroupItem value={variant.id} aria-label={optionLabel(variant)} />
                  <span className="font-mono text-2xs text-[var(--content-subtle)]">
                    {variant.sku}
                  </span>
                  {Object.entries(variant.options).map(([key, value]) => (
                    <span key={key}>{value}</span>
                  ))}
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular-nums">{formatMoney(variant.price, locale)}</span>
                  <Badge tone={variant.stockQuantity > 0 ? "positive" : "neutral"}>
                    {variant.stockQuantity > 0 ? `${variant.stockQuantity}` : labels.outOfStock}
                  </Badge>
                </span>
              </label>
            ))}
          </RadioGroup>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap items-start gap-3">
        {inStock ? (
          <AddToCart
            variantId={selected.id}
            labels={{
              add: labels.addToCart,
              added: labels.addedToCart,
              unavailable: labels.outOfStock
            }}
          />
        ) : (
          <BackInStockDialog variantSku={selected.sku} labels={labels.notify} />
        )}
        {children}
      </div>
    </>
  );
}
