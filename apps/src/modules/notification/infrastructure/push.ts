import { sql } from "drizzle-orm";
import webpush from "web-push";
import { config, db } from "@/modules/shared";

export interface PushKeys {
  readonly p256dh: string;
  readonly auth: string;
}

export interface PushMessage {
  readonly title: string;
  readonly body: string;
  readonly url: string;
}

/** Push is simply not offered when no key pair has been generated. */
export function pushConfigured(): boolean {
  return config().VAPID_PUBLIC_KEY.length > 0 && config().VAPID_PRIVATE_KEY.length > 0;
}

let configured = false;

function ensureVapid(): void {
  if (configured) return;
  webpush.setVapidDetails(
    config().VAPID_SUBJECT,
    config().VAPID_PUBLIC_KEY,
    config().VAPID_PRIVATE_KEY
  );
  configured = true;
}

export async function saveSubscription(
  customerId: string,
  endpoint: string,
  keys: PushKeys
): Promise<void> {
  await db().execute(sql`
    INSERT INTO push_subscription (customer_id, endpoint, p256dh, auth)
    VALUES (${customerId}::uuid, ${endpoint}, ${keys.p256dh}, ${keys.auth})
    ON CONFLICT (endpoint) DO UPDATE
      SET customer_id = EXCLUDED.customer_id,
          p256dh = EXCLUDED.p256dh,
          auth = EXCLUDED.auth,
          last_seen_at = now(),
          updated_at = now()
  `);
}

export async function forgetSubscription(endpoint: string): Promise<void> {
  await db().execute(sql`DELETE FROM push_subscription WHERE endpoint = ${endpoint}`);
}

/**
 * Sends to every browser this customer registered. A 404 or 410 from the push
 * service means that browser is gone for good, so the row is deleted instead of
 * being retried forever; anything else is left alone and tried again next time.
 */
export async function pushToCustomer(customerId: string, message: PushMessage): Promise<number> {
  if (!pushConfigured()) return 0;
  ensureVapid();

  const rows = await db().execute<{ endpoint: string; p256dh: string; auth: string }>(sql`
    SELECT endpoint, p256dh, auth FROM push_subscription WHERE customer_id = ${customerId}::uuid
  `);

  let delivered = 0;
  for (const row of rows) {
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify(message)
      );
      delivered += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await forgetSubscription(row.endpoint);
      } else {
        console.error("[push] send failed", status ?? error);
      }
    }
  }
  return delivered;
}
