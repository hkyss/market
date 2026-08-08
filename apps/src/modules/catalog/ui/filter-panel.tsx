import Link from "next/link";
import { Badge } from "@/ui";
import {
  isFiltered,
  toSearchParams,
  toggleAttributeValue,
  toggleBrand,
  type FilterSelection
} from "../domain/filter";
import type { Facet } from "../domain/product";

export interface FilterPanelProps {
  basePath: string;
  selection: FilterSelection;
  facets: readonly Facet[];
  brands: readonly { id: string; name: string }[];
  labels: {
    filters: string;
    brand: string;
    priceRange: string;
    availability: string;
    inStock: string;
    clearFilters: string;
    from: string;
    to: string;
    apply: string;
  };
}

/**
 * Every control is a link that produces a new URL. The panel needs no client
 * state, works without JavaScript, and each filtered view stays shareable.
 */
export function FilterPanel({ basePath, selection, facets, brands, labels }: FilterPanelProps) {
  const hrefFor = (next: FilterSelection): string => {
    const query = toSearchParams(next).toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  return (
    <aside className="flex flex-col gap-7" aria-label={labels.filters}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          {labels.filters}
        </h2>
        {isFiltered(selection) ? (
          <Link
            href={basePath}
            className="text-2xs text-[var(--content-muted)] underline underline-offset-4 hover:text-[var(--accent)]"
          >
            {labels.clearFilters}
          </Link>
        ) : null}
      </div>

      <FilterGroup title={labels.availability}>
        <FilterLink
          href={hrefFor({ ...selection, inStockOnly: !selection.inStockOnly })}
          selected={selection.inStockOnly}
          label={labels.inStock}
        />
      </FilterGroup>

      <FilterGroup title={labels.priceRange}>
        <form action={basePath} method="get" className="flex items-center gap-2">
          {carriedParams(selection).map(([name, value], index) => (
            <input key={`${name}-${index}`} type="hidden" name={name} value={value} />
          ))}
          <PriceInput name="price_min" placeholder={labels.from} value={selection.priceMinMinor} />
          <span className="text-[var(--content-subtle)]">–</span>
          <PriceInput name="price_max" placeholder={labels.to} value={selection.priceMaxMinor} />
          <button
            type="submit"
            className="h-8 rounded-md border border-[var(--line-strong)] px-2 text-2xs uppercase tracking-wide hover:bg-[var(--surface-sunken)]"
          >
            {labels.apply}
          </button>
        </form>
      </FilterGroup>

      {brands.length > 0 ? (
        <FilterGroup title={labels.brand}>
          {brands.map((brand) => (
            <FilterLink
              key={brand.id}
              href={hrefFor(toggleBrand(selection, brand.id))}
              selected={selection.brandIds.includes(brand.id)}
              label={brand.name}
            />
          ))}
        </FilterGroup>
      ) : null}

      {facets.map((facet) => (
        <FilterGroup key={facet.key} title={facet.label}>
          {facet.widget === "range" && facet.bounds ? (
            <p className="text-2xs text-[var(--content-subtle)]">
              {facet.bounds.min}–{facet.bounds.max}
              {facet.unit ? ` ${facet.unit}` : ""}
            </p>
          ) : (
            facet.values.map((value) => (
              <FilterLink
                key={value.value}
                href={hrefFor(toggleAttributeValue(selection, facet.key, value.value))}
                selected={value.selected}
                label={value.label}
                count={value.count}
                {...(value.hexColor ? { swatch: value.hexColor } : {})}
              />
            ))
          )}
        </FilterGroup>
      ))}
    </aside>
  );
}

/** Keeps the rest of the selection alive when the price form submits. */
function carriedParams(selection: FilterSelection): [string, string][] {
  const params = toSearchParams(selection);
  params.delete("price");
  return [...params.entries()];
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2.5 text-sm font-medium">{title}</h3>
      <div className="flex flex-col gap-1.5">{children}</div>
    </div>
  );
}

function FilterLink({
  href,
  selected,
  label,
  count,
  swatch
}: {
  href: string;
  selected: boolean;
  label: string;
  count?: number;
  swatch?: string;
}) {
  return (
    <Link
      href={href}
      aria-pressed={selected}
      className="group flex items-center gap-2 text-sm text-[var(--content-muted)] hover:text-[var(--content)]"
    >
      <span
        aria-hidden
        className={`flex size-4 shrink-0 items-center justify-center rounded-[3px] border ${
          selected
            ? "border-[var(--accent)] bg-[var(--accent)]"
            : "border-[var(--line-strong)] group-hover:border-[var(--content-muted)]"
        }`}
      >
        {selected ? (
          <svg viewBox="0 0 10 8" className="size-2.5 fill-none stroke-[var(--accent-content)]">
            <path
              d="M1 4l2.5 2.5L9 1"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
      {swatch ? (
        <span
          aria-hidden
          className="size-3.5 shrink-0 rounded-full border border-[var(--line-strong)]"
          style={{ backgroundColor: swatch }}
        />
      ) : null}
      <span className={selected ? "text-[var(--content)]" : undefined}>{label}</span>
      {count !== undefined ? (
        <Badge tone="neutral" className="ml-auto tabular-nums">
          {count}
        </Badge>
      ) : null}
    </Link>
  );
}

function PriceInput({
  name,
  placeholder,
  value
}: {
  name: string;
  placeholder: string;
  value?: number;
}) {
  return (
    <input
      type="number"
      name={name}
      min={0}
      placeholder={placeholder}
      aria-label={placeholder}
      defaultValue={value !== undefined ? Math.round(value / 100) : undefined}
      className="h-8 w-full min-w-0 rounded-md border border-[var(--line-strong)] bg-[var(--surface-raised)] px-2 text-sm tabular-nums"
    />
  );
}
