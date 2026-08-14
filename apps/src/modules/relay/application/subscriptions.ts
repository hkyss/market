import { createEventRegistry, type EventRegistry } from "@/modules/shared";
import { notifyBackInStock, notifyPriceDrop } from "@/modules/forms";

/**
 * What happens because something happened. Adding an integration is a line
 * here, never an edit to the code that produced the event.
 */
export function storeSubscriptions(): EventRegistry {
  const registry = createEventRegistry();

  registry.on("stock.changed", async (event) => {
    const payload = event.payload as { variantId: string; available: number };
    // A restock is the only interesting direction: selling the last one is not
    // news to anyone waiting for it to come back.
    if (payload.available > 0) {
      await notifyBackInStock(payload.variantId);
    }
  });

  registry.on("price.dropped", async (event) => {
    const payload = event.payload as {
      variantId: string;
      wasMinor: number;
      nowMinor: number;
      currency: string;
    };
    await notifyPriceDrop(payload.variantId, payload.wasMinor, payload.nowMinor, payload.currency);
  });

  return registry;
}
