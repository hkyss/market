import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The service worker cannot be exercised by clicking: it runs in its own global
 * scope, and no test browser here will register one. It is evaluated in a fake
 * scope instead, which at least keeps its message handling honest — this file
 * is otherwise the only code in the repository nothing covers.
 */

// Vitest runs from the app root; import.meta.url is not a file URL after the
// jsdom transform, so the path is taken from the working directory.
const SOURCE = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");

interface Handlers {
  [event: string]: (event: Record<string, unknown>) => void;
}

interface Scope {
  handlers: Handlers;
  showNotification: ReturnType<typeof vi.fn>;
  openWindow: ReturnType<typeof vi.fn>;
  matchAllResult: { url: string; focus: ReturnType<typeof vi.fn> }[];
}

function evaluateWorker(): Scope {
  const handlers: Handlers = {};
  const showNotification = vi.fn(() => Promise.resolve());
  const openWindow = vi.fn(() => Promise.resolve());
  const scope: Scope = { handlers, showNotification, openWindow, matchAllResult: [] };

  const self = {
    addEventListener: (name: string, handler: Handlers[string]) => {
      handlers[name] = handler;
    },
    skipWaiting: () => Promise.resolve(),
    registration: { showNotification },
    clients: {
      claim: () => Promise.resolve(),
      matchAll: () => Promise.resolve(scope.matchAllResult),
      openWindow
    }
  };

  runInNewContext(SOURCE, {
    self,
    caches: {
      open: () => Promise.resolve({ addAll: () => Promise.resolve() }),
      keys: () => Promise.resolve([]),
      match: () => Promise.resolve(undefined),
      delete: () => Promise.resolve(true)
    },
    fetch: () => Promise.reject(new Error("offline")),
    Response: { error: () => "response-error" },
    console
  });

  return scope;
}

describe("service worker", () => {
  let worker: Scope;

  beforeEach(() => {
    worker = evaluateWorker();
  });

  it("registers exactly the events it exists for", () => {
    expect(Object.keys(worker.handlers).sort()).toEqual([
      "activate",
      "fetch",
      "install",
      "notificationclick",
      "push"
    ]);
  });

  it("leaves anything that is not a navigation to the network", () => {
    const respondWith = vi.fn();
    worker.handlers.fetch?.({ request: { mode: "cors" }, respondWith });
    // A price or a stock count must never be answered from a cache.
    expect(respondWith).not.toHaveBeenCalled();
  });

  it("takes over a navigation, so it can fall back when the network is gone", () => {
    const respondWith = vi.fn();
    worker.handlers.fetch?.({ request: { mode: "navigate" }, respondWith });
    expect(respondWith).toHaveBeenCalledOnce();
  });

  it("shows what the server sent", async () => {
    const waits: unknown[] = [];
    worker.handlers.push?.({
      data: { json: () => ({ title: "Order R-1", body: "Now shipped.", url: "/account/orders" }) },
      waitUntil: (promise: unknown) => waits.push(promise)
    });
    await Promise.all(waits);

    expect(worker.showNotification).toHaveBeenCalledWith("Order R-1", {
      body: "Now shipped.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: "/account/orders" },
      tag: "/account/orders"
    });
  });

  it("ignores a push carrying nothing, and one carrying nonsense", () => {
    worker.handlers.push?.({ waitUntil: () => undefined });
    worker.handlers.push?.({
      data: {
        json: () => {
          throw new SyntaxError("not json");
        }
      },
      waitUntil: () => undefined
    });
    expect(worker.showNotification).not.toHaveBeenCalled();
  });

  it("focuses a tab already showing the target rather than opening another", async () => {
    const focus = vi.fn();
    worker.matchAllResult = [{ url: "http://shop.test/account/orders", focus }];

    const waits: unknown[] = [];
    worker.handlers.notificationclick?.({
      notification: { close: vi.fn(), data: { url: "/account/orders" } },
      waitUntil: (promise: unknown) => waits.push(promise)
    });
    await Promise.all(waits);

    expect(focus).toHaveBeenCalledOnce();
    expect(worker.openWindow).not.toHaveBeenCalled();
  });

  it("opens a window when no tab is showing it", async () => {
    worker.matchAllResult = [{ url: "http://shop.test/catalog", focus: vi.fn() }];

    const waits: unknown[] = [];
    worker.handlers.notificationclick?.({
      notification: { close: vi.fn(), data: { url: "/account/orders" } },
      waitUntil: (promise: unknown) => waits.push(promise)
    });
    await Promise.all(waits);

    expect(worker.openWindow).toHaveBeenCalledWith("/account/orders");
  });
});
