// Service worker: app-shell precache ONLY (MRD 7.1, NFR-11).
// It never stores, reads or forwards user data: user data lives in IndexedDB,
// which is not reachable through fetch(), and only same-origin GET requests for
// the files listed below are ever answered from cache.
'use strict';

// Bump whenever the content of any precached file changes. A new value makes the
// browser install a new worker; the old cache is deleted on activation.
const SHELL_VERSION = 'shell-19';
const CACHE_PREFIX = 'pledge-shell-';
const CACHE_NAME = CACHE_PREFIX + SHELL_VERSION;

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/main.js',
  './src/core-adapter.js',
  './src/data/db.js',
  './src/data/validate.js',
  './src/data/schema-validator.js',
  './src/data/schemas.js',
  './src/data/export.js',
  './src/version.js',
  './src/changelog.js',
  './src/domain/changelog.js',
  './src/domain/streak.js',
  './src/domain/drinks.js',
  './src/domain/units.js',
  './src/domain/achievements.js',
  './src/domain/bar.js',
  './src/domain/anchor.js',
  './src/domain/body.js',
  './src/domain/body-hours.js',
  './src/domain/flame-art.js',
  './src/domain/craving.js',
  './src/domain/game.js',
  './src/domain/keeper-art.js',
  './src/domain/scene.js',
  './src/domain/hour-history.js',
  './src/domain/history.js',
  './src/domain/profile.js',
  './src/domain/risk.js',
  './src/domain/today.js',
  './src/ui/achievements-sync.js',
  './src/ui/achievements.js',
  './src/ui/bar.js',
  './src/ui/body.js',
  './src/ui/care.js',
  './src/ui/craving.js',
  './src/ui/keeper.js',
  './src/ui/needs.js',
  './src/ui/scene.js',
  './src/ui/slip.js',
  './src/ui/drink-rows.js',
  './src/ui/morning.js',
  './src/ui/series.js',
  './src/ui/history-hours.js',
  './src/ui/checkin-form.js',
  './src/ui/disclaimer.js',
  './src/ui/dom.js',
  './src/ui/profile.js',
  './src/ui/risk.js',
  './src/ui/history.js',
  './src/ui/settings.js',
  './src/ui/about.js',
  './src/ui/today.js',
  './src/i18n/cs.js',
  './src/ui/shell.js',
  './src/ui/views.js',
  './core/core.mjs',
  './profile.schema.json',
  './records.schema.json',
  './bar.schema.json',
  './export.schema.json',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/brazier-atlas.png',
  './assets/flame-atlas.png',
  './assets/effects-atlas.png',
];

const PRECACHE_ABSOLUTE = new Set(
  PRECACHE_URLS.map((url) => new URL(url, self.location).href)
);
const INDEX_URL = new URL('./index.html', self.location).href;

self.addEventListener('install', (event) => {
  // No skipWaiting() here: a new version waits until the user agrees (message below).
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: 'reload' })))
      )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(cacheFirst(INDEX_URL, request));
    return;
  }

  url.search = '';
  url.hash = '';
  if (PRECACHE_ABSOLUTE.has(url.href)) {
    event.respondWith(cacheFirst(url.href, request));
  }
  // Anything else: no respondWith(), the browser handles it normally.
});

async function cacheFirst(cacheKey, request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(cacheKey);
  return cached || fetch(request);
}
