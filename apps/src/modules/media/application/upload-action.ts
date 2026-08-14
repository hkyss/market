"use server";

import { revalidatePath } from "next/cache";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { AppError, db } from "@/modules/shared";
import { requireStaff } from "@/modules/identity";
import { s3Storage } from "../infrastructure/s3-storage";
import { ingestImage } from "./ingest";

export interface UploadResult {
  readonly ok: boolean;
  readonly message?: string;
}

/**
 * Uploading is a back-office action and re-checks the role, like every other
 * one. The image is ingested first and linked second, so a failed resize never
 * leaves a product pointing at an object that was never stored.
 */
export async function uploadProductImageAction(formData: FormData): Promise<UploadResult> {
  try {
    await requireStaff();

    const productId = z.string().uuid().parse(formData.get("productId"));
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Choose an image" };
    }

    const ingested = await ingestImage(s3Storage(), {
      bytes: new Uint8Array(await file.arrayBuffer()),
      originalName: file.name,
      mimeType: file.type
    });

    await db().execute(sql`
      INSERT INTO product_media (product_id, media_id, sort_order)
      VALUES (
        ${productId}::uuid,
        ${ingested.mediaId}::uuid,
        COALESCE((SELECT max(sort_order) + 1 FROM product_media WHERE product_id = ${productId}::uuid), 0)
      )
      ON CONFLICT (product_id, media_id) DO NOTHING
    `);

    revalidatePath(`/admin/products/${productId}`);
    return { ok: true };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, message: error.message };
    if (error instanceof z.ZodError) return { ok: false, message: "Invalid product" };
    throw error;
  }
}
