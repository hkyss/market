export type OrderStatus =
  "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded";

export type PaymentStatus = "awaiting_payment" | "paid" | "refunded" | "failed";

/**
 * The only permitted moves. Arbitrary jumps are rejected, so a status history
 * always reads as a path someone could actually have walked.
 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: []
};

export function allowedTransitions(from: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isTerminal(status: OrderStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

/** Stock is returned to the shelf only when an order dies before it ships. */
export function shouldRestock(from: OrderStatus, to: OrderStatus): boolean {
  return to === "cancelled" && from !== "shipped" && from !== "delivered";
}
