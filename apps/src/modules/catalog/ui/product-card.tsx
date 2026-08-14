import Link from "next/link";
import { formatMoney } from "@/modules/shared/domain";
import { SaveToggle } from "@/modules/saved/ui";
import { Badge } from "@/ui";
import { QuickView, type QuickViewLabels } from "./quick-view";
import type { ProductCard as ProductCardModel } from "../domain/product";

export interface ProductCardProps {
  product: ProductCardModel;
  locale: string;
  labels: { inStock: string; outOfStock: string; favorite: string; compare: string };
  /** Omitted where a quick view makes no sense, such as inside the comparison table. */
  quickView?: QuickViewLabels;
}

export function ProductCard({ product, locale, labels, quickView }: ProductCardProps) {
  const image = product.imageUrl;
  const discounted =
    product.compareAtPrice && product.price
      ? product.compareAtPrice.amountMinor > product.price.amountMinor
      : false;

  return (
    <article className="group relative flex flex-col">
      <Link
        href={`/product/${product.slug}`}
        className="relative mb-3 flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg bg-[var(--surface-sunken)]"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            className="size-full object-cover transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-[1.03]"
          />
        ) : (
          <span
            aria-hidden
            className="font-mono text-2xs uppercase tracking-widest text-[var(--content-subtle)]"
          >
            {product.brandName ?? "Resonant"}
          </span>
        )}
        {discounted ? (
          <Badge tone="accent" className="absolute left-3 top-3">
            Sale
          </Badge>
        ) : null}
        {!product.inStock ? (
          <Badge tone="neutral" className="absolute bottom-3 left-3">
            {labels.outOfStock}
          </Badge>
        ) : null}
      </Link>

      <div className="pointer-events-none absolute right-2 top-2 flex flex-col gap-1.5">
        {quickView ? (
          <span className="pointer-events-auto">
            <QuickView slug={product.slug} locale={locale} labels={quickView} />
          </span>
        ) : null}
        <span className="pointer-events-auto">
          <SaveToggle
            productId={product.id}
            list="favorites"
            labels={{
              add: labels.favorite,
              remove: labels.favorite,
              limit: labels.favorite
            }}
          />
        </span>
        <span className="pointer-events-auto">
          <SaveToggle
            productId={product.id}
            list="compare"
            labels={{ add: labels.compare, remove: labels.compare, limit: labels.compare }}
          />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-1">
        {product.brandName ? (
          <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
            {product.brandName}
          </p>
        ) : null}
        <h3 className="text-sm leading-snug">
          <Link href={`/product/${product.slug}`} className="hover:text-[var(--accent)]">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex items-baseline gap-2 pt-2">
          {product.price ? (
            <span className="text-sm font-medium tabular-nums">
              {formatMoney(product.price, locale)}
            </span>
          ) : null}
          {discounted && product.compareAtPrice ? (
            <span className="text-2xs text-[var(--content-subtle)] line-through tabular-nums">
              {formatMoney(product.compareAtPrice, locale)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
