"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError, slugify } from "@/modules/shared";
import { requireStaff } from "@/modules/identity";
import {
  saveProductContent,
  saveVariants,
  setPromoCodeActive,
  setShippingMethodActive
} from "./catalog-editing";
import { DEFAULT_LOCALE as LOCALE } from "@/i18n";

export interface AdminFormState {
  readonly ok?: boolean;
  readonly error?: string;
}

const contentSchema = z.object({
  productId: z.string().uuid(),
  status: z.enum(["draft", "active", "archived"]),
  isFeatured: z.boolean(),
  name: z.string().min(2).max(200),
  slug: z.string().min(2).max(200),
  summary: z.string().max(500).optional(),
  description: z.string().max(20_000).optional(),
  seoTitle: z.string().max(200).optional(),
  seoDescription: z.string().max(500).optional()
});

function optional(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : undefined;
}

export async function saveProductAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  const parsed = contentSchema.safeParse({
    productId: formData.get("productId"),
    status: formData.get("status"),
    isFeatured: formData.get("isFeatured") === "on",
    name: String(formData.get("name") ?? "").trim(),
    slug: slugify(String(formData.get("slug") ?? "")),
    summary: optional(formData.get("summary")),
    description: optional(formData.get("description")),
    seoTitle: optional(formData.get("seoTitle")),
    seoDescription: optional(formData.get("seoDescription"))
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid product" };
  }

  const { productId, ...update } = parsed.data;
  try {
    await saveProductContent(productId, LOCALE, update);
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    // A duplicate slug is a unique-constraint violation, not a crash.
    return { error: "Could not save — the slug may already be in use." };
  }

  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
  return { ok: true };
}

const majorUnits = z.coerce.number().min(0).max(1_000_000);

export async function saveVariantsAction(
  _state: AdminFormState,
  formData: FormData
): Promise<AdminFormState> {
  await requireStaff();
  const productId = z.string().uuid().safeParse(formData.get("productId"));
  if (!productId.success) return { error: "Invalid product" };

  const ids = formData.getAll("variantId").map(String);
  const updates = ids.map((id) => {
    const price = majorUnits.parse(formData.get(`price_${id}`) ?? 0);
    const compareRaw = optional(formData.get(`compareAt_${id}`));
    const stock = z.coerce
      .number()
      .int()
      .min(0)
      .parse(formData.get(`stock_${id}`) ?? 0);
    return {
      id,
      priceMinor: Math.round(price * 100),
      stockQuantity: stock,
      isActive: formData.get(`active_${id}`) === "on",
      ...(compareRaw ? { compareAtMinor: Math.round(majorUnits.parse(compareRaw) * 100) } : {})
    };
  });

  try {
    await saveVariants(productId.data, updates);
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    throw error;
  }

  revalidatePath(`/admin/products/${productId.data}`);
  return { ok: true };
}

export async function togglePromoCodeAction(formData: FormData): Promise<void> {
  await requireStaff();
  const id = z.string().uuid().parse(formData.get("id"));
  await setPromoCodeActive(id, formData.get("isActive") === "true");
  revalidatePath("/admin/promo-codes");
}

export async function toggleShippingMethodAction(formData: FormData): Promise<void> {
  await requireStaff();
  const id = z.string().uuid().parse(formData.get("id"));
  await setShippingMethodActive(id, formData.get("isActive") === "true");
  revalidatePath("/admin/shipping");
}
