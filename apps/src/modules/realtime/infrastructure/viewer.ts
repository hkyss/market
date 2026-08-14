import { sql } from "drizzle-orm";
import { db } from "@/modules/shared";
import { conversationIdsFor } from "@/modules/support";
import { ANONYMOUS, type Viewer } from "../domain/subscription";

/**
 * Better Auth signs its cookie as `<token>.<signature>`; the unsigned half is
 * what the session table stores. Reading it here rather than calling back into
 * Next keeps the gateway independent of the application process.
 */
const SESSION_COOKIE = "better-auth.session_token";
const SECURE_SESSION_COOKIE = "__Secure-better-auth.session_token";
const CART_COOKIE = "cart_token";

export function parseCookies(header: string | undefined): Map<string, string> {
  const jar = new Map<string, string>();
  if (!header) return jar;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) jar.set(name, decodeURIComponent(value));
  }
  return jar;
}

async function staffAndCustomer(
  sessionToken: string
): Promise<{ isStaff: boolean; customerId?: string }> {
  const rows = await db().execute<{ role: string; customer_id: string | null }>(sql`
    SELECT u.role, c.id AS customer_id
    FROM session s
    JOIN "user" u ON u.id = s.user_id
    LEFT JOIN customer c ON c.user_id = u.id
    WHERE s.token = ${sessionToken}
      AND s.expires_at > now()
      AND NOT u.banned
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return { isStaff: false };
  return {
    isStaff: row.role === "staff" || row.role === "admin",
    ...(row.customer_id ? { customerId: row.customer_id } : {})
  };
}

async function orderIdsFor(customerId: string): Promise<string[]> {
  const rows = await db().execute<{ id: string }>(sql`
    SELECT id FROM "order" WHERE customer_id = ${customerId}::uuid
    ORDER BY placed_at DESC LIMIT 100
  `);
  return rows.map((row) => row.id);
}

/**
 * Everything the authorization policy needs, resolved once when the connection
 * is accepted. A viewer whose rights change mid-connection reconnects; the
 * socket is not the place to re-read a session on every message.
 */
export async function viewerFromCookieHeader(header: string | undefined): Promise<Viewer> {
  const jar = parseCookies(header);
  const signed = jar.get(SESSION_COOKIE) ?? jar.get(SECURE_SESSION_COOKIE);
  const sessionToken = signed?.split(".")[0];
  const cartToken = jar.get(CART_COOKIE);

  const identity = sessionToken ? await staffAndCustomer(sessionToken) : { isStaff: false };
  const customerId = "customerId" in identity ? identity.customerId : undefined;

  const [orderIds, conversationIds] = await Promise.all([
    customerId ? orderIdsFor(customerId) : Promise.resolve<string[]>([]),
    conversationIdsFor({
      ...(customerId ? { customerId } : {}),
      ...(cartToken ? { cartToken } : {})
    })
  ]);

  return {
    ...ANONYMOUS,
    isStaff: identity.isStaff,
    orderIds,
    conversationIds,
    ...(customerId ? { customerId } : {}),
    ...(cartToken ? { cartToken } : {})
  };
}
