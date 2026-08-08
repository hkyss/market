"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/modules/shared";
import { ensureCart } from "./cart-session";
import {
  addItem,
  removeItem,
  setPointsToRedeem,
  setPromoCode,
  setQuantity,
  touchCart,
  variantAvailability
} from "../infrastructure/cart-repository";

const addSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(99).default(1)
});

const quantitySchema = z.object({
  cartItemId: z.string().uuid(),
  quantity: z.coerce.number().int().min(0).max(99)
});

export interface ActionResult {
  readonly ok: boolean;
  readonly message?: string;
}

function fail(error: unknown): ActionResult {
  if (error instanceof AppError) return { ok: false, message: error.message };
  if (error instanceof z.ZodError) return { ok: false, message: "Invalid input" };
  throw error;
}

export async function addToCartAction(formData: FormData): Promise<ActionResult> {
  try {
    const input = addSchema.parse({
      variantId: formData.get("variantId"),
      quantity: formData.get("quantity") ?? 1
    });
    const cart = await ensureCart();

    const availability = await variantAvailability(cart.id, input.variantId);
    if (!availability) throw AppError.notFound("Variant", input.variantId);
    if (availability.inCart + input.quantity > availability.stockQuantity) {
      throw availability.stockQuantity > availability.inCart
        ? AppError.conflict(`Only ${availability.stockQuantity - availability.inCart} left`)
        : AppError.conflict("Out of stock");
    }

    await addItem(cart.id, input.variantId, input.quantity);
    await touchCart(cart.id);
    revalidatePath("/cart");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setQuantityAction(formData: FormData): Promise<ActionResult> {
  try {
    const input = quantitySchema.parse({
      cartItemId: formData.get("cartItemId"),
      quantity: formData.get("quantity")
    });
    const cart = await ensureCart();
    await setQuantity(cart.id, input.cartItemId, input.quantity);
    revalidatePath("/cart");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function removeFromCartAction(formData: FormData): Promise<ActionResult> {
  try {
    const cartItemId = z.string().uuid().parse(formData.get("cartItemId"));
    const cart = await ensureCart();
    await removeItem(cart.id, cartItemId);
    revalidatePath("/cart");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function applyPromoCodeAction(formData: FormData): Promise<ActionResult> {
  try {
    const raw = String(formData.get("code") ?? "").trim();
    const cart = await ensureCart();
    await setPromoCode(cart.id, raw.length > 0 ? raw : null);
    revalidatePath("/cart");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function setPointsAction(formData: FormData): Promise<ActionResult> {
  try {
    const points = z.coerce
      .number()
      .int()
      .min(0)
      .parse(formData.get("points") ?? 0);
    const cart = await ensureCart();
    await setPointsToRedeem(cart.id, points);
    revalidatePath("/cart");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

/**
 * Plain `<form action>` requires a void-returning action; these wrap the
 * result-returning versions used from client components.
 */
export async function applyPromoCodeFormAction(formData: FormData): Promise<void> {
  await applyPromoCodeAction(formData);
}

export async function setPointsFormAction(formData: FormData): Promise<void> {
  await setPointsAction(formData);
}
