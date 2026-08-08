"use server";

import { z } from "zod";
import { LIST_LIMITS } from "@/modules/saved";
import { comparisonMatrix, productCardsByIds } from "../infrastructure/product-repository";
import type { ComparisonRow, ProductCard } from "../domain/product";

const idsSchema = z.array(z.string().uuid()).max(LIST_LIMITS.favorites);

export async function savedProductsAction(ids: readonly string[]): Promise<ProductCard[]> {
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return [];
  return productCardsByIds(parsed.data, "en");
}

export async function comparisonAction(
  ids: readonly string[]
): Promise<{ products: ProductCard[]; rows: ComparisonRow[] }> {
  const parsed = z.array(z.string().uuid()).max(LIST_LIMITS.compare).safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return { products: [], rows: [] };
  return comparisonMatrix(parsed.data, "en");
}
