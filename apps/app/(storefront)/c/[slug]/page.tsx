import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  attributeDefinitions,
  facetsFor,
  findLandingPage,
  listBrands,
  listProducts,
  parseFilterSelection,
  type FilterSelection
} from "@/modules/catalog";
import { FilterPanel, ProductCard } from "@/modules/catalog/ui";
import { pageRequest } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, plural } from "@/i18n";
import { EmptyState, Pagination } from "@/ui";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const landing = await findLandingPage(slug, LOCALE);
  if (!landing) return {};
  return {
    title: landing.seoTitle ?? landing.heading,
    description: landing.seoDescription ?? landing.intro,
    alternates: { canonical: `/c/${landing.slug}` }
  };
}

/**
 * A promoted filter combination with its own indexable URL and copy. The same
 * selection reached through the query string stays under noindex.
 */
export default async function LandingPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const landing = await findLandingPage(slug, LOCALE);
  if (!landing) notFound();

  const copy = dictionary(LOCALE);
  const definitions = await attributeDefinitions(LOCALE, landing.categoryId);
  const knownKeys = new Set(definitions.map((definition) => definition.key));

  const stored = new URLSearchParams();
  for (const [key, value] of Object.entries(landing.filter)) {
    if (Array.isArray(value)) stored.set(key, value.join(","));
    else stored.set(key, String(value));
  }

  const selection: FilterSelection = {
    ...parseFilterSelection(stored, knownKeys),
    categoryId: landing.categoryId
  };

  const { page: pageParam } = await searchParams;
  const request = pageRequest(Number(pageParam ?? 1));
  const [products, facets, brands] = await Promise.all([
    listProducts(selection, LOCALE, request),
    facetsFor(selection, LOCALE, definitions),
    listBrands()
  ]);

  const basePath = `/catalog/${landing.categorySlug}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-2xs text-[var(--content-subtle)]">
        <Link href="/catalog" className="hover:text-[var(--content)]">
          {copy.catalog.title}
        </Link>
        {" / "}
        <Link href={basePath} className="hover:text-[var(--content)]">
          {landing.categorySlug}
        </Link>
      </nav>

      <header className="mb-10 max-w-2xl">
        <h1 className="text-3xl tracking-tightest sm:text-4xl">{landing.heading}</h1>
        {landing.intro ? (
          <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">{landing.intro}</p>
        ) : null}
      </header>

      <div className="grid gap-10 lg:grid-cols-[16rem_1fr]">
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

        <div>
          <p className="mb-6 border-b border-[var(--line)] pb-4 text-sm text-[var(--content-muted)] tabular-nums">
            {plural(copy.catalog.resultCount, products.total, LOCALE)}
          </p>

          {products.items.length === 0 ? (
            <EmptyState title={copy.catalog.noResults} description={copy.catalog.noResultsBody} />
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
                  hrefFor={(target) => `/c/${landing.slug}?page=${target}`}
                />
              </div>
            </>
          )}

          {landing.body ? (
            <section className="prose-measure mt-16 border-t border-[var(--line)] pt-8 whitespace-pre-line text-sm text-[var(--content-muted)]">
              {landing.body}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
