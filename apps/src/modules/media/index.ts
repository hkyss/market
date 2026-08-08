import { config } from "@/modules/shared";

/** Public URL for a stored object; the bucket and host stay in configuration. */
export function mediaUrl(storageKey: string): string {
  const base = config().S3_PUBLIC_URL.replace(/\/$/, "");
  return `${base}/${config().S3_BUCKET}/${storageKey}`;
}

export function mediaUrlOrUndefined(storageKey: string | undefined): string | undefined {
  return storageKey ? mediaUrl(storageKey) : undefined;
}
