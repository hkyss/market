import { sql } from "drizzle-orm";
import { config, db, sendMail } from "@/modules/shared";

interface WaitingRow extends Record<string, unknown> {
  id: string;
  email: string;
  product_name: string;
  slug: string;
  sku: string;
}

/**
 * Tells everyone who asked to hear about this variant, once. The requests are
 * locked and closed in one transaction, so a second restock arriving at the
 * same moment cannot claim the same row and mail the same person twice.
 *
 * Mail is sent after the commit: a relay outage then costs one notification
 * rather than reopening every request and sending them all again.
 */
export async function notifyBackInStock(variantId: string): Promise<number> {
  const waiting = await db().transaction(async (tx) => {
    const rows = await tx.execute<WaitingRow>(sql`
      SELECT s.id, s.payload->>'email' AS email, t.name AS product_name, t.slug, v.sku
      FROM form_submission s
      JOIN variant v ON v.sku = s.payload->>'variantSku'
      JOIN product_translation t ON t.product_id = v.product_id AND t.locale = s.locale
      WHERE s.type = 'back_in_stock'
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

  const base = config().APP_URL.replace(/\/$/, "");
  for (const row of waiting) {
    await sendMail({
      to: row.email,
      subject: `${row.product_name} is back in stock`,
      text: [
        `${row.product_name} (${row.sku}) is available again.`,
        "",
        `${base}/product/${row.slug}`,
        "",
        "Everyone who asked has been told at the same time, so stock may go quickly."
      ].join("\n")
    });
  }

  return waiting.length;
}
