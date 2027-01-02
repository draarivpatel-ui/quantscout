const CACHE_PREFIX = 'quantscout-offline-';
const CACHE_NAME = `${CACHE_PREFIX}v24`;
const CORE_ASSETS = [
  './',
  'index.html',
  'styles.css',
  'src/app.js',
  'src/monte-carlo-async.js',
  'src/quant.js',
  'src/regime-correlation.js',
  'src/withdrawal.js',
  'src/drawdown-recovery.js',
  'src/rolling-windows.js',
  'src/sequence-cohorts.js',
  'manifest.webmanifest',
  'icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS.map((asset) => new Request(asset, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigate = event.request.mode === 'navigate';

  // Build the cache lookup and network fetch chain once. Both respondWith and
  // waitUntil chain off this same promise so the cache write lifetime is
  // registered synchronously during fetch dispatch, never inside a .then().
  const resolution = caches.open(CACHE_NAME).then((cache) =>
    cache.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return { response: cached, cache, shouldCache: false };
      return fetch(event.request).then(
        (response) => ({
          response,
          cache,
          shouldCache: Boolean(response && response.ok && isNavigate),
        }),
        () => ({ response: null, cache, shouldCache: false }),
      );
    }),
  );

  if (isNavigate) {
    event.waitUntil(
      resolution.then(({ response, cache, shouldCache }) => {
        if (shouldCache && cache) {
          return cache.put(event.request, response.clone());
        }
        return undefined;
      }),
    );
  }

  event.respondWith(
    resolution.then(({ response, cache }) => {
      if (response) return response;
      if (isNavigate && cache) {
        return cache.match('index.html').then((fallback) => fallback || Response.error());
      }
      return Response.error();
    }),
  );
});
