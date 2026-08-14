// The isomorphic entry: this file is parsed in the browser as well as the
// gateway, so it must not reach the server-only side of the shared module.
import type { IntegrationEvent } from "@/modules/shared/domain";

/**
 * The wire format, shared by the gateway and the browser. Both sides parse
 * defensively: a message that does not match is dropped, never trusted.
 */

export const REALTIME_PATH = "/ws";

export type ClientMessage =
  | { readonly type: "subscribe"; readonly channels: readonly string[] }
  | { readonly type: "unsubscribe"; readonly channels: readonly string[] }
  | { readonly type: "ping" }
  | { readonly type: "typing"; readonly conversationId: string }
  | {
      readonly type: "say";
      readonly conversationId: string;
      readonly body: string;
      readonly nonce: string;
    }
  | { readonly type: "read"; readonly conversationId: string };

export interface ViewerSummary {
  readonly isStaff: boolean;
  readonly isSignedIn: boolean;
}

export type ServerMessage =
  | { readonly type: "ready"; readonly viewer: ViewerSummary }
  | {
      readonly type: "subscribed";
      readonly channels: readonly string[];
      readonly denied: readonly string[];
    }
  | { readonly type: "event"; readonly channel: string; readonly event: IntegrationEvent }
  | { readonly type: "typing"; readonly conversationId: string; readonly who: "shopper" | "staff" }
  | { readonly type: "support"; readonly online: boolean }
  | { readonly type: "accepted"; readonly nonce: string; readonly messageId: string }
  | { readonly type: "pong" }
  | { readonly type: "error"; readonly message: string };

/** Ephemeral signals cross gateway instances through Redis but never the outbox. */
export type EphemeralSignal =
  | {
      readonly kind: "typing";
      readonly conversationId: string;
      readonly who: "shopper" | "staff";
    }
  | { readonly kind: "support-presence"; readonly online: boolean };

export function parseClientMessage(raw: string): ClientMessage | undefined {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (typeof value !== "object" || value === null) return undefined;
  const message = value as Record<string, unknown>;

  const channelList = (input: unknown): string[] | undefined =>
    Array.isArray(input) && input.every((entry) => typeof entry === "string")
      ? (input as string[]).slice(0, MAX_CHANNELS_PER_MESSAGE)
      : undefined;

  switch (message.type) {
    case "subscribe":
    case "unsubscribe": {
      const channels = channelList(message.channels);
      return channels ? { type: message.type, channels } : undefined;
    }
    case "ping":
      return { type: "ping" };
    case "typing":
      return typeof message.conversationId === "string"
        ? { type: "typing", conversationId: message.conversationId }
        : undefined;
    case "read":
      return typeof message.conversationId === "string"
        ? { type: "read", conversationId: message.conversationId }
        : undefined;
    case "say":
      return typeof message.conversationId === "string" &&
        typeof message.body === "string" &&
        typeof message.nonce === "string"
        ? {
            type: "say",
            conversationId: message.conversationId,
            body: message.body.slice(0, MAX_MESSAGE_LENGTH),
            nonce: message.nonce.slice(0, 64)
          }
        : undefined;
    default:
      return undefined;
  }
}

export const MAX_MESSAGE_LENGTH = 4_000;
export const MAX_CHANNELS_PER_MESSAGE = 64;
export const MAX_CHANNELS_PER_CONNECTION = 200;
