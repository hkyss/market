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

/**
 * A page asks for its own cart by this name rather than by token. The token is
 * httpOnly, and printing it into the HTML so the client could name its channel
 * would hand it to any script on the page.
 */
export const SELF_CART_CHANNEL = "cart:self";

/** The concrete channel behind a name the client used, or nothing if there is none. */
export function resolveChannel(viewer: Viewer, requested: string): string | undefined {
  if (requested !== SELF_CART_CHANNEL) return requested;
  return viewer.cartToken ? `cart:${viewer.cartToken}` : undefined;
}

export interface Grant {
  /** What the client called it, and what events for it are labelled with. */
  readonly requested: string;
  /** What the gateway subscribes to. */
  readonly concrete: string;
}

export function grantable(
  viewer: Viewer,
  requested: readonly string[]
): { readonly granted: Grant[]; readonly denied: string[] } {
  const granted: Grant[] = [];
  const denied: string[] = [];

  for (const name of requested) {
    const concrete = resolveChannel(viewer, name);
    if (concrete && maySubscribe(viewer, concrete)) {
      granted.push({ requested: name, concrete });
    } else {
      denied.push(name);
    }
  }

  return { granted, denied };
}
