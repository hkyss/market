import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { currentCustomer } from "@/modules/identity";
import {
  attachCustomer,
  cartItemCount,
  createCart,
  findCartByToken,
  mergeCarts,
  type CartRecord
} from "../infrastructure/cart-repository";

const COOKIE = "cart_token";
const MAX_AGE = 60 * 60 * 24 * 60;

async function readToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

async function writeToken(token: string): Promise<void> {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production"
  });
}

/** Reads the cart without creating one; safe in a render pass. */
export async function currentCart(): Promise<CartRecord | undefined> {
  const customer = await currentCustomer();
  const token = await readToken();
  const cart = token ? await findCartByToken(token) : undefined;
  if (!cart || !customer || cart.customerId === customer.id) return cart;
  return { ...cart, customerId: customer.id };
}

/**
 * Header badge only: counts from the cookie alone, skipping the session lookup,
 * and costs nothing for visitors who have never opened a cart.
 */
export async function currentCartCount(): Promise<number> {
  const token = await readToken();
  if (!token) return 0;
  const cart = await findCartByToken(token);
  return cart ? cartItemCount(cart.id) : 0;
}

/**
 * Used by mutations. Creates a cart on demand and, on sign-in, folds the guest
 * cart into the account's existing one rather than discarding either.
 */
export async function ensureCart(): Promise<CartRecord> {
  const customer = await currentCustomer();
  const token = await readToken();
  const existing = token ? await findCartByToken(token) : undefined;

  if (existing) {
    if (customer && !existing.customerId) {
      await attachCustomer(existing.id, customer.id);
      return { ...existing, customerId: customer.id };
    }
    return existing;
  }

  const created = await createCart(randomUUID(), customer?.id);
  await writeToken(created.token);
  return created;
}

export async function adoptCartOnSignIn(customerId: string): Promise<void> {
  const token = await readToken();
  if (!token) return;
  const guestCart = await findCartByToken(token);
  if (!guestCart || guestCart.customerId === customerId) return;
  await attachCustomer(guestCart.id, customerId);
}

export async function mergeInto(target: CartRecord, sourceCartId: string): Promise<void> {
  await mergeCarts(sourceCartId, target.id);
  await writeToken(target.token);
}
