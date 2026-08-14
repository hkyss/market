"use server";

import { z } from "zod";
import { LIST_LIMITS } from "@/modules/saved";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";
import { comparisonMatrix, productCardsByIds } from "../infrastructure/product-repository";
import { RECENTLY_VIEWED_LIMIT } from "../domain/recently-viewed";
import type { ComparisonRow, ProductCard } from "../domain/product";

const idsSchema = z.array(z.string().uuid()).max(LIST_LIMITS.favorites);

export async function savedProductsAction(ids: readonly string[]): Promise<ProductCard[]> {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];
  return productCardsByIds(parsed.data, LOCALE);
}

export async function comparisonAction(
  ids: readonly string[]
): Promise<{ products: ProductCard[]; rows: ComparisonRow[] }> {
  const parsed = z.array(z.string().uuid()).max(LIST_LIMITS.compare).safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return { products: [], rows: [] };
  return comparisonMatrix(parsed.data, LOCALE);
}

/**
 * Unlike a saved list, this one is ordered: the point is what was looked at
 * most recently, so the given order is restored after the lookup.
 */
export async function recentlyViewedAction(ids: readonly string[]): Promise<ProductCard[]> {
  const parsed = z.array(z.string().uuid()).max(RECENTLY_VIEWED_LIMIT).safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];

  const cards = await productCardsByIds(parsed.data, LOCALE);
  const byId = new Map(cards.map((card) => [card.id, card]));
  return parsed.data.flatMap((id) => {
    const card = byId.get(id);
    return card ? [card] : [];
  });
}
