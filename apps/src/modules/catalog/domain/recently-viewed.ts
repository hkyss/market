/**
 * A browsing trail, not a saved list: it is written without being asked for,
 * so it stays in the browser and is capped. It affects nothing a shopper pays.
 */
export const RECENTLY_VIEWED_LIMIT = 12;

export const RECENTLY_VIEWED_KEY = "recently-viewed";

/** Most recent first, no duplicates, oldest dropped past the cap. */
export function record(
  trail: readonly string[],
  productId: string,
  limit = RECENTLY_VIEWED_LIMIT
): string[] {
  return [productId, ...trail.filter((id) => id !== productId)].slice(0, limit);
}
