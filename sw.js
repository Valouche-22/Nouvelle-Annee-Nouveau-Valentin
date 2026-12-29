const CACHE_NAME = 'nouveau-valentin-shell-v3';
const DATA_CACHE = 'nouveau-valentin-data-v3';
const MEDIA_CACHE = 'nouveau-valentin-media-v3';
const FONT_CACHE = 'nouveau-valentin-fonts-v3';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './css/workout.css',
  './js/app.js',
  './js/data.js',
  './js/date.js',
  './js/groceries.js',
  './js/history.js',
  './js/meal.js',
  './js/media.js',
  './js/recap.js',
  './js/store.js',
  './js/timeline.js',
  './js/ui.js',
  './js/workout.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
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
  const keep = new Set([CACHE_NAME, DATA_CACHE, MEDIA_CACHE, FONT_CACHE]);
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

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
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

  // Always prefer fresh network data for daily planning & exercise library
  if (
    url.origin === self.location.origin &&
    (url.pathname.endsWith('/data/planning.json') || url.pathname.endsWith('/data/exercises.json'))
  ) {
    event.respondWith(networkFirst(request, DATA_CACHE));
    return;
  }

  // On-demand cache for posters & videos (avoid caching partial 206 range responses)
  if (
    url.origin === self.location.origin &&
    (url.pathname.includes('/assets/videos/') || url.pathname.includes('/assets/images/'))
  ) {
    if (request.headers.has('range')) return;
    event.respondWith(staleWhileRevalidate(request, MEDIA_CACHE));
    return;
  }

  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(staleWhileRevalidate(request, FONT_CACHE));
    return;
  }

  if (url.origin === self.location.origin) {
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
  }
});
