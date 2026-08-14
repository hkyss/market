import Redis from "ioredis";
import { config } from "../config";

/**
 * Every relayed event goes to one Redis channel. Deciding which browsers care
 * is the gateway's job, so the worker never has to know the connection map.
 */
export const EVENT_CHANNEL = "market:events";

/**
 * Signals that are worth delivering now and worthless a second later — someone
 * typing, support coming online. These never touch the outbox: losing one costs
 * nothing, and storing one would outlive its meaning.
 */
export const EPHEMERAL_CHANNEL = "market:ephemeral";

let client: Redis | undefined;

export function redis(): Redis {
  client ??= new Redis({
    host: config().REDIS_HOST,
    port: config().REDIS_PORT,
    // The worker and the gateway are long-lived; a failed command should wait
    // for the connection to come back rather than reject and lose the event.
    maxRetriesPerRequest: null
  });
  return client;
}

/** Subscribing puts a connection into a mode where it can do nothing else. */
export function redisSubscriber(): Redis {
  return redis().duplicate();
}

export async function closeRedis(): Promise<void> {
  await client?.quit();
  client = undefined;
}
