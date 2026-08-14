import { ProductCard } from "./product-card";
import type { ProductCard as ProductCardModel } from "../domain/product";

export interface RecommendationsProps {
  heading: string;
  products: readonly ProductCardModel[];
  locale: string;
  labels: { inStock: string; outOfStock: string; favorite: string; compare: string };
}

/** A server component: the list is known while the page renders. */
export function Recommendations({ heading, products, locale, labels }: RecommendationsProps) {
  if (products.length === 0) return null;

  return (
    <section className="mt-20">
      <h2 className="mb-6 text-lg tracking-tightest">{heading}</h2>
      <ul className="grid grid-cols-2 gap-6 md:grid-cols-4">
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} locale={locale} labels={labels} />
          </li>
        ))}
      </ul>
    </section>
  );
}
