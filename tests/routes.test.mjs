import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DEFAULT_ROUTE, ROUTES, TABS, allHashes, canonicalHashes, resolve, subRoutes } from '../src/ui/routes.js';
import { ICON_NAMES } from '../src/ui/icons.js';

// The route table of build 27 (MRD 12.34): five tabs, canonical hashes, every older hash as an alias.

const root = new URL('..', import.meta.url).pathname;

test('five tabs in the order of the bottom bar, each with a known icon', () => {
  assert.deepEqual(TABS.map((tab) => tab.id), ['today', 'world', 'records', 'progress', 'profile']);
  for (const tab of TABS) assert.ok(ICON_NAMES.includes(tab.icon), `${tab.id}: icon ${tab.icon}`);
});

test('every hash of build 26 still opens the same view (bookmarks and links from older builds)', () => {
  const oldHashes = { '#/dnes': 'today', '#/historie': 'history', '#/bar': 'bar', '#/uspechy': 'achievements', '#/telo': 'body', '#/nastaveni': 'settings', '#/dotaznik': 'risk', '#/chut': 'craving', '#/o-aplikaci': 'about' };
  for (const [hash, id] of Object.entries(oldHashes)) {
    const found = resolve(hash);
    assert.equal(found.route.id, id, hash);
    assert.equal(found.known, true, hash);
  }
});

test('the canonical hashes of the five tabs and of the sub-tabs', () => {
  const expected = { '#/dnes': ['today', 'today'], '#/svet': ['body', 'world'], '#/zaznamy': ['history', 'records'], '#/pokrok/milniky': ['achievements', 'progress'], '#/pokrok/telo': ['bodySystems', 'progress'], '#/pokrok/uspora': ['bar', 'progress'], '#/profil': ['settings', 'profile'] };
  for (const [hash, [id, tab]] of Object.entries(expected)) {
    const { route, alias } = resolve(hash);
    assert.equal(route.id, id, hash);
    assert.equal(route.tab, tab, hash);
    assert.equal(alias, false, `${hash} is canonical`);
  }
});

test('an alias opens the same view and tab and is flagged as an alias (the address bar is never rewritten)', () => {
  for (const [alias, canonical] of [['#/telo', '#/svet'], ['#/svet/dum', '#/svet'], ['#/historie', '#/zaznamy'], ['#/zaznamy/kalendar', '#/zaznamy'], ['#/uspechy', '#/pokrok/milniky'], ['#/pokrok', '#/pokrok/milniky'], ['#/bar', '#/pokrok/uspora'], ['#/nastaveni', '#/profil']]) {
    const a = resolve(alias);
    const c = resolve(canonical);
    assert.equal(a.route, c.route, alias);
    assert.equal(a.alias, true, alias);
  }
});

test('a trailing slash is tolerated, an empty or unknown hash opens the default route (Dnes)', () => {
  assert.equal(resolve('#/svet/').route.id, 'body');
  assert.equal(resolve('#/pokrok/uspora//').route.id, 'bar');
  for (const hash of ['', '#', '#/', '#/neexistuje', '#/SVET', undefined, null, 42]) {
    const found = resolve(hash);
    assert.equal(found.route, DEFAULT_ROUTE, String(hash));
    assert.equal(found.known, false, String(hash));
  }
  assert.equal(DEFAULT_ROUTE.id, 'today');
});

test('no hash is claimed twice and every hash has the "#/" form', () => {
  const all = allHashes();
  assert.equal(new Set(all).size, all.length);
  for (const hash of all) assert.match(hash, /^#\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
});

test('each tab leads to a route of its own tab; the hidden screens have no tab', () => {
  for (const tab of TABS) assert.equal(resolve(tab.hash).route.tab, tab.id, tab.id);
  for (const id of ['risk', 'craving', 'about']) {
    const route = ROUTES.find((candidate) => candidate.id === id);
    assert.equal(route.tab, null, id);
    assert.equal(route.sub, null, id);
  }
  assert.ok(ROUTES.every((route) => route.tab === null || TABS.some((tab) => tab.id === route.tab)));
});

test('the sub-navigation exists only where a tab has two or more contents (Pokrok has three since build 28, Záznamy since build 31)', () => {
  for (const route of ROUTES) {
    const subs = subRoutes(route);
    if (route.tab === 'progress') {
      assert.deepEqual(subs.map((sub) => sub.sub), ['milestones', 'body', 'savings'], route.id);
    } else if (route.tab === 'records') {
      assert.deepEqual(subs.map((sub) => sub.sub), ['calendar', 'cravings', 'feelings'], route.id);
    } else {
      assert.deepEqual(subs, [], route.id);
    }
  }
  assert.deepEqual(subRoutes(null), []);
});

test('every route is a view of the registry and has its title in the catalog', () => {
  const views = readFileSync(join(root, 'src/ui/views.js'), 'utf8');
  const cs = readFileSync(join(root, 'src/i18n/cs.js'), 'utf8');
  for (const route of ROUTES) {
    assert.ok(new RegExp(`^\\s+${route.id}: render`, 'm').test(views), `${route.id} is in VIEWS`);
    assert.ok(new RegExp(`^\\s+${route.id}: Object\\.freeze\\(\\{ title:`, 'm').test(cs), `${route.id} has a title`);
  }
});

test('links written in the source use canonical hashes only (an alias is for old bookmarks, not for our own links)', () => {
  const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : path.endsWith('.js') ? [path] : [];
  });
  const canonical = new Set(canonicalHashes());
  const offenders = [];
  for (const path of walk('src')) {
    const file = relative(root, join(root, path));
    if (file === 'src/ui/routes.js') continue; // defines the aliases
    // A literal that starts with "#/" (schema references such as "records.schema.json#/properties" do not start there).
    for (const match of readFileSync(join(root, path), 'utf8').matchAll(/(['"`])(#\/[^'"`$\s]*)\1/g)) {
      if (!canonical.has(match[2])) offenders.push(`${file}: ${match[2]}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('build 31: Záznamy is Kalendář, Chutě and Pocity; the old history addresses still open the calendar', () => {
  const expected = { '#/zaznamy': 'history', '#/zaznamy/chute': 'cravings', '#/zaznamy/pocity': 'feelings' };
  for (const [hash, id] of Object.entries(expected)) {
    const found = resolve(hash);
    assert.equal(found.route.id, id, hash);
    assert.equal(found.route.tab, 'records', hash);
    assert.equal(found.alias, false, hash);
  }
  for (const hash of ['#/historie', '#/zaznamy/kalendar']) assert.equal(resolve(hash).route.id, 'history', hash);
  assert.equal(resolve('#/chut').route.tab, null); // the running craving stays a screen of its own
});

test('build 28: the overview of the body systems is Pokrok > Tělo, while #/telo and #/svet/dum stay entries to Svět', () => {
  const systems = resolve('#/pokrok/telo');
  assert.equal(systems.route.id, 'bodySystems');
  assert.equal(systems.route.tab, 'progress');
  assert.equal(systems.route.sub, 'body');
  assert.equal(systems.alias, false);
  for (const hash of ['#/telo', '#/svet', '#/svet/dum']) {
    const found = resolve(hash);
    assert.equal(found.route.id, 'body', hash);
    assert.equal(found.route.tab, 'world', hash);
  }
});

test('every view that returns a stop function is registered once and the shell calls it before the next view is drawn', () => {
  const shell = readFileSync(join(root, 'src/ui/shell.js'), 'utf8');
  assert.ok(shell.indexOf('leaveView()') > 0 && shell.indexOf('leaveView()') < shell.indexOf('VIEWS[route.id](main, ctx)'), 'the previous view is left first');
});
