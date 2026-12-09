/**
 * Mock Setu Safe Static Asset Service Worker.
 * Strictly caches ONLY same-origin public static assets (/assets/*, /manifest.webmanifest).
 * Explicitly bypasses ALL authentication, Supabase APIs, private/student/admin routes, and mutations.
 */
const CACHE_NAME = 'mock-setu-static-v7';
const STATIC_ASSET_EXT_RE = /\.(?:js|css|png|webp|svg|woff2?|ico|webmanifest)$/i;
const SENSITIVE_ROUTE_RE = /^\/(?:admin|attempt|auth|results|dashboard|profile|my-tests|bookmarks|mistakes|login|leaderboard)(?:\/|$)/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll([
        '/manifest.webmanifest',
        '/assets/favicon.png?v=20261208',
        '/assets/icon-192.png',
        '/assets/icon-512.png',
        '/assets/logo.png',
        '/assets/logo.webp?v=20261208',
        '/assets/logo-mark.png',
        '/assets/logo-mark.webp?v=20261208',
        '/assets/site-bg.webp?v=20261209',
      ]).catch(() => undefined)
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode === 'navigate') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Strictly ignore cross-origin calls (Supabase Auth, REST, third-party URLs)
  if (url.origin !== self.location.origin) return;

  // Strictly bypass auth, REST APIs, and private/interactive student/admin routes
  if (
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/api/') ||
    SENSITIVE_ROUTE_RE.test(url.pathname) ||
    request.headers.has('authorization')
  ) {
    return;
  }

  // Never cache sw.js itself
  if (url.pathname === '/sw.js') return;

  // Only cache verified immutable static assets under /assets/ or /manifest.webmanifest
  const isStaticAsset =
    url.pathname === '/manifest.webmanifest' ||
    (url.pathname.startsWith('/assets/') && STATIC_ASSET_EXT_RE.test(url.pathname));

  if (!isStaticAsset) return;

  const isImageAsset = /\.(?:png|webp|svg|ico)$/i.test(new URL(request.url).pathname);
  if (isImageAsset) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
