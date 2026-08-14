/**
 * A token bucket per connection. Chat is the only thing a shopper can push into
 * the server over this socket, so this is what stops one from pushing it as
 * fast as a loop can write.
 */
export interface Bucket {
  readonly tokens: number;
  readonly updatedAtMs: number;
}

export interface BucketLimits {
  readonly capacity: number;
  readonly refillPerSecond: number;
}

export function newBucket(limits: BucketLimits, nowMs: number): Bucket {
  return { tokens: limits.capacity, updatedAtMs: nowMs };
}

export function take(
  bucket: Bucket,
  limits: BucketLimits,
  nowMs: number
): { readonly allowed: boolean; readonly bucket: Bucket } {
  const elapsedSeconds = Math.max(0, nowMs - bucket.updatedAtMs) / 1000;
  const refilled = Math.min(
    limits.capacity,
    bucket.tokens + elapsedSeconds * limits.refillPerSecond
  );

  if (refilled < 1) {
    return { allowed: false, bucket: { tokens: refilled, updatedAtMs: nowMs } };
  }
  return { allowed: true, bucket: { tokens: refilled - 1, updatedAtMs: nowMs } };
}

export const SAY_LIMITS: BucketLimits = { capacity: 10, refillPerSecond: 0.5 };
export const SIGNAL_LIMITS: BucketLimits = { capacity: 30, refillPerSecond: 5 };
