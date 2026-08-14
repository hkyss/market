import type { Metadata } from "next";
import { FavoritesView } from "@/modules/catalog/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";

export const metadata: Metadata = {
  title: dictionary(LOCALE).common.favorites,
  robots: { index: false, follow: true }
};

export default function FavoritesPage() {
  const copy = dictionary(LOCALE);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="mb-10 text-3xl tracking-tightest">{copy.common.favorites}</h1>
      <FavoritesView
        locale={LOCALE}
        labels={{
          empty: copy.saved.favoritesEmpty,
          emptyBody: copy.saved.favoritesEmptyBody,
          browse: copy.home.browseCatalog,
          inStock: copy.catalog.inStock,
          outOfStock: copy.catalog.outOfStock,
          favorite: copy.saved.addToFavorites,
          compare: copy.saved.addToCompare
        }}
      />
    </div>
  );
}
