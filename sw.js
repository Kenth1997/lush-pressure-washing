/* =========================================================
   Service worker — app-shell caching so the app still opens
   (and keeps working against whatever's in localStorage)
   without a connection after the first visit.
   Bump CACHE_NAME whenever any cached file changes so clients
   pick up the new version instead of serving stale files.
   ========================================================= */

const CACHE_NAME = 'lush-pwb-v1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/utils.js',
  './js/data.js',
  './js/logo.js',
  './js/charts.js',
  './js/router.js',
  './js/views/jobs.js',
  './js/views/leads.js',
  './js/views/customers.js',
  './js/views/quotes.js',
  './js/views/recurring.js',
  './js/views/employees.js',
  './js/views/expenses.js',
  './js/views/dashboard.js',
  './js/views/reports.js',
  './js/views/settings.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-512-maskable.png',
  './assets/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

// Cache-first for the app shell; same-origin GETs get cached opportunistically;
// navigation requests fall back to the cached index.html when offline.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('./index.html');
      });
    })
  );
});
