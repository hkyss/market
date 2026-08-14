import { describe, expect, it } from "vitest";
import { newBucket, take, type BucketLimits } from "./rate-limit";

const limits: BucketLimits = { capacity: 3, refillPerSecond: 1 };

describe("rate limit", () => {
  it("allows a burst up to the capacity and then refuses", () => {
    let bucket = newBucket(limits, 0);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = take(bucket, limits, 0);
      expect(result.allowed).toBe(true);
      bucket = result.bucket;
    }
    expect(take(bucket, limits, 0).allowed).toBe(false);
  });

  it("refills over time", () => {
    let bucket = newBucket(limits, 0);
    for (let attempt = 0; attempt < 3; attempt += 1) bucket = take(bucket, limits, 0).bucket;

    expect(take(bucket, limits, 500).allowed).toBe(false);
    expect(take(bucket, limits, 1_000).allowed).toBe(true);
  });

  it("never refills past the capacity, however long the connection idles", () => {
    const bucket = newBucket(limits, 0);
    let idle = take(bucket, limits, 3_600_000).bucket;
    expect(idle.tokens).toBe(limits.capacity - 1);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      idle = take(idle, limits, 3_600_000).bucket;
    }
    expect(take(idle, limits, 3_600_000).allowed).toBe(false);
  });

  it("treats a clock that goes backwards as no time passing", () => {
    let bucket = newBucket(limits, 10_000);
    for (let attempt = 0; attempt < 3; attempt += 1) bucket = take(bucket, limits, 10_000).bucket;
    expect(take(bucket, limits, 0).allowed).toBe(false);
  });
});
