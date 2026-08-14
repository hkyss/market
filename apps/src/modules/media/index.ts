import { config } from "@/modules/shared";
import { srcSetFor } from "./domain/storage";

export type { MediaStorage, ImageWidth } from "./domain/storage";
export { IMAGE_WIDTHS, srcSetFor, variantKey } from "./domain/storage";
export { memoryStorage } from "./infrastructure/memory-storage";
export { s3Storage } from "./infrastructure/s3-storage";
export { ingestImage, type IngestedImage } from "./application/ingest";

/** Public URL for a stored object; the bucket and host stay in configuration. */
export function mediaUrl(storageKey: string): string {
  const base = config().S3_PUBLIC_URL.replace(/\/$/, "");
  return `${base}/${config().S3_BUCKET}/${storageKey}`;
}

export function mediaUrlOrUndefined(storageKey: string | undefined): string | undefined {
  return storageKey ? mediaUrl(storageKey) : undefined;
}

/** The `srcset` for an ingested image, so a browser picks its own size. */
export function mediaSrcSet(storageKey: string): string {
  return srcSetFor(storageKey, mediaUrl);
}
