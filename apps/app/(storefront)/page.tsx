import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EMPTY_SELECTION, listProducts, rootCategories } from "@/modules/catalog";
import { ProductCard } from "@/modules/catalog/ui";
import { pageRequest } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Button } from "@/ui";

export default async function HomePage() {
  const copy = dictionary(LOCALE);
  const [featured, newest, roots] = await Promise.all([
    listProducts({ ...EMPTY_SELECTION }, LOCALE, pageRequest(1, 4)),
    listProducts({ ...EMPTY_SELECTION, sort: "newest" }, LOCALE, pageRequest(1, 8)),
    rootCategories(LOCALE, 8)
  ]);

  const labels = {
    inStock: copy.catalog.inStock,
    outOfStock: copy.catalog.outOfStock,
    favorite: copy.saved.addToFavorites,
    compare: copy.saved.addToCompare
  };

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 lg:px-8 lg:pt-28">
        <div className="max-w-2xl">
          <h1 className="text-4xl leading-[1.05] tracking-tightest sm:text-5xl lg:text-6xl">
            {copy.home.heroTitle}
          </h1>
          <p className="prose-measure mt-6 text-base text-[var(--content-muted)]">
            {copy.home.heroBody}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/catalog">
                {copy.home.browseCatalog}
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/promotions">{copy.nav.promotions}</Link>
            </Button>
          </div>
        </div>
      </section>

      <Section title={copy.home.shopByCategory}>
        <div className="grid gap-px overflow-hidden rounded-lg bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
          {roots.map((node) => (
            <Link
              key={node.id}
              href={`/catalog/${node.slug}`}
              className="group flex flex-col justify-between gap-8 bg-[var(--surface-raised)] p-6 transition-colors hover:bg-[var(--surface-sunken)]"
            >
              <div>
                <h3 className="text-base tracking-tightest">{node.name}</h3>
                {node.description ? (
                  <p className="mt-2 text-sm text-[var(--content-muted)]">{node.description}</p>
                ) : null}
              </div>
              <span className="flex items-center gap-1 text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
                {node.childCount} sections
                <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </Section>

      <Section title={copy.home.featured} href="/catalog">
        <ProductGrid>
          {featured.items.map((product) => (
            <ProductCard key={product.id} product={product} locale={LOCALE} labels={labels} />
          ))}
        </ProductGrid>
      </Section>

      <Section title={copy.home.newArrivals} href="/catalog?sort=newest">
        <ProductGrid>
          {newest.items.map((product) => (
            <ProductCard key={product.id} product={product} locale={LOCALE} labels={labels} />
          ))}
        </ProductGrid>
      </Section>
    </>
  );
}

function Section({
  title,
  href,
  children
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="text-lg tracking-tightest">{title}</h2>
        {href ? (
          <Link
            href={href}
            className="text-2xs uppercase tracking-wide text-[var(--content-muted)] hover:text-[var(--accent)]"
          >
            View all
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function ProductGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
      {children}
    </div>
  );
}
