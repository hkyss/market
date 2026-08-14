import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import {
  channelsFor,
  closeDatabase,
  closeRedis,
  conversationChannel,
  EPHEMERAL_CHANNEL,
  EVENT_CHANNEL,
  redis,
  redisSubscriber,
  type IntegrationEvent
} from "@/modules/shared";
import { appendMessage, conversationIdsFor, markRead } from "@/modules/support";
import {
  MAX_CHANNELS_PER_CONNECTION,
  parseClientMessage,
  REALTIME_PATH,
  type EphemeralSignal,
  type ServerMessage
} from "../domain/protocol";
import { newBucket, take, SAY_LIMITS, SIGNAL_LIMITS, type Bucket } from "../domain/rate-limit";
import { grantable, maySubscribe, resolveChannel, type Viewer } from "../domain/subscription";
import {
  staffConnected,
  staffDisconnected,
  startPresenceHeartbeat,
  stopPresence,
  supportOnline
} from "./presence";
import { viewerFromCookieHeader } from "./viewer";

const PORT = Number(process.env.REALTIME_PORT ?? 3001);
const HEARTBEAT_MS = 30_000;

interface Connection {
  readonly socket: WebSocket;
  /**
   * Resolved once when the connection is accepted, and re-read only when a
   * conversation is refused — a shopper who opens the chat mid-connection has
   * one the gateway has not heard of yet.
   */
  viewer: Viewer;
  /**
   * Concrete channel to the name the client used for it. They differ only for
   * the cart alias, whose token the browser is deliberately not told.
   */
  readonly channels: Map<string, string>;
  alive: boolean;
  say: Bucket;
  signal: Bucket;
}

const connections = new Set<Connection>();

function send(connection: Connection, message: ServerMessage): void {
  if (connection.socket.readyState === connection.socket.OPEN) {
    connection.socket.send(JSON.stringify(message));
  }
}

/** Delivery is best-effort by design: see ADR-0006. */
function broadcast(channel: string, message: ServerMessage, except?: Connection): void {
  for (const connection of connections) {
    if (connection === except) continue;
    if (connection.channels.has(channel)) send(connection, message);
  }
}

function fanOutEvent(event: IntegrationEvent): void {
  for (const channel of channelsFor(event)) {
    for (const connection of connections) {
      const asRequested = connection.channels.get(channel);
      if (asRequested) send(connection, { type: "event", channel: asRequested, event });
    }
  }
}

function fanOutSignal(signal: EphemeralSignal): void {
  if (signal.kind === "support-presence") {
    for (const connection of connections) {
      send(connection, { type: "support", online: signal.online });
    }
    return;
  }
  broadcast(conversationChannel(signal.conversationId), {
    type: "typing",
    conversationId: signal.conversationId,
    who: signal.who
  });
}

async function handleClientMessage(connection: Connection, raw: string): Promise<void> {
  const message = parseClientMessage(raw);
  if (!message) return;

  const now = Date.now();

  switch (message.type) {
    case "ping":
      send(connection, { type: "pong" });
      return;

    case "subscribe": {
      let { granted, denied } = grantable(connection.viewer, message.channels);

      if (denied.some((channel) => channel.startsWith("conversation:"))) {
        connection.viewer = {
          ...connection.viewer,
          conversationIds: await conversationIdsFor({
            ...(connection.viewer.customerId ? { customerId: connection.viewer.customerId } : {}),
            ...(connection.viewer.cartToken ? { cartToken: connection.viewer.cartToken } : {})
          })
        };
        ({ granted, denied } = grantable(connection.viewer, message.channels));
      }

      for (const grant of granted) {
        if (connection.channels.size >= MAX_CHANNELS_PER_CONNECTION) break;
        connection.channels.set(grant.concrete, grant.requested);
      }
      send(connection, {
        type: "subscribed",
        channels: granted.map((grant) => grant.requested),
        denied
      });
      return;
    }

    case "unsubscribe":
      for (const name of message.channels) {
        const concrete = resolveChannel(connection.viewer, name);
        if (concrete) connection.channels.delete(concrete);
      }
      return;

    case "typing": {
      const limited = take(connection.signal, SIGNAL_LIMITS, now);
      connection.signal = limited.bucket;
      if (!limited.allowed) return;
      if (!maySubscribe(connection.viewer, conversationChannel(message.conversationId))) return;

      const signal: EphemeralSignal = {
        kind: "typing",
        conversationId: message.conversationId,
        who: connection.viewer.isStaff ? "staff" : "shopper"
      };
      await redis().publish(EPHEMERAL_CHANNEL, JSON.stringify(signal));
      return;
    }

    case "read": {
      if (!maySubscribe(connection.viewer, conversationChannel(message.conversationId))) return;
      await markRead(message.conversationId, connection.viewer.isStaff ? "staff" : "shopper");
      return;
    }

    case "say": {
      const limited = take(connection.say, SAY_LIMITS, now);
      connection.say = limited.bucket;
      if (!limited.allowed) {
        send(connection, { type: "error", message: "Too many messages — slow down." });
        return;
      }

      const body = message.body.trim();
      if (body.length === 0) return;
      if (!maySubscribe(connection.viewer, conversationChannel(message.conversationId))) {
        send(connection, { type: "error", message: "That conversation is not yours." });
        return;
      }

      const stored = await appendMessage({
        conversationId: message.conversationId,
        author: connection.viewer.isStaff ? "staff" : "shopper",
        body
      });
      // The message itself arrives through the outbox like every other event;
      // this only tells the sender their draft was accepted.
      send(connection, { type: "accepted", nonce: message.nonce, messageId: stored.id });
      return;
    }
  }
}

// One connection per subscription: a Redis client in subscribe mode can do
// nothing else, so publishing goes through the ordinary shared client.
const events = redisSubscriber();
const signals = redisSubscriber();

async function onUpgrade(
  wss: WebSocketServer,
  request: IncomingMessage,
  socket: Duplex,
  head: Buffer
): Promise<void> {
  const viewer = await viewerFromCookieHeader(request.headers.cookie);

  wss.handleUpgrade(request, socket, head, (ws) => {
    const connection: Connection = {
      socket: ws,
      viewer,
      channels: new Map(),
      alive: true,
      say: newBucket(SAY_LIMITS, Date.now()),
      signal: newBucket(SIGNAL_LIMITS, Date.now())
    };
    connections.add(connection);

    ws.on("pong", () => {
      connection.alive = true;
    });

    ws.on("message", (data) => {
      void handleClientMessage(connection, data.toString()).catch((error: unknown) => {
        console.error("[realtime] message failed", error);
        send(connection, { type: "error", message: "That did not work." });
      });
    });

    ws.on("close", () => {
      connections.delete(connection);
      if (viewer.isStaff) void staffDisconnected();
    });

    send(connection, {
      type: "ready",
      viewer: { isStaff: viewer.isStaff, isSignedIn: Boolean(viewer.customerId) }
    });

    if (viewer.isStaff) void staffConnected();
    void supportOnline().then((online) => send(connection, { type: "support", online }));
  });
}

function health(_request: IncomingMessage, response: ServerResponse): void {
  response.writeHead(204).end();
}

async function main(): Promise<void> {
  const server = createServer((request, response) => {
    if (request.url === "/health") return health(request, response);
    response.writeHead(404).end();
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const path = (request.url ?? "").split("?")[0];
    if (path !== REALTIME_PATH) {
      socket.destroy();
      return;
    }
    void onUpgrade(wss, request, socket, head).catch((error: unknown) => {
      console.error("[realtime] upgrade failed", error);
      socket.destroy();
    });
  });

  await events.subscribe(EVENT_CHANNEL);
  await signals.subscribe(EPHEMERAL_CHANNEL);

  events.on("message", (_channel, payload) => {
    try {
      fanOutEvent(JSON.parse(payload) as IntegrationEvent);
    } catch (error) {
      console.error("[realtime] bad event", error);
    }
  });

  signals.on("message", (_channel, payload) => {
    try {
      fanOutSignal(JSON.parse(payload) as EphemeralSignal);
    } catch (error) {
      console.error("[realtime] bad signal", error);
    }
  });

  // A browser that vanishes without closing leaves a socket that looks open;
  // without this the connection set grows until the process is restarted.
  const heartbeat = setInterval(() => {
    for (const connection of connections) {
      if (!connection.alive) {
        connection.socket.terminate();
        connections.delete(connection);
        continue;
      }
      connection.alive = false;
      connection.socket.ping();
    }
  }, HEARTBEAT_MS);

  startPresenceHeartbeat();

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[realtime] listening on :${PORT}${REALTIME_PATH}`);
  });

  const shutdown = async (): Promise<void> => {
    clearInterval(heartbeat);
    for (const connection of connections) connection.socket.close(1001, "Server stopping");
    await stopPresence();
    await events.quit();
    await signals.quit();
    await closeRedis();
    await closeDatabase();
    server.close(() => process.exit(0));
  };

  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
}

void main();
