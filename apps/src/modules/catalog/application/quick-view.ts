"use server";

import { z } from "zod";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";
import { lowStockThreshold } from "@/modules/settings";
import { findProductBySlug } from "../infrastructure/product-repository";
import type { Availability } from "../domain/availability";
import type { Money } from "@/modules/shared/domain";

export interface QuickViewVariant {
  readonly id: string;
  readonly sku: string;
  readonly options: Readonly<Record<string, string>>;
  readonly price: Money;
  readonly compareAtPrice?: Money;
  readonly availability: Availability;
}

export interface QuickViewProduct {
  readonly slug: string;
  readonly name: string;
  readonly summary?: string;
  readonly brandName?: string;
  readonly imageUrl?: string;
  readonly specifications: readonly { key: string; label: string; displayValue: string }[];
  readonly variants: readonly QuickViewVariant[];
  readonly lowStockThreshold: number;
}

/**
 * Enough to decide without leaving the listing: what it is, what it costs,
 * whether it is there, and the specifications that usually settle it. The full
 * page is a link away and stays the place for description and reviews.
 */
export async function quickViewAction(slug: string): Promise<QuickViewProduct | undefined> {
  const parsed = z.string().min(1).max(200).safeParse(slug);
  if (!parsed.success) return undefined;

  const [product, threshold] = await Promise.all([
    findProductBySlug(parsed.data, LOCALE),
    lowStockThreshold()
  ]);
  if (!product) return undefined;

  return {
    slug: product.slug,
    name: product.name,
    lowStockThreshold: threshold,
    ...(product.summary ? { summary: product.summary } : {}),
    ...(product.brandName ? { brandName: product.brandName } : {}),
    ...(product.images[0]?.url ? { imageUrl: product.images[0].url } : {}),
    // The first few are the ones an operator marked as worth showing.
    specifications: product.specifications.slice(0, 4).map((entry) => ({
      key: entry.key,
      label: entry.label,
      displayValue: entry.displayValue
    })),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      options: variant.options,
      price: variant.price,
      availability: variant.availability,
      ...(variant.compareAtPrice ? { compareAtPrice: variant.compareAtPrice } : {})
    }))
  };
}
