import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  attributeDefinitions,
  facetsFor,
  findCategoryBySlug,
  listBrands,
  listProducts,
  navigationTree,
  parseFilterSelection,
  SORT_KEYS,
  toSearchParams,
  trailTo,
  type FilterSelection
} from "@/modules/catalog";
import { CategoryTree, FilterPanel, ProductCard } from "@/modules/catalog/ui";
import { pageRequest } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, interpolate, plural } from "@/i18n";
import { EmptyState, Pagination } from "@/ui";

interface PageProps {
  params: Promise<{ category?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function toParams(raw: Record<string, string | string[] | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (Array.isArray(value)) value.forEach((entry) => params.append(key, entry));
    else if (value !== undefined) params.set(key, value);
  }
  return params;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { category } = await params;
  const slug = category?.at(-1);
  const node = slug ? await findCategoryBySlug(slug, LOCALE) : undefined;
  const copy = dictionary(LOCALE);
  const filtered = toParams(await searchParams).size > 0;

  return {
    title: node?.seoTitle ?? node?.name ?? copy.catalog.title,
    description: node?.seoDescription ?? node?.description ?? copy.common.tagline,
    // Only clean category URLs are indexable; filter permutations are not.
    robots: filtered ? { index: false, follow: true } : undefined
  };
}

export default async function CatalogPage({ params, searchParams }: PageProps) {
  const copy = dictionary(LOCALE);
  const { category } = await params;
  const slug = category?.at(-1);
  const node = slug ? await findCategoryBySlug(slug, LOCALE) : undefined;
  if (slug && !node) notFound();

  const definitions = await attributeDefinitions(LOCALE, node?.id);
  const knownKeys = new Set(definitions.map((definition) => definition.key));
  const raw = toParams(await searchParams);

  const selection: FilterSelection = {
    ...parseFilterSelection(raw, knownKeys),
    ...(node ? { categoryId: node.id } : {})
  };

  const request = pageRequest(Number(raw.get("page") ?? 1));
  const [products, facets, brands, tree] = await Promise.all([
    listProducts(selection, LOCALE, request),
    facetsFor(selection, LOCALE, definitions),
    listBrands(),
    navigationTree(LOCALE, slug)
  ]);
  const trail = trailTo(tree, slug);

  const basePath = node ? `/catalog/${node.slug}` : "/catalog";
  const hrefWith = (overrides: Partial<FilterSelection>, page?: number): string => {
    const query = toSearchParams({ ...selection, ...overrides });
    if (page && page > 1) query.set("page", String(page));
    const encoded = query.toString();
    return encoded ? `${basePath}?${encoded}` : basePath;
  };

  const sortLabels: Record<(typeof SORT_KEYS)[number], string> = {
    relevance: copy.catalog.sortRelevance,
    price_asc: copy.catalog.sortPriceAsc,
    price_desc: copy.catalog.sortPriceDesc,
    newest: copy.catalog.sortNewest,
    name: copy.catalog.sortName
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-2xs text-[var(--content-subtle)]">
        <Link href="/catalog" className="hover:text-[var(--content)]">
          {copy.catalog.title}
        </Link>
        {/* The whole ancestry, so a deep category is reachable one level up. */}
        {trail.map((ancestor, index) => (
          <span key={ancestor.id}>
            {" / "}
            {index === trail.length - 1 ? (
              <span className="text-[var(--content-muted)]">{ancestor.name}</span>
            ) : (
              <Link href={`/catalog/${ancestor.slug}`} className="hover:text-[var(--content)]">
                {ancestor.name}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <header className="mb-10 max-w-2xl">
        <h1 className="text-3xl tracking-tightest sm:text-4xl">
          {node?.name ?? copy.catalog.title}
        </h1>
        {node?.description ? (
          <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">
            {node.description}
          </p>
        ) : null}
        {/* The query is what the shopper is looking at, so it is stated on the
            page and not only in the URL. */}
        {selection.query ? (
          <p className="mt-3 text-sm text-[var(--content-muted)]">
            {interpolate(copy.catalog.searchResults, { query: selection.query })}
          </p>
        ) : null}
      </header>

      <div className="grid gap-10 lg:grid-cols-[16rem_1fr]">
        <div className="flex flex-col gap-8">
          <CategoryTree
            nodes={tree}
            activeSlug={slug}
            rootIsActive={!slug}
            labels={{ categories: copy.nav.categories, all: copy.nav.allProducts }}
          />
          <FilterPanel
            basePath={basePath}
            selection={selection}
            facets={facets}
            brands={brands}
            labels={{
              filters: copy.catalog.filters,
              brand: copy.catalog.brand,
              priceRange: copy.catalog.priceRange,
              availability: copy.catalog.availability,
              inStock: copy.catalog.inStock,
              clearFilters: copy.catalog.clearFilters,
              from: copy.common.from,
              to: copy.common.to,
              apply: copy.common.apply
            }}
          />
        </div>

        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
            <p className="text-sm text-[var(--content-muted)] tabular-nums">
              {plural(copy.catalog.resultCount, products.total, LOCALE)}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
                {copy.catalog.sort}
              </span>
              {SORT_KEYS.map((key) => (
                <Link
                  key={key}
                  href={hrefWith({ sort: key })}
                  aria-current={selection.sort === key ? "true" : undefined}
                  className={
                    selection.sort === key
                      ? "text-2xs text-[var(--content)] underline underline-offset-4"
                      : "text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
                  }
                >
                  {sortLabels[key]}
                </Link>
              ))}
            </div>
          </div>

          {products.items.length === 0 ? (
            <EmptyState
              title={copy.catalog.noResults}
              description={copy.catalog.noResultsBody}
              action={
                <Link
                  href={basePath}
                  className="text-sm underline underline-offset-4 hover:text-[var(--accent)]"
                >
                  {copy.catalog.clearFilters}
                </Link>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3">
                {products.items.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    locale={LOCALE}
                    labels={{
                      inStock: copy.catalog.inStock,
                      outOfStock: copy.catalog.outOfStock,
                      favorite: copy.saved.addToFavorites,
                      compare: copy.saved.addToCompare
                    }}
                    quickView={{
                      trigger: copy.catalog.quickView,
                      description: copy.catalog.quickViewDescription,
                      inStock: copy.catalog.inStock,
                      lowStock: copy.catalog.lowStock,
                      lastOne: copy.catalog.lastOne,
                      outOfStock: copy.catalog.outOfStock,
                      options: copy.product.options,
                      addToCart: copy.product.addToCart,
                      addedToCart: copy.product.addedToCart,
                      fullDetails: copy.catalog.fullDetails,
                      loading: copy.common.loading
                    }}
                  />
                ))}
              </div>
              <div className="mt-14">
                <Pagination
                  page={products.page}
                  pageCount={products.pageCount}
                  hrefFor={(target) => hrefWith({}, target)}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
