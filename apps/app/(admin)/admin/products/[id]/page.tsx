import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { editableProduct } from "@/modules/admin";
import { ProductEditor } from "@/modules/admin/ui";
import { DEFAULT_LOCALE as LOCALE, dictionary } from "@/i18n";
import { Badge } from "@/ui";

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

      <ProductEditor product={product} locale={LOCALE} />
    </div>
  );
}
