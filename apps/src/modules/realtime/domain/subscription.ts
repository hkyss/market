/**
 * Who may listen to what. This is the whole authorization surface of the
 * realtime connection, kept pure so it can be exhaustively tested without a
 * socket, a database or a session.
 *
 * The default is refusal: an unrecognised channel name is never granted.
 */

export interface Viewer {
  readonly isStaff: boolean;
  readonly customerId?: string;
  readonly cartToken?: string;
  /** Orders this viewer owns, resolved once when the connection is accepted. */
  readonly orderIds: readonly string[];
  /** Conversations this viewer takes part in, resolved at the same time. */
  readonly conversationIds: readonly string[];
}

export const ANONYMOUS: Viewer = {
  isStaff: false,
  orderIds: [],
  conversationIds: []
};

function suffix(channel: string, prefix: string): string | undefined {
  return channel.startsWith(prefix) ? channel.slice(prefix.length) : undefined;
}

export function maySubscribe(viewer: Viewer, channel: string): boolean {
  if (channel === "admin") return viewer.isStaff;

  // Availability is public: it is already on the page that asked for it.
  if (suffix(channel, "variant:")) return true;

  const orderId = suffix(channel, "order:");
  if (orderId) return viewer.isStaff || viewer.orderIds.includes(orderId);

  const cartToken = suffix(channel, "cart:");
  if (cartToken) return viewer.cartToken === cartToken;

  const conversationId = suffix(channel, "conversation:");
  if (conversationId) {
    return viewer.isStaff || viewer.conversationIds.includes(conversationId);
  }

  return false;
}

export function grantable(
  viewer: Viewer,
  requested: readonly string[]
): { readonly granted: string[]; readonly denied: string[] } {
  const granted: string[] = [];
  const denied: string[] = [];
  for (const channel of requested) {
    (maySubscribe(viewer, channel) ? granted : denied).push(channel);
  }
  return { granted, denied };
}
