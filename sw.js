const cacheName = "duty-classic-4.0.0-preview";
const shell = [
  "./index.html",
  "./manifest.webmanifest",
  "./telegram.html",
  "./icon-192.png",
  "./icon-512.png",
].map((p) => new URL(p, self.registration.scope).href);
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(shell);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("duty-classic-") && k !== cacheName)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === self.registration.scope ? shell[0] : url.href;
  if (e.request.method !== "GET" || !shell.includes(key)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(e.request, {
          signal: AbortSignal.timeout?.(4000),
        });
        if (response.ok) {
          await cache.put(key, response.clone());
          return response;
        }
        return (await cache.match(key)) || response;
      } catch {
        return (await cache.match(key)) || Response.error();
      }
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: "window" });
      const page = pages.find((c) => c.url.startsWith(self.registration.scope));
      return page
        ? page.focus()
        : self.clients.openWindow(self.registration.scope);
    })(),
  );
});
