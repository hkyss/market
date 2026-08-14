"use client";

import { useRouter } from "next/navigation";
import { SELF_CART_CHANNEL } from "@/modules/realtime";
import { useChannel } from "@/modules/realtime/ui";

/**
 * Renders nothing. It keeps the basket badge and the basket page honest in a
 * tab that did not make the change — a second tab, or the same account on
 * another device once signed in.
 *
 * The channel is named `cart:self` because the token identifying the basket is
 * httpOnly: the gateway resolves the alias from the cookie it already has.
 */
export function CartSync() {
  const router = useRouter();

  useChannel(SELF_CART_CHANNEL, (event) => {
    if (event.name === "cart.changed") router.refresh();
  });

  return null;
}
