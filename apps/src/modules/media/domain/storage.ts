/**
 * Where bytes live. A port with two implementations that both run: S3-compatible
 * storage for the application, and an in-memory store for tests, which would
 * otherwise need MinIO to be up before a single assertion could run.
 */
export interface MediaStorage {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Whether the object is there; used by tests and by the ingest guard. */
  has(key: string): Promise<boolean>;
}

/** Widths generated for every uploaded image, smallest first. */
export const IMAGE_WIDTHS = [320, 640, 1024, 1600] as const;

export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

/**
 * Variants are addressed by convention rather than by extra rows: the base key
 * identifies the image, and a suffix identifies the size. One row per image
 * stays one row however many sizes are generated.
 */
export function variantKey(baseKey: string, width: ImageWidth): string {
  return `${baseKey}-${width}.webp`;
}

export function srcSetFor(baseKey: string, url: (key: string) => string): string {
  return IMAGE_WIDTHS.map((width) => `${url(variantKey(baseKey, width))} ${width}w`).join(", ");
}
