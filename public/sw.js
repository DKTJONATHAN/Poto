const CACHE_PREFIX = "poto-pwa-";
const CACHE_VERSION = "v2";
const SHELL_CACHE = CACHE_PREFIX + CACHE_VERSION;
const APP_SHELL = ["/", "/site.webmanifest", "/logo.jpg", "/poto-icon-192.svg", "/poto-icon-512.svg", "/offline.html"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const shellResponse = await fetch("/");
    if (!shellResponse.ok) throw new Error("Poto app shell could not be cached");
    const html = await shellResponse.clone().text();
    await cache.put("/", shellResponse);
    const builtAssets = [...html.matchAll(/(?:src|href)="([^"]*\\/assets\\/[^"]+)"/g)]
      .map(match => match[1]);
    await cache.addAll(APP_SHELL.filter(path => path !== "/"));
    if (builtAssets.length) await cache.addAll(builtAssets);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache account data, feeds, messages, uploads or other API responses.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put("/", copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/")) || (await caches.match("/offline.html"))
    );
    return;
  }

  if (url.pathname.startsWith("/assets/") || url.pathname === "/logo.jpg" || url.pathname === "/site.webmanifest") {
    event.respondWith(
      caches.match(request).then(cached => {
        const network = fetch(request).then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }
});
