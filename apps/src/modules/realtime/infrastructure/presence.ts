import { randomUUID } from "node:crypto";
import { EPHEMERAL_CHANNEL, redis } from "@/modules/shared";
import type { EphemeralSignal } from "../domain/protocol";

/**
 * Presence is held in Redis with an expiry rather than in a table, so a gateway
 * that dies without saying goodbye stops counting on its own. Nothing reads it
 * back as a fact about the business — it only decides what the widget says.
 */

const KEY_PREFIX = "market:presence:staff:";
const TTL_SECONDS = 30;
const REFRESH_MS = 10_000;

const instanceId = randomUUID();
let staffConnections = 0;
let refresh: NodeJS.Timeout | undefined;

function key(): string {
  return `${KEY_PREFIX}${instanceId}`;
}

async function writeOwnPresence(): Promise<void> {
  if (staffConnections > 0) {
    await redis().set(key(), staffConnections, "EX", TTL_SECONDS);
  } else {
    await redis().del(key());
  }
}

export async function supportOnline(): Promise<boolean> {
  let cursor = "0";
  do {
    const [next, keys] = await redis().scan(cursor, "MATCH", `${KEY_PREFIX}*`, "COUNT", 50);
    if (keys.length > 0) return true;
    cursor = next;
  } while (cursor !== "0");
  return false;
}

async function announce(): Promise<void> {
  const signal: EphemeralSignal = { kind: "support-presence", online: await supportOnline() };
  await redis().publish(EPHEMERAL_CHANNEL, JSON.stringify(signal));
}

export async function staffConnected(): Promise<void> {
  staffConnections += 1;
  await writeOwnPresence();
  if (staffConnections === 1) await announce();
}

export async function staffDisconnected(): Promise<void> {
  staffConnections = Math.max(0, staffConnections - 1);
  await writeOwnPresence();
  if (staffConnections === 0) await announce();
}

export function startPresenceHeartbeat(): void {
  refresh ??= setInterval(() => {
    void writeOwnPresence();
  }, REFRESH_MS);
}

export async function stopPresence(): Promise<void> {
  if (refresh) clearInterval(refresh);
  refresh = undefined;
  staffConnections = 0;
  await redis().del(key());
  await announce();
}
