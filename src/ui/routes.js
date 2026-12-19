// Route table of the app (MRD 12.34): pure data and pure functions, no DOM, no i18n, so tests can import it
// in Node. `src/ui/shell.js` renders the navigation from it and `tests/routes.test.mjs` pins every hash.
//
// A route is a view (`id` is the key of VIEWS in src/ui/views.js and of `msg.views`) with one canonical hash and
// any number of aliases. An alias opens the same view and highlights the same tab, but the address bar is not
// rewritten, so bookmarks and links from older builds keep working. `tab` is the main tab the route belongs to
// (null: the route has no tab, e.g. a screen reached from a button) and `sub` the sub-tab inside that tab.

/** Main tabs in the order of the bottom bar. `hash` is where a tap on the tab goes; `icon` is a key of src/ui/icons.js. */
export const TABS = Object.freeze([
  Object.freeze({ id: 'today', hash: '#/dnes', icon: 'flame' }),
  Object.freeze({ id: 'world', hash: '#/svet', icon: 'castle' }),
  Object.freeze({ id: 'records', hash: '#/zaznamy', icon: 'calendar' }),
  Object.freeze({ id: 'progress', hash: '#/pokrok/milniky', icon: 'chart' }),
  Object.freeze({ id: 'profile', hash: '#/profil', icon: 'user' }),
]);

const route = (id, hash, aliases, tab, sub = null) => Object.freeze({ id, hash, aliases: Object.freeze(aliases), tab, sub });

/** All routes. The first one is the default (an empty or unknown hash opens it). */
export const ROUTES = Object.freeze([
  route('today', '#/dnes', [], 'today'),
  route('body', '#/svet', ['#/telo', '#/svet/dum'], 'world'),
  route('history', '#/zaznamy', ['#/historie', '#/zaznamy/kalendar'], 'records', 'calendar'),
  route('cravings', '#/zaznamy/chute', [], 'records', 'cravings'),
  route('feelings', '#/zaznamy/pocity', [], 'records', 'feelings'),
  route('achievements', '#/pokrok/milniky', ['#/uspechy', '#/pokrok'], 'progress', 'milestones'),
  route('bodySystems', '#/pokrok/telo', [], 'progress', 'body'),
  route('bar', '#/pokrok/uspora', ['#/bar'], 'progress', 'savings'),
  route('settings', '#/profil', ['#/nastaveni'], 'profile'),
  route('risk', '#/dotaznik', [], null), // reachable from Dnes, Profil and the craving screen
  route('craving', '#/chut', [], null), // reached from the "Mám chuť" buttons
  route('about', '#/o-aplikaci', [], null), // reached from the version link in the header and from Profil
]);

export const DEFAULT_ROUTE = ROUTES[0];

/** `#/dnes/` and `#/dnes` are the same address. */
function normalize(hash) {
  const text = typeof hash === 'string' ? hash : '';
  return text.length > 2 ? text.replace(/\/+$/, '') : text;
}

/**
 * The route of a location hash. `canonical` is false when the hash was an alias (or the trailing-slash form);
 * an empty or unknown hash gives the default route.
 * @param {string} hash
 * @returns {{ route: typeof ROUTES[number], known: boolean, alias: boolean }}
 */
export function resolve(hash) {
  const wanted = normalize(hash);
  for (const candidate of ROUTES) {
    if (candidate.hash === wanted) return { route: candidate, known: true, alias: normalize(hash) !== hash };
    if (candidate.aliases.includes(wanted)) return { route: candidate, known: true, alias: true };
  }
  return { route: DEFAULT_ROUTE, known: false, alias: false };
}

/** The routes that make up the sub-navigation of a route's tab; empty unless the tab has two or more real contents. */
export function subRoutes(current) {
  if (!current || !current.tab) return [];
  const same = ROUTES.filter((candidate) => candidate.tab === current.tab && candidate.sub);
  return same.length >= 2 ? same : [];
}

/** Every hash the app understands: canonical and alias. */
export function allHashes() {
  return ROUTES.flatMap((candidate) => [candidate.hash, ...candidate.aliases]);
}

/** Canonical hashes only (what links inside the app must use). */
export function canonicalHashes() {
  return ROUTES.map((candidate) => candidate.hash);
}
