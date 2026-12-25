// Bump the version when the list of precached files changes.
const CACHE = "soundcast-v1";
const FONT_CACHE = "soundcast-fonts-v1";
const SHELL = [
  "./",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/favicon-48.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const keep = [CACHE, FONT_CACHE, "soundcast-songs-v2"]; // the last one belongs to index.html
  event.waitUntil(
    caches.keys()
      // Only touch this app's caches: other sites on the same github.io origin share this storage.
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith("soundcast-") && !keep.includes(k)).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Network first, saved copy when offline. "no-cache" makes the browser ask the server every time:
// GitHub Pages lets it reuse a page for 10 minutes, which would hide a new version of the app.
async function networkFirst(request, cacheKey) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request.url, { cache: "no-cache" });
    if (res.ok) await cache.put(cacheKey, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
    throw err;
  }
}

async function cachedFont(request) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || res.type === "opaque") await cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    const home = new URL("./", self.location).href;
    const isHome = url.origin + url.pathname === home || url.pathname.endsWith("/index.html");
    if (request.mode === "navigate" && !isHome) return;
    event.respondWith(networkFirst(request, isHome ? home : request));
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(cachedFont(request));
  }
  // Songs, covers and search results go straight to the network, untouched.
});
