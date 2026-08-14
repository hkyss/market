import { sql } from "drizzle-orm";
import { asTimestamp, type IntegrationEvent } from "../../domain";
import { db, type Database } from "../database/client";

/** A transaction and the pool both satisfy this, so a caller passes either. */
type Executor = Pick<Database, "execute">;

export interface OutboxAppend {
  append(events: readonly IntegrationEvent[], occurredAt: Date): Promise<void>;
}

/**
 * Events are appended inside the caller's transaction, so a change and the news
 * of it commit together or not at all. Relaying happens afterwards, in the
 * worker, where a broker outage costs a retry rather than the write.
 */
export function outbox(executor: Executor = db()): OutboxAppend {
  return {
    async append(events, occurredAt) {
      if (events.length === 0) return;
      const rows = events.map(
        (event) =>
          sql`(${event.name}, ${JSON.stringify(event.payload)}::jsonb, ${asTimestamp(occurredAt)})`
      );
      await executor.execute(sql`
        INSERT INTO outbox_message (name, payload, occurred_at)
        VALUES ${sql.join(rows, sql`, `)}
      `);
    }
  };
}
