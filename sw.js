const CACHE_NAME = 'mon-programme-shell-v6';
const DATA_CACHE = 'mon-programme-data-v6';
const MEDIA_CACHE = 'mon-programme-media-v6';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/fonts.css',
  './css/tokens.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './css/workout.css',
  './js/app.js',
  './js/data.js',
  './js/date.js',
  './js/feedback.js',
  './js/groceries.js',
  './js/history.js',
  './js/library.js',
  './js/meal.js',
  './js/media.js',
  './js/recap.js',
  './js/store.js',
  './js/ui.js',
  './js/workout.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/fonts/manrope-700-normal-latin.woff2',
  './assets/fonts/manrope-800-normal-latin.woff2',
  './assets/fonts/dm-sans-400-normal-latin.woff2',
  './assets/fonts/dm-sans-500-normal-latin.woff2',
  './assets/fonts/dm-sans-600-normal-latin.woff2',
  './assets/fonts/dm-sans-700-normal-latin.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CACHE_NAME, DATA_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await fetch(request, { cache: 'no-store' });
    if (fresh && fresh.ok) {
      cache.put(request, fresh.clone());
    }
    return fresh;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error('Offline and no cached response');
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh && fresh.ok) {
    cache.put(request, fresh.clone());
  }
  return fresh;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  return cached || (await networkPromise) || new Response('', { status: 503 });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always prefer fresh network data for daily planning & 120-exercise database
  if (
    url.pathname.endsWith('/data/planning.json') ||
    url.pathname.endsWith('/data/exercises.json')
  ) {
    event.respondWith(networkFirst(request, DATA_CACHE));
    return;
  }

  // Aggressive cache for stable posters, videos (non-range), and self-hosted fonts
  if (
    url.pathname.includes('/assets/videos/') ||
    url.pathname.includes('/assets/images/') ||
    url.pathname.includes('/assets/fonts/')
  ) {
    if (request.headers.has('range')) return;
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', res.clone()));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(staleWhileRevalidate(request, CACHE_NAME));
});
