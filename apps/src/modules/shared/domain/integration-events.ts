/**
 * The events that leave the process. Anything a subscriber outside the module
 * reacts to is named here, so a producer and the realtime gateway share one
 * contract instead of agreeing by convention.
 *
 * A channel is named after the thing it describes; who may subscribe to it is
 * decided by who owns that thing, and that decision lives in the gateway.
 */
export type IntegrationEvent =
  | {
      readonly name: "stock.changed";
      readonly payload: {
        readonly variantId: string;
        readonly productId: string;
        readonly available: number;
      };
    }
  | {
      readonly name: "price.dropped";
      readonly payload: {
        readonly variantId: string;
        readonly productId: string;
        readonly wasMinor: number;
        readonly nowMinor: number;
        readonly currency: string;
      };
    }
  | {
      readonly name: "order.placed";
      readonly payload: {
        readonly orderId: string;
        readonly number: string;
        readonly customerId: string;
        readonly totalMinor: number;
        readonly currency: string;
      };
    }
  | {
      readonly name: "order.state_changed";
      readonly payload: {
        readonly orderId: string;
        readonly number: string;
        readonly customerId: string;
        readonly status: string;
        readonly paymentStatus: string;
      };
    }
  | {
      readonly name: "cart.changed";
      readonly payload: {
        readonly token: string;
        readonly customerId?: string;
        readonly itemCount: number;
      };
    }
  | {
      readonly name: "submission.received";
      readonly payload: { readonly submissionId: string; readonly type: string };
    }
  | {
      readonly name: "review.submitted";
      readonly payload: { readonly reviewId: string; readonly productId: string };
    }
  | {
      readonly name: "conversation.message";
      readonly payload: {
        readonly conversationId: string;
        readonly messageId: string;
        readonly author: "shopper" | "staff";
        readonly body: string;
        readonly sentAt: string;
      };
    }
  | {
      readonly name: "conversation.read";
      readonly payload: {
        readonly conversationId: string;
        readonly by: "shopper" | "staff";
        readonly at: string;
      };
    };

export type IntegrationEventName = IntegrationEvent["name"];

export const ADMIN_CHANNEL = "admin";

export function variantChannel(variantId: string): string {
  return `variant:${variantId}`;
}

export function orderChannel(orderId: string): string {
  return `order:${orderId}`;
}

export function cartChannel(token: string): string {
  return `cart:${token}`;
}

export function conversationChannel(conversationId: string): string {
  return `conversation:${conversationId}`;
}

/**
 * Where one event has to land. Staff see commercial activity as it happens, so
 * most events reach the back office as well as the party they concern.
 */
export function channelsFor(event: IntegrationEvent): readonly string[] {
  switch (event.name) {
    case "stock.changed":
      return [variantChannel(event.payload.variantId), ADMIN_CHANNEL];
    case "price.dropped":
      return [variantChannel(event.payload.variantId), ADMIN_CHANNEL];
    case "order.placed":
      return [orderChannel(event.payload.orderId), ADMIN_CHANNEL];
    case "order.state_changed":
      return [orderChannel(event.payload.orderId), ADMIN_CHANNEL];
    case "cart.changed":
      return [cartChannel(event.payload.token)];
    case "submission.received":
      return [ADMIN_CHANNEL];
    case "review.submitted":
      return [ADMIN_CHANNEL];
    case "conversation.message":
      return [conversationChannel(event.payload.conversationId), ADMIN_CHANNEL];
    case "conversation.read":
      return [conversationChannel(event.payload.conversationId), ADMIN_CHANNEL];
  }
}
