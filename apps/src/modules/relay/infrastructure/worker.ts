import { closeDatabase, closeMailer, closeRedis, EVENT_CHANNEL } from "@/modules/shared";
import { storeSubscriptions } from "../application/subscriptions";
import { drainOutbox } from "./outbox-relay";

/**
 * Relays the outbox. Exactly one of these runs: two draining the same table
 * would deliver every event twice, which is why the gateway that browsers
 * connect to is a separate service and this one is not scaled.
 */

const IDLE_INTERVAL_MS = 400;
const BACKOFF_MS = 2_000;

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  const registry = storeSubscriptions();
  let running = true;
  const stop = (): void => {
    running = false;
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);

  console.log(`[relay] draining outbox into ${EVENT_CHANNEL}`);

  while (running) {
    try {
      const relayed = await drainOutbox(registry);
      if (relayed === 0) await sleep(IDLE_INTERVAL_MS);
    } catch (error) {
      // Reaching here means the database or the broker is unavailable, not that
      // a message is bad: the batch stays claimed and is retried.
      console.error("[relay]", error);
      await sleep(BACKOFF_MS);
    }
  }

  console.log("[relay] stopping");
  await closeMailer();
  await closeRedis();
  await closeDatabase();
}

void main();
