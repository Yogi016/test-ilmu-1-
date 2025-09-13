/*
  Basic Service Worker for offline support and runtime caching.
  - App shell: cache-first
  - CDN modules/fonts: stale-while-revalidate
  - Supabase GET: network-first with cache fallback
  Notes:
  - Non-GET (write) requests are not queued; they will fail offline.
*/

const VERSION = 'v1';
const APP_SHELL_CACHE = `app-shell-${VERSION}`;
const CDN_CACHE = `cdn-cache-${VERSION}`;
const API_CACHE = `api-cache-${VERSION}`;

const APP_SHELL = [
  '/',
  '/index.html',
  '/index.css',
];

const CDN_HOSTS = [
  'https://esm.sh',
  'https://unpkg.com',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
  'https://cdn.tailwindcss.com',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_SHELL_CACHE);
      try {
        await cache.addAll(APP_SHELL);
      } catch (_) {
        // Ignore missing during dev
      }
      self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => ![APP_SHELL_CACHE, CDN_CACHE, API_CACHE].includes(k))
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

function isCdn(url) {
  return CDN_HOSTS.some((h) => url.startsWith(h));
}

function isSupabase(url) {
  return /https:\/\/([a-z0-9-]+)\.supabase\.co\//.test(url);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = req.url;

  // Only handle http(s)
  if (!url.startsWith('http')) return;

  // Navigation requests: network-first, fallback to cached index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(APP_SHELL_CACHE);
          cache.put('/index.html', fresh.clone());
          return fresh;
        } catch (err) {
          const cache = await caches.open(APP_SHELL_CACHE);
          const cached = await cache.match('/index.html');
          if (cached) return cached;
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  // Non-GET requests: try network, fail gracefully if offline
  if (req.method !== 'GET') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(req);
        } catch (err) {
          return new Response(
            JSON.stringify({ error: 'offline', message: 'Permintaan tidak dapat dikirim saat offline' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }
      })()
    );
    return;
  }

  // Supabase GETs: network-first with cache fallback
  if (isSupabase(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        try {
          const fresh = await fetch(req);
          cache.put(req, fresh.clone());
          return fresh;
        } catch (_) {
          const cached = await cache.match(req);
          if (cached) return cached;
          return new Response('Offline API cache miss', { status: 504 });
        }
      })()
    );
    return;
  }

  // CDN and same-origin static: stale-while-revalidate
  if (isCdn(url) || new URL(url).origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cacheName = isCdn(url) ? CDN_CACHE : APP_SHELL_CACHE;
        const cache = await caches.open(cacheName);
        const cached = await cache.match(req);
        const fetchPromise = fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.status === 200) {
              cache.put(req, networkRes.clone());
            }
            return networkRes;
          })
          .catch(() => undefined);
        return cached || (await fetchPromise) || new Response('Offline', { status: 503 });
      })()
    );
    return;
  }
});

