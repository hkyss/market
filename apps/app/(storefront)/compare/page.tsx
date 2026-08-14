import type { Metadata } from "next";
import { ComparisonView } from "@/modules/catalog/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary, interpolate } from "@/i18n";
import { LIST_LIMITS } from "@/modules/saved";

export const metadata: Metadata = {
  title: dictionary(LOCALE).common.compare,
  robots: { index: false, follow: true }
};

export default function ComparePage() {
  const copy = dictionary(LOCALE);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl tracking-tightest">{copy.common.compare}</h1>
      <p className="mb-10 mt-2 text-sm text-[var(--content-muted)]">
        {interpolate(copy.saved.compareHint, { count: LIST_LIMITS.compare })}
      </p>
      <ComparisonView
        locale={LOCALE}
        labels={{
          empty: copy.saved.compareEmpty,
          emptyBody: copy.saved.compareEmptyBody,
          browse: copy.home.browseCatalog,
          remove: copy.common.remove,
          inStock: copy.catalog.inStock,
          outOfStock: copy.catalog.outOfStock,
          identicalNote: copy.saved.compareIdentical
        }}
      />
    </div>
  );
}
