"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { ComparisonRow, ProductCard } from "../domain/product";
import { formatMoney } from "@/modules/shared/domain";
import { Badge, Button, EmptyState, Skeleton } from "@/ui";
import { comparisonAction } from "../application/saved-queries";
import { useSaved } from "@/modules/saved/ui";

export interface ComparisonViewProps {
  locale: string;
  labels: {
    empty: string;
    emptyBody: string;
    browse: string;
    remove: string;
    inStock: string;
    outOfStock: string;
    identicalNote: string;
  };
}

export function ComparisonView({ locale, labels }: ComparisonViewProps) {
  const saved = useSaved();
  const ids = saved.ids.compare;
  const [data, setData] = useState<{ products: ProductCard[]; rows: ComparisonRow[] }>();

  useEffect(() => {
    let cancelled = false;
    void comparisonAction(ids).then((result) => {
      if (!cancelled) setData(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  if (data === undefined && ids.length > 0) return <Skeleton className="h-64 w-full" />;

  if (!data || data.products.length === 0) {
    return (
      <EmptyState
        title={labels.empty}
        description={labels.emptyBody}
        action={
          <Button asChild>
            <Link href="/catalog">{labels.browse}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead>
          <tr>
            <th scope="row" className="w-40" />
            {data.products.map((product) => (
              <th key={product.id} scope="col" className="min-w-48 p-3 text-left align-top">
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/product/${product.slug}`}
                      className="font-medium leading-snug hover:text-[var(--accent)]"
                    >
                      {product.name}
                    </Link>
                    <button
                      type="button"
                      aria-label={labels.remove}
                      onClick={() => saved.toggle("compare", product.id)}
                      className="shrink-0 rounded-sm p-1 text-[var(--content-subtle)] hover:bg-[var(--surface-sunken)]"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  {product.brandName ? (
                    <span className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
                      {product.brandName}
                    </span>
                  ) : null}
                  <span className="tabular-nums">
                    {product.price ? formatMoney(product.price, locale) : "—"}
                  </span>
                  <Badge tone={product.inStock ? "positive" : "neutral"} className="w-fit">
                    {product.inStock ? labels.inStock : labels.outOfStock}
                  </Badge>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.length === 0 ? (
            <tr>
              <td colSpan={data.products.length + 1} className="p-6 text-[var(--content-muted)]">
                {labels.identicalNote}
              </td>
            </tr>
          ) : (
            data.rows.map((row) => (
              <tr key={row.key} className="border-t border-[var(--line)]">
                <th
                  scope="row"
                  className="p-3 text-left align-top text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]"
                >
                  {row.label}
                </th>
                {row.values.map((value: string | undefined, index: number) => (
                  <td key={index} className="p-3 align-top">
                    {value ?? "—"}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
