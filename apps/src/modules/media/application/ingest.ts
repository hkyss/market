import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { AppError, db } from "@/modules/shared";
import { IMAGE_WIDTHS, variantKey, type MediaStorage } from "../domain/storage";

export interface IngestedImage {
  readonly mediaId: string;
  readonly storageKey: string;
  readonly width: number;
  readonly height: number;
  readonly blurDataUrl: string;
}

const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX_BYTES = 12 * 1024 * 1024;
const BLUR_WIDTH = 16;

async function storeVariants(
  storage: MediaStorage,
  bytes: Uint8Array,
  baseKey: string,
  originalWidth: number
): Promise<void> {
  for (const width of IMAGE_WIDTHS) {
    // Never upscale: a 400px original stays 400px in its 1600 slot, which is
    // what `srcset` expects — a candidate, not a promise of that many pixels.
    const resized = await sharp(Buffer.from(bytes))
      .resize({ width: Math.min(width, originalWidth), withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    await storage.put(variantKey(baseKey, width), resized, "image/webp");
  }
}

/**
 * One upload becomes one `media` row and several stored objects. The checksum
 * is the key, so uploading the same file twice produces no duplicate row — but
 * the objects are still checked, because a row is not evidence that these bytes
 * reached this store.
 *
 * Variants are generated here rather than on request: a storefront should not
 * be resizing an image while a shopper waits for the page.
 */
export async function ingestImage(
  storage: MediaStorage,
  file: { bytes: Uint8Array; originalName: string; mimeType: string }
): Promise<IngestedImage> {
  if (!ACCEPTED.has(file.mimeType)) {
    throw AppError.validation(`Unsupported image type ${file.mimeType}`);
  }
  if (file.bytes.byteLength > MAX_BYTES) {
    throw AppError.validation("Image is larger than 12 MB");
  }

  const checksum = createHash("sha256").update(file.bytes).digest("hex");

  const existing = await db().execute<{
    id: string;
    storage_key: string;
    width: number | null;
    height: number | null;
    blur_data_url: string | null;
  }>(sql`
    SELECT id, storage_key, width, height, blur_data_url FROM media WHERE checksum = ${checksum}
  `);
  const image = sharp(Buffer.from(file.bytes), { failOn: "error" });
  const meta = await image.metadata();
  if (!meta.width || !meta.height) throw AppError.validation("Image could not be read");

  const found = existing[0];
  if (found) {
    // The row says this image is known, which does not mean these bytes are in
    // this store: a different implementation, or an upload that failed after
    // the insert, both leave a row pointing at nothing.
    if (!(await storage.has(variantKey(found.storage_key, IMAGE_WIDTHS[0])))) {
      await storeVariants(storage, file.bytes, found.storage_key, meta.width);
    }
    return {
      mediaId: found.id,
      storageKey: found.storage_key,
      width: Number(found.width ?? 0),
      height: Number(found.height ?? 0),
      blurDataUrl: found.blur_data_url ?? ""
    };
  }

  const baseKey = `images/${checksum.slice(0, 2)}/${checksum}`;
  await storeVariants(storage, file.bytes, baseKey, meta.width);

  const blur = await sharp(Buffer.from(file.bytes))
    .resize({ width: BLUR_WIDTH })
    .webp({ quality: 40 })
    .toBuffer();
  const blurDataUrl = `data:image/webp;base64,${blur.toString("base64")}`;

  const inserted = await db().execute<{ id: string }>(sql`
    INSERT INTO media (kind, storage_key, original_name, mime_type, size_bytes,
                       width, height, blur_data_url, checksum)
    VALUES ('image', ${baseKey}, ${file.originalName}, ${file.mimeType},
            ${file.bytes.byteLength}, ${meta.width}, ${meta.height},
            ${blurDataUrl}, ${checksum})
    RETURNING id
  `);
  const mediaId = inserted[0]?.id;
  if (!mediaId) throw AppError.conflict("Image could not be recorded");

  return { mediaId, storageKey: baseKey, width: meta.width, height: meta.height, blurDataUrl };
}
