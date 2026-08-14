import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { editableProduct, productImages } from "@/modules/admin";
import { ProductEditor } from "@/modules/admin/ui";
import { mediaSrcSet, mediaUrl, variantKey } from "@/modules/media";
import { ImageUploader } from "@/modules/media/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge, Card } from "@/ui";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await editableProduct(id, LOCALE);
  return { title: product?.name ?? "Product", robots: { index: false, follow: false } };
}

export default async function AdminProductPage({ params }: PageProps) {
  const { id } = await params;
  const product = await editableProduct(id, LOCALE);
  if (!product) notFound();

  const copy = dictionary(LOCALE);
  const images = await productImages(product.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/admin/products"
          className="text-2xs text-[var(--content-muted)] hover:text-[var(--content)]"
        >
          ← {copy.admin.products}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl tracking-tightest">{product.name}</h1>
          <Badge tone={product.status === "active" ? "positive" : "neutral"}>
            {product.status}
          </Badge>
          {product.isFeatured ? <Badge tone="accent">featured</Badge> : null}
        </div>
        <p className="mt-1 text-sm text-[var(--content-muted)]">
          {product.categoryName}
          {product.brandName ? ` · ${product.brandName}` : ""} ·{" "}
          <Link href={`/product/${product.slug}`} className="underline underline-offset-4">
            View on site
          </Link>
        </p>
      </div>

      <Card>
        <h2 className="mb-3 text-2xs font-medium uppercase tracking-wide text-[var(--content-subtle)]">
          {copy.admin.images}
        </h2>
        {images.length > 0 ? (
          <ul className="mb-4 flex flex-wrap gap-3">
            {images.map((image) => (
              <li key={image.mediaId}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mediaUrl(variantKey(image.storageKey, 320))}
                  srcSet={mediaSrcSet(image.storageKey)}
                  sizes="8rem"
                  alt={image.originalName}
                  className="size-32 rounded-md object-cover"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 text-2xs text-[var(--content-subtle)]">{copy.admin.noImages}</p>
        )}
        <ImageUploader
          productId={product.id}
          labels={{ add: copy.admin.addImage, uploading: copy.admin.uploading }}
        />
      </Card>

      <ProductEditor product={product} locale={LOCALE} />
    </div>
  );
}
