export type { OrderStatus, PaymentStatus } from "./domain/status";
export { allowedTransitions, canTransition, isTerminal, shouldRestock } from "./domain/status";
export type {
  OrderAdjustmentView,
  OrderDetail,
  OrderLine,
  OrderSummary
} from "./infrastructure/order-repository";
export {
  changeOrderStatus,
  findOrderByNumber,
  listOrders,
  ordersForCustomer,
  saveStaffNote,
  setPaymentStatus
} from "./infrastructure/order-repository";
export type { PlacedOrder, PlaceOrderInput, ShippingAddressInput } from "./application/place-order";
export { placeOrder } from "./application/place-order";
export type { AdminActionState } from "./application/admin-actions";
export {
  changeOrderStatusAction,
  markPaidAction,
  saveStaffNoteAction
} from "./application/admin-actions";
export type { ReorderableLine } from "./infrastructure/order-repository";
export { findOrderIdForCustomer, reorderableLines } from "./infrastructure/order-repository";
export type { ReorderResult } from "./application/reorder-action";
export { reorderAction } from "./application/reorder-action";
