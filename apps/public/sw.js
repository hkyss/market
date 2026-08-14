/*
 * Deliberately small. It exists to make the shop installable, to keep a
 * navigation from failing outright when the network is gone, and to receive
 * push notifications — not to cache the catalogue, whose prices and stock must
 * never be served from yesterday.
 */

const SHELL_CACHE = "shell-v1";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

/*
 * Network only, with an offline page as the last resort for a navigation.
 * Anything else — a price, a stock count, a cart — is left to fail, because a
 * stale answer here is worse than an honest error.
 */
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;

  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(OFFLINE_URL).then((cached) => cached ?? Response.error())
    )
  );
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let message;
  try {
    message = event.data.json();
  } catch {
    return;
  }

  event.waitUntil(
    self.registration.showNotification(message.title ?? "Resonant", {
      body: message.body ?? "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: message.url ?? "/" },
      // One notification per order rather than a pile of them.
      tag: message.url ?? "resonant"
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url ?? "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Reuse a tab that is already open rather than piling up windows.
      for (const client of clients) {
        if (client.url.includes(target) && "focus" in client) return client.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
