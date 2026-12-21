// Service worker: app-shell precache (MRD 7.1, NFR-11) and a separate cache for the pictures of the world's 365 objects.
// It never stores, reads or forwards user data: user data lives in IndexedDB,
// which is not reachable through fetch(), and only same-origin GET requests for
// the files listed below, or for the public picture files of the catalog, are ever answered from cache.
'use strict';

// Bump whenever the content of any precached file changes. A new value makes the
// browser install a new worker; the old cache is deleted on activation.
const SHELL_VERSION = 'shell-35';
const CACHE_PREFIX = 'pledge-shell-';
const CACHE_NAME = CACHE_PREFIX + SHELL_VERSION;

// The 365 catalog pictures (about 18 MB) are NOT in the precache: a new shell version deletes the old cache and
// would fetch them all again. They live in their own cache, which a new shell version leaves alone. A picture is
// stored when the page shows it, and the page asks (message CATALOG_WARM) for the pictures of the objects that
// are unlocked. Change CATALOG_CACHE only when a picture file itself changes: the old cache is then deleted.
const CATALOG_CACHE_PREFIX = 'pledge-catalog-';
const CATALOG_CACHE = CATALOG_CACHE_PREFIX + 'v1';
const CATALOG_PATH = new URL('./assets/medieval/catalog/sprites/', self.location).pathname;
// The large detail pictures (build 25, about 2 MB for 47) live in the same cache. The page never asks for them in
// advance: one is stored when its detail is opened.
const CATALOG_DETAIL_PATH = new URL('./assets/medieval/catalog/details/', self.location).pathname;
const CATALOG_WARM_LIMIT = 400;

const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './tokens.css',
  './theme-boot.js',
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
  './src/domain/theme.js',
  './src/domain/drinks.js',
  './src/domain/units.js',
  './src/domain/achievements.js',
  './src/domain/bar.js',
  './src/domain/anchor.js',
  './src/domain/body.js',
  './src/domain/day-notes.js',
  './src/domain/body-hours.js',
  './src/domain/flame-art.js',
  './src/domain/craving.js',
  './src/domain/game.js',
  './src/domain/keeper-art.js',
  './src/domain/scene.js',
  './src/domain/scene-art.js',
  './src/domain/scene-art-data.js',
  './src/domain/catalog.js',
  './src/domain/catalog-data.js',
  './src/domain/world.js',
  './src/domain/hour-history.js',
  './src/domain/history.js',
  './src/domain/profile.js',
  './src/domain/risk.js',
  './src/domain/today.js',
  './src/ui/achievements-sync.js',
  './src/ui/achievements.js',
  './src/ui/appearance.js',
  './src/ui/language.js',
  './src/ui/fold-row.js',
  './src/ui/bar.js',
  './src/ui/body.js',
  './src/ui/body-parts.js',
  './src/ui/body-systems.js',
  './src/ui/flame-avatar.js',
  './src/ui/hours-block.js',
  './src/ui/today-hero.js',
  './src/ui/world-portal.js',
  './src/ui/care.js',
  './src/ui/craving.js',
  './src/ui/keeper.js',
  './src/ui/needs.js',
  './src/ui/run-snapshot.js',
  './src/ui/scene-stage.js',
  './src/ui/world.js',
  './src/ui/item-modal.js',
  './src/ui/catalog-cache.js',
  './src/ui/slip.js',
  './src/ui/drink-rows.js',
  './src/ui/morning.js',
  './src/ui/series.js',
  './src/ui/history-hours.js',
  './src/ui/feelings.js',
  './src/ui/craving-log.js',
  './src/ui/moment-form.js',
  './src/ui/icons.js',
  './src/ui/routes.js',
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
  './src/i18n/create.js',
  './src/i18n/en-account.js',
  './src/i18n/en-body.js',
  './src/i18n/en-craving.js',
  './src/i18n/en-daily.js',
  './src/i18n/en-helpers.js',
  './src/i18n/en-names.js',
  './src/i18n/en-safety.js',
  './src/i18n/en-world.js',
  './src/i18n/en.js',
  './src/i18n/index.js',
  './src/i18n/plural.js',
  './src/ui/shell.js',
  './src/ui/views.js',
  './core/core.mjs',
  './profile.schema.json',
  './records.schema.json',
  './bar.schema.json',
  './export.schema.json',
  './assets/fonts/dm-sans-400.woff2',
  './assets/fonts/dm-sans-700.woff2',
  './assets/fonts/lora-400.woff2',
  './assets/fonts/lora-700.woff2',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/brazier-atlas.png',
  './assets/flame-atlas.png',
  './assets/effects-atlas.png',
  './assets/medieval/keeper/breathe.webp',
  './assets/medieval/keeper/drink.webp',
  './assets/medieval/keeper/eat.webp',
  './assets/medieval/keeper/offer_mug.webp',
  './assets/medieval/keeper/sit_cloak.webp',
  './assets/medieval/keeper/sit_jacket.webp',
  './assets/medieval/keeper/sit_linen.webp',
  './assets/medieval/keeper/sit_vest.webp',
  './assets/medieval/keeper/sleep.webp',
  './assets/medieval/objects/armchair.webp',
  './assets/medieval/objects/bed.webp',
  './assets/medieval/objects/bench_blanket.webp',
  './assets/medieval/objects/bench_plain.webp',
  './assets/medieval/objects/bird_figurine.webp',
  './assets/medieval/objects/bookcase.webp',
  './assets/medieval/objects/bread.webp',
  './assets/medieval/objects/chest.webp',
  './assets/medieval/objects/cloak_rack.webp',
  './assets/medieval/objects/cushion.webp',
  './assets/medieval/objects/dried_herbs.webp',
  './assets/medieval/objects/firewood.webp',
  './assets/medieval/objects/hearth_platform.webp',
  './assets/medieval/objects/herb_pot.webp',
  './assets/medieval/objects/hourglass.webp',
  './assets/medieval/objects/journal_open.webp',
  './assets/medieval/objects/kettle.webp',
  './assets/medieval/objects/lantern.webp',
  './assets/medieval/objects/mortar.webp',
  './assets/medieval/objects/mug.webp',
  './assets/medieval/objects/pitcher.webp',
  './assets/medieval/objects/rug.webp',
  './assets/medieval/objects/second_plant.webp',
  './assets/medieval/objects/shutter_leaf.webp',
  './assets/medieval/objects/fireplace_grand.webp',
  './assets/medieval/objects/stew.webp',
  './assets/medieval/objects/stool.webp',
  './assets/medieval/objects/storage_shelf.webp',
  './assets/medieval/objects/straw_bed.webp',
  './assets/medieval/objects/table.webp',
  './assets/medieval/objects/table_plain.webp',
  './assets/medieval/objects/tapestry.webp',
  './assets/medieval/objects/wall_shelf.webp',
  './assets/medieval/objects/water_stand.webp',
  './assets/medieval/objects/writing_desk.webp',
  './assets/medieval/objects/fireplace_masonry.webp',
  './assets/medieval/objects/water_stand_wide.webp',
  './assets/medieval/objects/wall_shelf_aligned.webp',
  './assets/medieval/objects/hearth_apron.webp',
  './assets/medieval/objects/bed_runner.webp',
  './assets/medieval/objects/door_mat.webp',
  './assets/medieval/objects/table_runner.webp',
  './assets/medieval/objects/book_stack.webp',
  './assets/medieval/objects/wall_pouch.webp',
  './assets/medieval/objects/flower_pot.webp',
  './assets/medieval/room.webp',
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
          .filter(
            (name) =>
              (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) ||
              (name.startsWith(CATALOG_CACHE_PREFIX) && name !== CATALOG_CACHE)
          )
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data && event.data.type === 'CATALOG_WARM') {
    // One run after another, so a reload or a second message does not fetch the same pictures twice.
    warming = warming.then(() => warmCatalog(event.data.urls)).catch(() => {});
    event.waitUntil(warming);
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
  } else if (isCatalogPicture(url)) {
    event.respondWith(catalogFirst(url.href, request));
  }
  // Anything else: no respondWith(), the browser handles it normally.
});

// A catalog picture: a .webp file directly in assets/medieval/catalog/sprites/ or details/ (public art, no user data).
function isCatalogPicture(url) {
  if (url.origin !== self.location.origin) return false;
  for (const folder of [CATALOG_PATH, CATALOG_DETAIL_PATH]) {
    if (url.pathname.startsWith(folder) && /^[a-z0-9_]+\.webp$/.test(url.pathname.slice(folder.length))) return true;
  }
  return false;
}

let warming = Promise.resolve();

async function catalogFirst(cacheKey, request) {
  const cache = await caches.open(CATALOG_CACHE);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200) cache.put(cacheKey, response.clone()).catch(() => {});
  return response;
}

// Stores the pictures that are not stored yet, four at a time. Best effort: a picture that fails is
// fetched again with the next message or when it is shown.
async function warmCatalog(urls) {
  if (!Array.isArray(urls)) return;
  const wanted = new Set();
  for (const value of urls.slice(0, CATALOG_WARM_LIMIT)) {
    try {
      const url = new URL(String(value), self.location);
      url.search = '';
      url.hash = '';
      // Only the small pictures are warmed; a detail is stored when it is opened (CATALOG_DETAIL_PATH).
      if (isCatalogPicture(url) && url.pathname.startsWith(CATALOG_PATH)) wanted.add(url.href);
    } catch {
      // not a URL: skipped
    }
  }
  const cache = await caches.open(CATALOG_CACHE);
  const missing = [];
  for (const href of wanted) if (!(await cache.match(href))) missing.push(href);
  for (let i = 0; i < missing.length; i += 4) {
    await Promise.all(
      missing.slice(i, i + 4).map(async (href) => {
        try {
          const response = await fetch(href);
          if (response.status === 200) await cache.put(href, response);
        } catch {
          // offline or refused: later
        }
      })
    );
  }
}

async function cacheFirst(cacheKey, request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(cacheKey);
  return cached || fetch(request);
}
