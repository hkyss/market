import type { Metadata } from "next";
import Link from "next/link";
import { listPromotionPages } from "@/modules/promotion";
import { systemClock } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Card, EmptyState } from "@/ui";

export const metadata: Metadata = {
  title: dictionary(LOCALE).nav.promotions,
  description: "Current reductions. The discount applies in the cart, not on paper."
};

export default async function PromotionsPage() {
  const copy = dictionary(LOCALE);
  const promotions = await listPromotionPages(LOCALE, systemClock.now());

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl tracking-tightest sm:text-4xl">{copy.nav.promotions}</h1>
      <p className="prose-measure mt-3 text-sm text-[var(--content-muted)]">
        Every campaign here is live in the cart right now. When one ends, this page and the price
        change together.
      </p>

      {promotions.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="No campaigns are running" />
        </div>
      ) : (
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {promotions.map((promotion) => (
            <Card key={promotion.id} padding="lg">
              <h2 className="text-xl tracking-tightest">
                <Link href={`/promotions/${promotion.slug}`} className="hover:text-[var(--accent)]">
                  {promotion.name}
                </Link>
              </h2>
              {promotion.summary ? (
                <p className="mt-2 text-sm text-[var(--content-muted)]">{promotion.summary}</p>
              ) : null}
              {promotion.endsAt ? (
                <p className="mt-4 text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
                  Until {formatDate(promotion.endsAt, LOCALE)}
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
