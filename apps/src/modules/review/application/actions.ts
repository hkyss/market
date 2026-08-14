"use server";

import { revalidatePath } from "next/cache";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { AppError, db, outbox, systemClock } from "@/modules/shared";
import { ingestImage, s3Storage } from "@/modules/media";
import { currentCustomer } from "@/modules/identity";

const schema = z.object({
  productId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().max(140).optional(),
  body: z.string().min(20).max(4000)
});

export interface ReviewResult {
  readonly ok: boolean;
  readonly reason?: "unauthenticated" | "duplicate" | "invalid";
  readonly message?: string;
}

const MAX_PHOTOS = 4;

async function ingestPhotos(entries: readonly FormDataEntryValue[]): Promise<string[]> {
  const files = entries
    .filter((entry): entry is File => entry instanceof File && entry.size > 0)
    .slice(0, MAX_PHOTOS);

  const ids: string[] = [];
  for (const file of files) {
    const ingested = await ingestImage(s3Storage(), {
      bytes: new Uint8Array(await file.arrayBuffer()),
      originalName: file.name,
      mimeType: file.type
    });
    ids.push(ingested.mediaId);
  }
  return ids;
}

/**
 * A review is written by a Customer and always lands in moderation; the
 * verified-purchase flag is derived at approval time, never claimed here.
 */
export async function submitReviewAction(formData: FormData): Promise<ReviewResult> {
  const customer = await currentCustomer();
  if (!customer) return { ok: false, reason: "unauthenticated" };

  const parsed = schema.safeParse({
    productId: formData.get("productId"),
    rating: formData.get("rating"),
    title: String(formData.get("title") ?? "").trim() || undefined,
    body: String(formData.get("body") ?? "").trim()
  });
  if (!parsed.success) {
    return {
      ok: false,
      reason: "invalid",
      message: parsed.error.issues[0]?.message ?? "Invalid review"
    };
  }

  // Photographs are ingested before the review row exists: a failed resize then
  // costs the reviewer a retry rather than leaving a stored review pointing at
  // objects that were never written.
  let photoIds: string[];
  try {
    photoIds = await ingestPhotos(formData.getAll("photos"));
  } catch (error) {
    return {
      ok: false,
      reason: "invalid",
      message: error instanceof AppError ? error.message : "That image could not be read"
    };
  }

  const reviewId = await db().transaction(async (tx) => {
    const inserted = await tx.execute<{ id: string }>(sql`
      INSERT INTO review (product_id, customer_id, rating, title, body, status)
      VALUES (${parsed.data.productId}::uuid, ${customer.id}::uuid, ${parsed.data.rating},
              ${parsed.data.title ?? null}, ${parsed.data.body}, 'pending')
      ON CONFLICT (product_id, customer_id) DO NOTHING
      RETURNING id
    `);
    const id = inserted[0]?.id;
    if (!id) return undefined;

    for (const [index, mediaId] of photoIds.entries()) {
      await tx.execute(sql`
        INSERT INTO review_media (review_id, media_id, sort_order)
        VALUES (${id}::uuid, ${mediaId}::uuid, ${index})
        ON CONFLICT (review_id, media_id) DO NOTHING
      `);
    }

    await outbox(tx).append(
      [{ name: "review.submitted", payload: { reviewId: id, productId: parsed.data.productId } }],
      systemClock.now()
    );
    return id;
  });

  if (!reviewId) return { ok: false, reason: "duplicate" };

  revalidatePath("/admin/reviews");
  return { ok: true };
}
