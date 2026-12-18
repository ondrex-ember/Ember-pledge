// The catalog of Můj svět (docs/MRD.md 4.6g): the 365 objects of the year, the rules of unlocking and the picture cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import vm from 'node:vm';
import { CATALOG, CATALOG_DETAIL_DIR, CATALOG_GROUP_IDS, CATALOG_SPRITE_DIR, CATALOG_TOTAL, CATALOG_ZONE_IDS, catalogState, unlockedSprites } from '../src/domain/catalog.js';
import { SCENE_ITEMS, sceneState } from '../src/domain/scene.js';
import { cs } from '../src/i18n/cs.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const sw = readFileSync(join(root, 'sw.js'), 'utf8');

test('one object for each day 1..365, in order, with unique ids med_001..med_365', () => {
  assert.equal(CATALOG_TOTAL, 365);
  CATALOG.forEach((entry, index) => assert.equal(entry.day, index + 1));
  const ids = CATALOG.map((entry) => entry.id).sort();
  assert.equal(new Set(ids).size, 365);
  assert.deepEqual(ids, Array.from({ length: 365 }, (_, i) => `med_${String(i + 1).padStart(3, '0')}`));
});

test('every object has a group, a zone, a name, a size and a picture path in the catalog folder', () => {
  for (const entry of CATALOG) {
    assert.ok(CATALOG_GROUP_IDS.includes(entry.group), `${entry.id} group`);
    assert.ok(CATALOG_ZONE_IDS.includes(entry.zone), `${entry.id} zone`);
    assert.equal(typeof entry.home, 'boolean', `${entry.id} home`);
    assert.ok(entry.name.trim().length > 1, `${entry.id} name`);
    assert.ok(Number.isInteger(entry.width) && entry.width >= 40 && entry.width <= 400, `${entry.id} width`);
    assert.ok(Number.isInteger(entry.height) && entry.height >= 40 && entry.height <= 400, `${entry.id} height`);
    assert.equal(entry.sprite, `${CATALOG_SPRITE_DIR}${entry.id}.webp`);
    assert.match(entry.sha8, /^[0-9a-f]{8}$/);
  }
  assert.deepEqual(Object.keys(cs.world.groups).sort(), [...CATALOG_GROUP_IDS].sort(), 'every group has a Czech label');
});

test('the seven groups hold 30, 65, 55, 50, 65, 50 and 50 objects (the art package)', () => {
  const count = (id) => CATALOG.filter((entry) => entry.group === id).length;
  assert.deepEqual(CATALOG_GROUP_IDS.map(count), [30, 65, 55, 50, 65, 50, 50]);
});

test('every picture is in the repo and is the file of the art package (a partial or wrong copy fails)', () => {
  const problems = [];
  for (const entry of CATALOG) {
    const file = join(root, entry.sprite);
    if (!existsSync(file)) {
      problems.push(`${entry.id}: missing`);
      continue;
    }
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
    if (hash !== entry.sha8) problems.push(`${entry.id}: sha ${hash} != ${entry.sha8}`);
  }
  assert.deepEqual(problems, [], 'copy assets/medieval/catalog/sprites/ from the art package unchanged');
});

// The art package ships these two details as PNG data under a .webp name (med_100 565x417, med_099 278x178). Browsers
// decode an image by its content, so they show; the test pins the list, so a new mismatch is noticed, not hidden.
const PNG_UNDER_WEBP_NAME = ['med_099', 'med_100'];

test('47 objects have a large detail picture, in the detail folder, a real image file; the others have none', () => {
  const flagged = CATALOG.filter((entry) => entry.detail !== null);
  assert.equal(flagged.length, 47);
  const problems = [];
  for (const entry of CATALOG) {
    if (entry.detail === null) {
      if (existsSync(join(root, CATALOG_DETAIL_DIR, `${entry.id}.webp`))) problems.push(`${entry.id}: file exists but is not flagged`);
      continue;
    }
    if (entry.detail !== `${CATALOG_DETAIL_DIR}${entry.id}.webp`) problems.push(`${entry.id}: path ${entry.detail}`);
    const file = join(root, entry.detail);
    if (!existsSync(file)) {
      problems.push(`${entry.id}: detail missing`);
      continue;
    }
    const head = readFileSync(file).subarray(0, 12);
    const webp = head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP';
    const png = head.subarray(1, 4).toString('latin1') === 'PNG';
    if (!webp && !png) problems.push(`${entry.id}: neither webp nor png`);
    if (png !== PNG_UNDER_WEBP_NAME.includes(entry.id)) problems.push(`${entry.id}: png=${png}, expected ${!png}`);
  }
  assert.deepEqual(problems, []);
});

test('the detail pictures are not in the shell precache list (they load only when a detail is opened)', () => {
  assert.ok(!sw.includes('catalog/details/') || !/PRECACHE_URLS[\s\S]*?details\/med_/.test(sw), 'no detail picture is precached');
  assert.ok(!sw.includes('details/med_'), 'sw.js names no single detail picture');
});

test('names that would be drinks in a sobriety app are the package\'s neutral names (water, fruit, aromatic waters)', () => {
  const name = (id) => CATALOG.find((entry) => entry.id === id).name;
  assert.equal(name('med_050'), 'Džbán na vodu');
  assert.equal(name('med_052'), 'Vodní soudek');
  assert.equal(name('med_279'), 'Ovocinářský lis');
  assert.equal(name('med_280'), 'Aparatura pro aromatické vody');
  assert.equal(name('med_282'), 'Sudy na vodu a zásoby');
  // The owner keeps these two as they are (Korbel, Kalich); nothing else may name wine, beer or spirits.
  assert.equal(name('med_051'), 'Korbel');
  assert.equal(name('med_330'), 'Kalich');
  const drink = /\b(víno|vína|vínem|pivo|piva|pivem|pálenk|pálenic|lihovin|medovin|kořalk)/i;
  assert.deepEqual(CATALOG.filter((entry) => drink.test(entry.name)).map((entry) => `${entry.id} ${entry.name}`), []);
});

test('day N of the pack is there after N-1 completed days, like the home (scene.js)', () => {
  const start = catalogState({ days: 0 });
  assert.equal(start.count, 1);
  assert.equal(start.latest.id, 'med_097');
  assert.equal(start.arrived, true);
  assert.equal(start.next.day, 2);
  assert.equal(start.inDays, 1);
  const two = catalogState({ days: 1 });
  assert.equal(two.count, 2);
  assert.equal(two.latest.day, 2);
  assert.equal(catalogState({ days: 40 }).count, 41);
  assert.equal(catalogState({ days: 40.9 }).count, 41, 'whole days');
  const end = catalogState({ days: 364 });
  assert.equal(end.count, 365);
  assert.equal(end.complete, true);
  assert.equal(end.next, null);
  assert.equal(end.inDays, null);
  assert.equal(catalogState({ days: 5000 }).count, 365);
});

test('the first month goes day for day with the home: same day, same arrival', () => {
  for (let days = 0; days <= 30; days += 1) {
    const home = sceneState({ days });
    const collection = catalogState({ days });
    assert.equal(collection.latest.day, home.latest ? home.latest.day : 1, `days ${days}`);
    assert.equal(collection.arrived, days === 0 || home.arrived, `days ${days} arrived`);
  }
  // The home has its 30 objects after 30 days; the collection goes on with the object of day 32.
  assert.equal(sceneState({ days: 31 }).complete, true);
  assert.equal(catalogState({ days: 31 }).latest.day, 32);
  for (const entry of SCENE_ITEMS) assert.equal(CATALOG[entry.day - 1].day, entry.day);
});

test('nothing is ever taken away: the count never falls with progress, and bad input is 0 days', () => {
  let before = 0;
  for (let days = 0; days <= 400; days += 1) {
    const { count } = catalogState({ days });
    assert.ok(count >= before && count - before <= 1, `days ${days}`);
    before = count;
  }
  for (const bad of [NaN, -3, undefined, null, Infinity - Infinity]) assert.equal(catalogState({ days: bad }).count, 1);
});

test('the groups add up to the whole and name the newest object\'s group', () => {
  for (const days of [0, 1, 17, 90, 364]) {
    const state = catalogState({ days });
    assert.equal(state.groups.reduce((sum, group) => sum + group.count, 0), state.count);
    assert.equal(state.groups.reduce((sum, group) => sum + group.total, 0), 365);
    assert.equal(state.latestGroup, state.latest.group);
    assert.equal(state.unlocked.length, state.count);
  }
});

test('the pictures to keep offline are exactly those of the unlocked objects', () => {
  for (const days of [0, 9, 120]) {
    const list = unlockedSprites({ days });
    assert.equal(list.length, days + 1);
    assert.deepEqual(list, catalogState({ days }).unlocked.map((entry) => entry.sprite));
  }
});

// ---- the service worker: the pictures are not precached, they have a cache of their own

function precached() {
  const block = /const PRECACHE_URLS = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(block, 'PRECACHE_URLS not found in sw.js');
  return [...block[1].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
}

test('no catalog picture is in the precache (18 MB, and every new build would fetch them again)', () => {
  assert.deepEqual(precached().filter((file) => file.startsWith('assets/medieval/catalog/')), []);
  assert.ok(precached().includes('src/domain/catalog-data.js') && precached().includes('src/ui/world.js') && precached().includes('src/domain/world.js'));
});

/** Runs sw.js in a sandbox with a fake cache and network; returns what the worker registered. */
function worker({ origin = 'http://localhost:8080' } = {}) {
  const handlers = {};
  const stores = new Map();
  const log = { fetched: [] };
  const cacheOf = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      match: async (key) => store.get(typeof key === 'string' ? key : key.url),
      put: async (key, response) => void store.set(typeof key === 'string' ? key : key.url, response),
      addAll: async () => {},
    };
  };
  const caches = {
    open: async (name) => cacheOf(name),
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  };
  const self = {
    location: new URL(`${origin}/sw.js`),
    addEventListener: (type, handler) => void (handlers[type] = handler),
    clients: { claim: async () => {} },
    skipWaiting: () => {},
  };
  const fetchMock = async (request) => {
    const url = typeof request === 'string' ? request : request.url;
    log.fetched.push(url);
    const response = { status: 200, ok: true, url, clone: () => response };
    return response;
  };
  vm.runInNewContext(sw, { self, caches, fetch: fetchMock, URL, Request: class { constructor(url) { this.url = url; } }, Promise, Set, Array, String, console });
  const fetchEvent = (url, { method = 'GET', mode = 'no-cors' } = {}) => {
    const event = { request: { method, url, mode }, responded: null, respondWith(promise) { this.responded = promise; } };
    handlers.fetch(event);
    return event;
  };
  const message = (data) => {
    const event = { data, waits: [], waitUntil(promise) { this.waits.push(promise); } };
    handlers.message(event);
    return Promise.all(event.waits);
  };
  return { handlers, stores, log, fetchEvent, message, cacheOf };
}

const PICTURE = 'http://localhost:8080/assets/medieval/catalog/sprites/med_001.webp';
const DETAIL = 'http://localhost:8080/assets/medieval/catalog/details/med_001.webp';

test('a picture is fetched once, kept in the catalog cache and then served from it', async () => {
  const w = worker();
  const first = w.fetchEvent(PICTURE);
  assert.ok(first.responded, 'the worker answers a picture request');
  await first.responded;
  assert.equal(w.log.fetched.length, 1);
  assert.ok(w.stores.get('pledge-catalog-v1').has(PICTURE));
  const second = w.fetchEvent(`${PICTURE}?x=1`);
  await second.responded;
  assert.equal(w.log.fetched.length, 1, 'second time from the cache, query ignored');
  assert.ok(![...w.stores.keys()].some((name) => name.startsWith('pledge-shell-')), 'nothing went to the shell cache');
});

test('only pictures directly in the sprite or the detail folder, same origin, GET are answered', () => {
  const w = worker();
  for (const url of [
    'http://localhost:8080/assets/medieval/catalog/sprites/sub/med_001.webp',
    'http://localhost:8080/assets/medieval/catalog/sprites/med_001.png',
    'http://localhost:8080/assets/medieval/catalog/sprites/..%2Fx.webp',
    'http://localhost:8080/assets/medieval/catalog/details/sub/med_001.webp',
    'http://localhost:8080/assets/medieval/catalog/details/med_001.png',
    'http://localhost:8080/assets/medieval/catalog/details/..%2Fx.webp',
    'http://localhost:8080/assets/medieval/catalog/details/Med_001.webp',
    'http://localhost:8080/assets/medieval/catalog/catalog365.json',
    'http://localhost:8080/assets/medieval/catalog/med_001.webp',
    'https://example.com/assets/medieval/catalog/sprites/med_001.webp',
    'https://example.com/assets/medieval/catalog/details/med_001.webp',
  ]) assert.equal(w.fetchEvent(url).responded, null, url);
  assert.equal(w.fetchEvent(PICTURE, { method: 'POST' }).responded, null);
  assert.equal(w.fetchEvent(DETAIL, { method: 'POST' }).responded, null);
});

test('a detail is fetched once when it is opened, kept in the same catalog cache and then served from it', async () => {
  const w = worker();
  const first = w.fetchEvent(DETAIL);
  assert.ok(first.responded, 'the worker answers a detail request');
  await first.responded;
  assert.equal(w.log.fetched.length, 1);
  assert.ok(w.stores.get('pledge-catalog-v1').has(DETAIL));
  await w.fetchEvent(`${DETAIL}?x=1`).responded;
  assert.equal(w.log.fetched.length, 1, 'second time from the cache');
  assert.ok(![...w.stores.keys()].some((name) => name.startsWith('pledge-shell-')), 'nothing went to the shell cache');
});

test('CATALOG_WARM never stores a detail: only the small pictures are warmed', async () => {
  const w = worker();
  const sprite = 'assets/medieval/catalog/sprites/med_001.webp';
  await w.message({ type: 'CATALOG_WARM', urls: ['assets/medieval/catalog/details/med_001.webp', sprite] });
  assert.deepEqual(w.log.fetched, [`http://localhost:8080/${sprite}`]);
});

test('CATALOG_WARM stores the unlocked pictures that are missing, once, and ignores everything else', async () => {
  const w = worker();
  const urls = ['med_001', 'med_002', 'med_003'].map((id) => `assets/medieval/catalog/sprites/${id}.webp`);
  await w.message({ type: 'CATALOG_WARM', urls: [...urls, urls[0], 'assets/icons/icon.svg', 'https://example.com/a.webp', 'http://[bad', 42] });
  assert.deepEqual(w.log.fetched.sort(), urls.map((u) => `http://localhost:8080/${u}`).sort());
  await w.message({ type: 'CATALOG_WARM', urls });
  assert.equal(w.log.fetched.length, 3, 'stored pictures are not fetched again');
  await w.message({ type: 'CATALOG_WARM', urls: 'nonsense' });
  await w.message({ type: 'CATALOG_WARM' });
  assert.equal(w.log.fetched.length, 3);
  assert.equal(w.stores.get('pledge-catalog-v1').size, 3);
});

test('the real list of a day fits the warm limit and all of it is accepted', async () => {
  const w = worker();
  const urls = unlockedSprites({ days: 364 });
  assert.ok(urls.length <= 400);
  await w.message({ type: 'CATALOG_WARM', urls });
  assert.equal(w.stores.get('pledge-catalog-v1').size, 365);
});

test('a new shell version deletes old shell caches and old catalog caches, and leaves the current ones and foreign ones alone', async () => {
  const w = worker();
  // The current shell name is read from sw.js, so a build bump does not break this test.
  const current = `pledge-shell-${/const SHELL_VERSION = '(shell-\d+)';/.exec(sw)[1]}`;
  const older = `pledge-shell-shell-${Number(/shell-(\d+)$/.exec(current)[1]) - 1}`;
  for (const name of [older, current, 'pledge-catalog-v0', 'pledge-catalog-v1', 'foreign-cache']) w.cacheOf(name);
  const waits = [];
  w.handlers.activate({ waitUntil: (promise) => waits.push(promise) });
  await Promise.all(waits);
  assert.deepEqual([...w.stores.keys()].sort(), ['foreign-cache', 'pledge-catalog-v1', current]);
});

test('the catalog cache name does not start with the shell prefix and the path is the sprite folder', () => {
  assert.ok(!/const CATALOG_CACHE = CACHE_PREFIX/.test(sw));
  assert.ok(sw.includes(`new URL('./${CATALOG_SPRITE_DIR}', self.location)`));
});
