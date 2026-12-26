const CACHE_PREFIX = 'quantscout-offline-';
const CACHE_NAME = `${CACHE_PREFIX}v6`;
const CORE_ASSETS = [
  './',
  'index.html',
  'styles.css',
  'src/app.js',
  'src/monte-carlo-async.js',
  'src/quant.js',
  'manifest.webmanifest',
  'icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => cache.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.ok && event.request.mode === 'navigate') {
          cache.put(event.request, response.clone());
        }
        return response;
      }).catch(() => (event.request.mode === 'navigate'
        ? cache.match('index.html').then((fallback) => fallback || Response.error())
        : Response.error()));
    })),
  );
});
