"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/modules/shared";
import { addItem, ensureCart } from "@/modules/cart";
import { requireCustomer } from "@/modules/identity";
import { findOrderIdForCustomer, reorderableLines } from "../infrastructure/order-repository";

export interface ReorderResult {
  readonly ok: boolean;
  readonly added: number;
  readonly skipped: readonly string[];
  readonly error?: string;
}

/**
 * Adds what is still purchasable and names what is not, rather than pretending
 * the whole order can be repeated.
 */
export async function reorderAction(
  _state: ReorderResult,
  formData: FormData
): Promise<ReorderResult> {
  try {
    const customer = await requireCustomer();
    const number = z.string().min(1).parse(formData.get("number"));
    const orderId = await findOrderIdForCustomer(number, customer.id);
    if (!orderId) throw AppError.notFound("Order", number);

    const lines = await reorderableLines(orderId, customer.id);
    if (lines.length === 0) {
      return { ok: false, added: 0, skipped: [], error: "Nothing from this order is still sold." };
    }

    const cart = await ensureCart();
    const skipped: string[] = [];
    let added = 0;

    for (const line of lines) {
      const quantity = Math.min(line.quantity, line.available);
      if (quantity <= 0) {
        skipped.push(line.name);
        continue;
      }
      await addItem(cart.id, line.variantId, quantity);
      added += 1;
      if (quantity < line.quantity) skipped.push(`${line.name} (only ${quantity} left)`);
    }

    revalidatePath("/cart");
    return { ok: added > 0, added, skipped };
  } catch (error) {
    if (error instanceof AppError) {
      return { ok: false, added: 0, skipped: [], error: error.message };
    }
    throw error;
  }
}
