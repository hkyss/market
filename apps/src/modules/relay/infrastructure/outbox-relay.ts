import { sql } from "drizzle-orm";
import { db, EVENT_CHANNEL, redis, systemClock, type IntegrationEvent } from "@/modules/shared";
import type { EventRegistry } from "@/modules/shared";

const BATCH_SIZE = 100;
const MAX_ATTEMPTS = 8;

interface OutboxRow extends Record<string, unknown> {
  id: string;
  name: string;
  payload: Record<string, unknown>;
}

/**
 * `SKIP LOCKED` keeps a stray second process from blocking on rows this one
 * already holds, and `attempts` is incremented on claim so a message that
 * reliably crashes a subscriber eventually stops being retried.
 */
async function claimBatch(): Promise<OutboxRow[]> {
  return db().execute<OutboxRow>(sql`
    WITH claimed AS (
      SELECT id FROM outbox_message
      WHERE published_at IS NULL AND attempts < ${MAX_ATTEMPTS}
      ORDER BY occurred_at
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE outbox_message m
    SET attempts = m.attempts + 1
    FROM claimed
    WHERE m.id = claimed.id
    RETURNING m.id, m.name, m.payload
  `);
}

async function markPublished(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  await db().execute(sql`
    UPDATE outbox_message SET published_at = now(), last_error = NULL
    WHERE id = ANY(${sql.param(ids)}::uuid[])
  `);
}

async function markFailed(ids: readonly string[], reason: string): Promise<void> {
  if (ids.length === 0) return;
  await db().execute(sql`
    UPDATE outbox_message SET last_error = ${reason.slice(0, 500)}
    WHERE id = ANY(${sql.param(ids)}::uuid[])
  `);
}

/**
 * One message goes two ways: to Redis, where the gateway decides which browsers
 * care, and to any subscriber registered in this process. A subscriber that
 * throws leaves the row unpublished, so it is retried rather than lost.
 */
async function deliver(row: OutboxRow, registry: EventRegistry): Promise<void> {
  const event = { name: row.name, payload: row.payload } as IntegrationEvent;
  await redis().publish(EVENT_CHANNEL, JSON.stringify(event));

  for (const handler of registry.handlersFor(row.name)) {
    await handler({ name: row.name, payload: row.payload, occurredAt: systemClock.now() });
  }
}

/** Returns how many messages were relayed, so the caller knows whether to idle. */
export async function drainOutbox(registry: EventRegistry): Promise<number> {
  const rows = await claimBatch();
  if (rows.length === 0) return 0;

  const delivered: string[] = [];
  const failed: string[] = [];
  let firstError = "";

  for (const row of rows) {
    try {
      await deliver(row, registry);
      delivered.push(row.id);
    } catch (error) {
      failed.push(row.id);
      firstError ||= error instanceof Error ? error.message : String(error);
    }
  }

  await markPublished(delivered);
  await markFailed(failed, firstError);
  return delivered.length;
}
