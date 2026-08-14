import { sql } from "drizzle-orm";
import { config, db, formatMoney, money, sendMail } from "@/modules/shared";

interface WaitingRow extends Record<string, unknown> {
  id: string;
  email: string;
  product_name: string;
  slug: string;
  sku: string;
}

/**
 * Everyone waiting on this variant for this reason, claimed and closed in one
 * transaction so a second event arriving at the same moment cannot mail the
 * same person twice.
 *
 * Mail is sent after the commit: a relay outage then costs one notification
 * rather than reopening every request and sending them all again.
 */
async function claimWaiting(
  variantId: string,
  type: "back_in_stock" | "price_drop"
): Promise<WaitingRow[]> {
  return db().transaction(async (tx) => {
    const rows = await tx.execute<WaitingRow>(sql`
      SELECT s.id, s.payload->>'email' AS email, t.name AS product_name, t.slug, v.sku
      FROM form_submission s
      JOIN variant v ON v.sku = s.payload->>'variantSku'
      JOIN product_translation t ON t.product_id = v.product_id AND t.locale = s.locale
      WHERE s.type = ${type}::form_type
        AND s.status = 'new'
        AND v.id = ${variantId}::uuid
      FOR UPDATE OF s SKIP LOCKED
    `);
    if (rows.length === 0) return rows;

    await tx.execute(sql`
      UPDATE form_submission
      SET status = 'closed', handled_by = 'system', handled_at = now()
      WHERE id = ANY(${sql.param(rows.map((row) => row.id))}::uuid[])
    `);
    return rows;
  });
}

function productUrl(slug: string): string {
  return `${config().APP_URL.replace(/\/$/, "")}/product/${slug}`;
}

export async function notifyBackInStock(variantId: string): Promise<number> {
  const waiting = await claimWaiting(variantId, "back_in_stock");

  for (const row of waiting) {
    await sendMail({
      to: row.email,
      subject: `${row.product_name} is back in stock`,
      text: [
        `${row.product_name} (${row.sku}) is available again.`,
        "",
        productUrl(row.slug),
        "",
        "Everyone who asked has been told at the same time, so stock may go quickly."
      ].join("\n")
    });
  }

  return waiting.length;
}

export async function notifyPriceDrop(
  variantId: string,
  wasMinor: number,
  nowMinor: number,
  currency: string
): Promise<number> {
  const waiting = await claimWaiting(variantId, "price_drop");
  const locale = config().DEFAULT_LOCALE;
  const was = formatMoney(money(wasMinor, currency as "USD"), locale);
  const now = formatMoney(money(nowMinor, currency as "USD"), locale);

  for (const row of waiting) {
    await sendMail({
      to: row.email,
      subject: `${row.product_name} is now ${now}`,
      text: [
        `${row.product_name} (${row.sku}) has come down from ${was} to ${now}.`,
        "",
        productUrl(row.slug),
        "",
        "Prices change; this is what it is today."
      ].join("\n")
    });
  }

  return waiting.length;
}
