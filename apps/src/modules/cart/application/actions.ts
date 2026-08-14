"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError, outbox, systemClock } from "@/modules/shared";
import { ensureCart } from "./cart-session";
import {
  addItem,
  cartItemCount,
  removeItem,
  setPointsToRedeem,
  setPromoCode,
  setQuantity,
  touchCart,
  variantAvailability,
  type CartRecord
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

/**
 * Tells this shopper's other tabs. Announced after the write rather than inside
 * it: the basket is already saved, and a lost announcement costs a stale badge
 * on a second tab until it is touched, not a lost item.
 */
async function announceCartChange(cart: CartRecord): Promise<void> {
  await outbox().append(
    [
      {
        name: "cart.changed",
        payload: {
          token: cart.token,
          itemCount: await cartItemCount(cart.id),
          ...(cart.customerId ? { customerId: cart.customerId } : {})
        }
      }
    ],
    systemClock.now()
  );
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
    await announceCartChange(cart);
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
    await announceCartChange(cart);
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
    await announceCartChange(cart);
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
