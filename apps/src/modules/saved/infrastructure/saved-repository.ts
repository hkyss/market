import { sql } from "drizzle-orm";
import { db } from "@/modules/shared";
import { LIST_LIMITS, type SavedList } from "../domain/lists";

export async function savedIds(customerId: string, list: SavedList): Promise<string[]> {
  const rows = await db().execute<{ product_id: string }>(sql`
    SELECT product_id FROM saved_item
    WHERE customer_id = ${customerId}::uuid AND list = ${list}
    ORDER BY created_at DESC
    LIMIT ${LIST_LIMITS[list]}
  `);
  return rows.map((row) => row.product_id);
}

export async function addSaved(
  customerId: string,
  list: SavedList,
  productId: string
): Promise<void> {
  await db().execute(sql`
    INSERT INTO saved_item (customer_id, list, product_id)
    VALUES (${customerId}::uuid, ${list}, ${productId}::uuid)
    ON CONFLICT DO NOTHING
  `);
}

export async function removeSaved(
  customerId: string,
  list: SavedList,
  productId: string
): Promise<void> {
  await db().execute(sql`
    DELETE FROM saved_item
    WHERE customer_id = ${customerId}::uuid AND list = ${list} AND product_id = ${productId}::uuid
  `);
}

export async function clearSaved(customerId: string, list: SavedList): Promise<void> {
  await db().execute(sql`
    DELETE FROM saved_item WHERE customer_id = ${customerId}::uuid AND list = ${list}
  `);
}

/**
 * Folds a guest's local list into the account without dropping what was already
 * saved there; the newest entries win once the limit is reached.
 */
export async function mergeSaved(
  customerId: string,
  list: SavedList,
  productIds: readonly string[]
): Promise<void> {
  for (const productId of productIds.slice(0, LIST_LIMITS[list])) {
    await addSaved(customerId, list, productId);
  }
}
