import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  attributeDefinitions,
  boughtTogether,
  displayAttributeValue,
  findProductBySlug,
  isPurchasable,
  similarProducts
} from "@/modules/catalog";
import { lowStockThreshold } from "@/modules/settings";
import { BuyBox, RecentlyViewed, Recommendations } from "@/modules/catalog/ui";
import { SaveToggle } from "@/modules/saved/ui";
import { PriceDropDialog, ProductQuestionDialog } from "@/modules/forms/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary, formatDate } from "@/i18n";
import { approvedReviewsFor } from "@/modules/review";
import { WriteReview } from "@/modules/review/ui";
import { Badge, Card, Separator } from "@/ui";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await findProductBySlug(slug, LOCALE);
  if (!product) return {};
  return {
    title: product.seoTitle ?? product.name,
    description: product.seoDescription ?? product.summary,
    alternates: { canonical: `/product/${product.slug}` }
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await findProductBySlug(slug, LOCALE);
  if (!product) notFound();

  const copy = dictionary(LOCALE);
  const [definitions, reviews, threshold, alsoBought, similar] = await Promise.all([
    attributeDefinitions(LOCALE),
    approvedReviewsFor(product.id),
    lowStockThreshold(),
    boughtTogether(product.id, LOCALE),
    similarProducts(product.id, LOCALE)
  ]);
  const cardLabels = {
    inStock: copy.catalog.inStock,
    outOfStock: copy.catalog.outOfStock,
    favorite: copy.saved.addToFavorites,
    compare: copy.saved.addToCompare
  };
  /** The "from" price a structured-data offer quotes; the shopper picks in the buy box. */
  const cheapest = product.variants.reduce<(typeof product.variants)[number] | undefined>(
    (best, variant) =>
      !best || variant.price.amountMinor < best.price.amountMinor ? variant : best,
    undefined
  );
  const anyInStock = product.variants.some((variant) => isPurchasable(variant.availability));

  const specifications = definitions
    .filter((definition) => definition.showInSpecs && definition.key in product.attributes)
    .map((definition) => ({
      key: definition.key,
      label: definition.label,
      value: displayAttributeValue(definition, product.attributes[definition.key])
    }));

  const image = product.images[0]?.url;

  return (
    <article className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-8 text-2xs text-[var(--content-subtle)]">
        <Link href="/catalog" className="hover:text-[var(--content)]">
          {copy.catalog.title}
        </Link>
        {product.categoryPath.map((node) => (
          <span key={node.id}>
            {" / "}
            <Link href={`/catalog/${node.slug}`} className="hover:text-[var(--content)]">
              {node.name}
            </Link>
          </span>
        ))}
      </nav>

      <div className="grid gap-12 lg:grid-cols-2">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-[var(--surface-sunken)]">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={product.name} className="size-full object-cover" />
          ) : (
            <span className="font-mono text-2xs uppercase tracking-widest text-[var(--content-subtle)]">
              {product.brandName ?? copy.common.brand}
            </span>
          )}
        </div>

        <div className="flex flex-col">
          {product.brandName ? (
            <p className="text-2xs uppercase tracking-wide text-[var(--content-subtle)]">
              {product.brandName}
            </p>
          ) : null}
          <h1 className="mt-2 text-3xl tracking-tightest sm:text-4xl">{product.name}</h1>
          {product.summary ? (
            <p className="prose-measure mt-4 text-sm text-[var(--content-muted)]">
              {product.summary}
            </p>
          ) : null}

          <BuyBox
            variants={product.variants}
            locale={LOCALE}
            lowStockThreshold={threshold}
            labels={{
              options: copy.product.options,
              addToCart: copy.product.addToCart,
              addedToCart: copy.product.addedToCart,
              inStock: copy.catalog.inStock,
              lowStock: copy.catalog.lowStock,
              lastOne: copy.catalog.lastOne,
              outOfStock: copy.catalog.outOfStock,
              notify: {
                trigger: copy.product.notifyMe,
                title: copy.product.notifyMe,
                email: copy.forms.email,
                send: copy.forms.send,
                sent: copy.forms.sent,
                failed: copy.forms.failed
              }
            }}
          >
            <PriceDropDialog
              variantSku={cheapest?.sku ?? product.variants[0]?.sku ?? ""}
              labels={{
                trigger: copy.product.watchPrice,
                title: copy.product.watchPrice,
                email: copy.forms.email,
                send: copy.forms.send,
                sent: copy.forms.sent,
                failed: copy.forms.failed
              }}
            />
            <ProductQuestionDialog
              productSlug={product.slug}
              labels={{
                trigger: copy.product.askQuestion,
                title: copy.product.askQuestion,
                name: copy.forms.name,
                email: copy.forms.email,
                message: copy.forms.message,
                send: copy.forms.send,
                sent: copy.forms.sent,
                failed: copy.forms.failed
              }}
            />
          </BuyBox>

          <div className="mt-5 flex flex-wrap gap-5">
            <SaveToggle
              productId={product.id}
              list="favorites"
              variant="inline"
              labels={{
                add: copy.saved.addToFavorites,
                remove: copy.saved.addToFavorites,
                limit: copy.saved.addToFavorites
              }}
            />
            <SaveToggle
              productId={product.id}
              list="compare"
              variant="inline"
              labels={{
                add: copy.saved.addToCompare,
                remove: copy.saved.addToCompare,
                limit: copy.saved.compareHint
              }}
            />
          </div>

          {specifications.length > 0 ? (
            <Card tone="plain" padding="none" className="mt-10">
              <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
                {copy.product.specifications}
              </h2>
              <dl className="text-sm">
                {specifications.map((entry, index) => (
                  <div key={entry.key}>
                    {index > 0 ? <Separator /> : null}
                    <div className="flex justify-between gap-6 py-2.5">
                      <dt className="text-[var(--content-muted)]">{entry.label}</dt>
                      <dd className="text-right">{entry.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
        </div>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.name,
            description: product.summary ?? product.seoDescription,
            sku: cheapest?.sku,
            brand: product.brandName ? { "@type": "Brand", name: product.brandName } : undefined,
            offers: cheapest
              ? {
                  "@type": "Offer",
                  price: (cheapest.price.amountMinor / 100).toFixed(2),
                  priceCurrency: cheapest.price.currency,
                  availability: anyInStock
                    ? "https://schema.org/InStock"
                    : "https://schema.org/OutOfStock"
                }
              : undefined,
            aggregateRating:
              product.averageRating && product.reviewCount > 0
                ? {
                    "@type": "AggregateRating",
                    ratingValue: product.averageRating,
                    reviewCount: product.reviewCount
                  }
                : undefined
          })
        }}
      />

      <section className="mt-20 border-t border-[var(--line)] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-lg tracking-tightest">{copy.product.reviews}</h2>
          {product.averageRating ? (
            <p className="text-sm text-[var(--content-muted)] tabular-nums">
              {product.averageRating.toFixed(1)} / 5 · {product.reviewCount}
            </p>
          ) : null}
        </div>

        {reviews.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--content-muted)]">{copy.product.noReviews}</p>
        ) : (
          <ul className="mt-6 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {reviews.map((review) => (
              <li key={review.id} className="py-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm tabular-nums">{review.rating}/5</span>
                  {review.isVerifiedPurchase ? (
                    <Badge tone="positive">{copy.product.verifiedPurchase}</Badge>
                  ) : null}
                  <span className="text-2xs text-[var(--content-subtle)]">
                    {formatDate(review.createdAt, LOCALE)}
                  </span>
                </div>
                {review.title ? <p className="mt-2 text-sm font-medium">{review.title}</p> : null}
                <p className="prose-measure mt-1 text-sm text-[var(--content-muted)]">
                  {review.body}
                </p>
                {review.photos.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {review.photos.map((photo) => (
                      <li key={photo.url}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          srcSet={photo.srcSet}
                          sizes="6rem"
                          alt={photo.alt}
                          loading="lazy"
                          className="size-24 rounded-md object-cover"
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-8">
          <WriteReview
            productId={product.id}
            labels={{
              trigger: copy.product.writeReview,
              title: copy.product.writeReview,
              rating: copy.product.rating,
              reviewTitle: copy.forms.name,
              photos: copy.product.reviewPhotos,
              photosHint: copy.product.reviewPhotosHint,
              body: copy.forms.message,
              send: copy.forms.send,
              sent: copy.product.reviewPending,
              signInRequired: copy.product.reviewSignIn,
              failed: copy.forms.failed
            }}
          />
        </div>
      </section>

      {product.description ? (
        <section className="mt-20">
          <h2 className="mb-4 text-lg tracking-tightest">{copy.product.description}</h2>
          <div className="prose-measure whitespace-pre-line text-sm text-[var(--content-muted)]">
            {product.description}
          </div>
        </section>
      ) : null}

      {alsoBought.length > 0 ? (
        <Recommendations
          heading={copy.product.boughtTogether}
          products={alsoBought}
          locale={LOCALE}
          labels={cardLabels}
        />
      ) : null}

      {similar.length > 0 ? (
        <Recommendations
          heading={copy.product.similar}
          products={similar}
          locale={LOCALE}
          labels={cardLabels}
        />
      ) : null}

      <RecentlyViewed
        currentProductId={product.id}
        heading={copy.product.recentlyViewed}
        locale={LOCALE}
        labels={cardLabels}
      />
    </article>
  );
}
