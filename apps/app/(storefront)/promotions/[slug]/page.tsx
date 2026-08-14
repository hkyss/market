import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findPromotionPage } from "@/modules/promotion";
import { systemClock } from "@/modules/shared";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { Badge } from "@/ui";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const promotion = await findPromotionPage(slug, LOCALE, systemClock.now());
  if (!promotion) return {};
  return {
    title: promotion.seoTitle ?? promotion.name,
    description: promotion.seoDescription ?? promotion.summary,
    alternates: { canonical: `/promotions/${promotion.slug}` }
  };
}

export default async function PromotionPage({ params }: PageProps) {
  const { slug } = await params;
  const promotion = await findPromotionPage(slug, LOCALE, systemClock.now());
  if (!promotion) notFound();

  const copy = dictionary(LOCALE);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/promotions"
        className="text-2xs uppercase tracking-wide text-[var(--content-muted)] hover:text-[var(--content)]"
      >
        ← {copy.nav.promotions}
      </Link>

      <h1 className="mt-6 text-3xl tracking-tightest sm:text-4xl">{promotion.name}</h1>
      {promotion.endsAt ? (
        <Badge tone="accent" className="mt-4">
          Until {formatDate(promotion.endsAt, LOCALE)}
        </Badge>
      ) : null}
      {promotion.summary ? (
        <p className="prose-measure mt-4 text-base text-[var(--content-muted)]">
          {promotion.summary}
        </p>
      ) : null}
      {promotion.body ? (
        <div className="prose-measure mt-8 whitespace-pre-line text-sm leading-relaxed">
          {promotion.body}
        </div>
      ) : null}

      <Link
        href="/catalog"
        className="mt-10 inline-block text-sm underline underline-offset-4 hover:text-[var(--accent)]"
      >
        {copy.home.browseCatalog}
      </Link>
    </div>
  );
}
