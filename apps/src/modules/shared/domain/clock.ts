export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(Date.now())
};

/** Deterministic clock for tests; advance it explicitly. */
export function fixedClock(start: Date): Clock & { advance(ms: number): void } {
  let current = start.getTime();
  return {
    now: () => new Date(current),
    advance: (ms: number) => {
      current += ms;
    }
  };
}

/** postgres.js binds text, not Date objects; every timestamp parameter goes through this. */
export function asTimestamp(value: Date): string {
  return value.toISOString();
}

/**
 * Raw SQL results hand timestamps back as strings; every mapping from a row to
 * a model passes through here so a `Date` field really holds one.
 */
export function toDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(String(value));
}
