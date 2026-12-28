/* EstateFlow Service Worker — offline shell + fast repeat loads (PWA).
   Version is bumped on every release so returning visitors get the new build. */
const CACHE_NAME = 'estateflow-v10';
const OFFLINE_URL = 'index.html';
const PRECACHE = [OFFLINE_URL, 'manifest.json', 'assets/brand/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Navigations: network-first so the site is never stale when online.
   Hashed assets: cache-first (immutable). Everything else: straight to the network
   so a new release can never be pinned by an old cache entry. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match(OFFLINE_URL)))
    );
    return;
  }

  const url = new URL(req.url);
  const isHashedAsset = url.origin === self.location.origin && /\/assets\/.+-[A-Za-z0-9_-]{8}\.(js|css)$/.test(url.pathname);
  if (!isHashedAsset) return;

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
    )
  );
});
