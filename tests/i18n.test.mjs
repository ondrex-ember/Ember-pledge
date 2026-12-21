import test from 'node:test';
import assert from 'node:assert/strict';
import { cs, pluralCravings, pluralDays, pluralMonths, pluralYears, formatDate, formatDateTime, MONTH_NAMES } from '../src/i18n/cs.js';
import * as enLocale from '../src/i18n/en.js';
import { createI18n, mergeCatalog, pickLocalized } from '../src/i18n/create.js';
import { LANGUAGE_KEY, LOCALES } from '../src/i18n/index.js';
import { CATALOG, catalogEntry } from '../src/domain/catalog.js';
import { plural, pluralCategory, pluralForm } from '../src/i18n/plural.js';

// ---- plurals -------------------------------------------------------------------------------------

// The hand-rolled Czech rule of build 25, kept here as the reference the Intl.PluralRules forms must reproduce.
function oldCzech(n, one, few, other) {
  if (n === 1) return `1 ${one}`;
  if (n >= 2 && n <= 4) return `${n} ${few}`;
  return `${n} ${other}`;
}

test('Czech plurals give the same text as the hand-rolled rule for every whole count 0 to 1100', () => {
  for (let n = 0; n <= 1100; n += 1) {
    assert.equal(pluralDays(n), oldCzech(n, 'den', 'dny', 'dní'), `days ${n}`);
    assert.equal(pluralMonths(n), oldCzech(n, 'měsíc', 'měsíce', 'měsíců'), `months ${n}`);
    assert.equal(pluralYears(n), oldCzech(n, 'rok', 'roky', 'let'), `years ${n}`);
    assert.equal(pluralCravings(n), oldCzech(n, 'chuť', 'chutě', 'chutí'), `cravings ${n}`);
  }
});

test('English plurals have two forms', () => {
  assert.deepEqual([0, 1, 2, 5, 21, 100].map(enLocale.pluralDays), ['0 days', '1 day', '2 days', '5 days', '21 days', '100 days']);
  assert.equal(enLocale.pluralMonths(1), '1 month');
  assert.equal(enLocale.pluralMonths(3), '3 months');
  assert.equal(enLocale.pluralYears(1), '1 year');
  assert.equal(enLocale.pluralYears(2), '2 years');
  assert.equal(enLocale.pluralCravings(1), '1 craving');
  assert.equal(enLocale.pluralCravings(4), '4 cravings');
});

test('a language with other rules is only another set of forms (Polish, French)', () => {
  const polish = Object.freeze({ one: 'dzień', few: 'dni', many: 'dni', other: 'dnia' });
  assert.deepEqual([1, 2, 5, 22, 25].map((n) => pluralForm('pl', n, polish)), ['dzień', 'dni', 'dni', 'dni', 'dni']);
  assert.equal(pluralForm('pl', 1.5, polish), 'dnia');
  assert.equal(plural('fr', 0, { one: 'jour', other: 'jours' }), '0 jour'); // CLDR: French treats 0 as singular
  assert.equal(plural('fr', 2, { one: 'jour', other: 'jours' }), '2 jours');
  assert.equal(pluralCategory('cs', 3), 'few');
  assert.equal(pluralCategory('cs', 1.5), 'many');
});

test('a form the language lists no category for falls back to "other"', () => {
  assert.equal(pluralForm('cs', 1.5, { one: 'den', few: 'dny', other: 'dní' }), 'dní');
});

// ---- the language bundle -------------------------------------------------------------------------

test('mergeCatalog replaces what the overlay has, merges objects and keeps the rest, without touching the base', () => {
  const base = Object.freeze({
    a: 'x', n: Object.freeze({ b: 'y', c: Object.freeze({ d: 'z' }) }), list: Object.freeze(['p', 'q']), f: () => 'base',
  });
  const overlay = Object.freeze({ n: Object.freeze({ b: 'Y', c: Object.freeze({ e: 'E' }) }), list: Object.freeze(['P']), f: () => 'overlay' });
  const merged = mergeCatalog(base, overlay);
  assert.equal(merged.a, 'x');
  assert.equal(merged.n.b, 'Y');
  assert.deepEqual({ ...merged.n.c }, { d: 'z', e: 'E' });
  assert.deepEqual([...merged.list], ['P']);
  assert.equal(merged.f(), 'overlay');
  assert.equal(base.n.b, 'y');
  assert.equal(base.f(), 'base');
  assert.equal(Object.isFrozen(merged), true);
  assert.equal(Object.isFrozen(merged.n), true);
  assert.equal(mergeCatalog(base, undefined), base);
});

test('Czech is the default for a missing, unknown or non-text choice, and its bundle is the catalog itself', () => {
  for (const requested of [undefined, null, '', 'de', 'EN', 42, {}]) {
    const bundle = createI18n(LOCALES, requested);
    assert.equal(bundle.lang, 'cs', String(requested));
    assert.equal(bundle.msg, cs, 'no copy and no merge for the default language');
    assert.equal(bundle.tag, 'cs-CZ');
  }
});

test('English: its own tag, helpers, plurals and texts, with no Czech fallback left', () => {
  const bundle = createI18n(LOCALES, 'en');
  assert.equal(bundle.lang, 'en');
  assert.equal(bundle.tag, 'en-GB');
  assert.equal(bundle.pluralDays(2), '2 days');
  assert.equal(bundle.MONTH_NAMES.length, 12);
  assert.equal(bundle.msg.nav.today, 'Today');
  assert.equal(bundle.msg.appearance.heading, 'Appearance');
  assert.equal(bundle.msg.today.summaryHeading, 'Overview');
  assert.notEqual(bundle.msg.today.summaryHeading, cs.today.summaryHeading, 'the English catalog is complete: nothing falls back to Czech');
  assert.equal(typeof bundle.msg.today.streak, 'function');
  assert.equal(bundle.msg.body.avatar.tiers.beacon.name, 'Beacon');
  assert.equal(bundle.msg.risk.questions.seizure.startsWith('Have you had a seizure'), true);
});

test('dates: Czech day. month. year, English 8 Dec 2026 with 24-hour times', () => {
  assert.equal(formatDate('2026-12-08'), '8. 12. 2026');
  assert.equal(enLocale.formatDate('2026-12-08'), '8 Dec 2026');
  const ms = new Date(2026, 11, 9, 2, 10).getTime();
  assert.equal(formatDateTime(ms), '9. 12. 2026 02:10');
  assert.equal(enLocale.formatDateTime(ms), '9 Dec 2026 02:10');
  assert.equal(MONTH_NAMES[11], 'prosinec');
  assert.equal(enLocale.MONTH_NAMES[11], 'December');
});

test('Intl helpers follow the language and the currency stays the caller\'s', () => {
  const options = { style: 'currency', currency: 'CZK', minimumFractionDigits: 0, maximumFractionDigits: 2 };
  assert.equal(createI18n(LOCALES, 'cs').intlNumber(options).format(1710.5), new Intl.NumberFormat('cs-CZ', options).format(1710.5));
  assert.equal(createI18n(LOCALES, 'en').intlNumber(options).format(1710.5), new Intl.NumberFormat('en-GB', options).format(1710.5));
  const day = { weekday: 'short', timeZone: 'UTC' };
  const date = new Date(Date.UTC(2026, 11, 7));
  assert.equal(createI18n(LOCALES, 'cs').intlDateTime(day).format(date), 'po');
  assert.equal(createI18n(LOCALES, 'en').intlDateTime(day).format(date), 'Mon');
});

test('sorting follows the language: in Czech "ch" sorts after "h"', () => {
  const sort = (lang) => ['Chata', 'Hrad', 'Čaj', 'Dub'].sort(createI18n(LOCALES, lang).compareText);
  assert.deepEqual(sort('cs'), ['Čaj', 'Dub', 'Hrad', 'Chata']);
  assert.deepEqual(sort('en'), ['Čaj', 'Chata', 'Dub', 'Hrad']);
});

test('localized and itemName take the active language and fall back to the default', () => {
  const map = { cs: 'Ahoj', en: 'Hello' };
  assert.equal(pickLocalized(map, 'en'), 'Hello');
  assert.equal(pickLocalized({ cs: 'Ahoj' }, 'en'), 'Ahoj');
  assert.equal(pickLocalized({ en: 'Hello' }, 'de'), undefined);
  assert.equal(pickLocalized('Ahoj', 'cs'), undefined);
  assert.equal(pickLocalized(null, 'cs'), undefined);

  const locales = {
    ...LOCALES,
    en: { ...LOCALES.en, catalog: Object.freeze({ world: Object.freeze({ names: Object.freeze({ med_001: 'Writing lectern' }) }) }) },
  };
  const en = createI18n(locales, 'en');
  const entry = (id) => ({ id, name: `cs ${id}` });
  assert.equal(en.itemName(entry('med_001')), 'Writing lectern');
  assert.equal(en.itemName(entry('med_002')), 'cs med_002', 'an untranslated object keeps the catalog name');
  assert.equal(createI18n(locales, 'cs').itemName(entry('med_001')), 'cs med_001');
  assert.equal(en.localized(map), 'Hello');
  assert.equal(createI18n(locales, 'cs').localized(map), 'Ahoj');
});

// ---- the stored choice (src/i18n/index.js reads it once, when it is first evaluated) -------------

async function loadIndexWith(storage, tag) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    return await import(`../src/i18n/index.js?${tag}`);
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
}

test('index.js: no stored choice or a bad one is Czech; a stored "en" is English; blocked storage is Czech', async () => {
  const get = (value) => ({ getItem: (key) => (key === LANGUAGE_KEY ? value : null), setItem() {} });
  assert.equal((await loadIndexWith(get(null), 'none')).LANG, 'cs');
  assert.equal((await loadIndexWith(get('xx'), 'bad')).LANG, 'cs');
  const english = await loadIndexWith(get('en'), 'en');
  assert.equal(english.LANG, 'en');
  assert.equal(english.TAG, 'en-GB');
  assert.equal(english.pluralDays(3), '3 days');
  const blocked = await loadIndexWith({ getItem() { throw new Error('blocked'); } }, 'blocked');
  assert.equal(blocked.LANG, 'cs');
});

test('storeLanguage stores a known language under one key and reports blocked storage', async () => {
  const saved = new Map();
  const index = await loadIndexWith({ getItem: () => null, setItem: (key, value) => saved.set(key, value) }, 'store');
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: { setItem: (key, value) => saved.set(key, value) }, configurable: true, writable: true });
  try {
    assert.equal(index.storeLanguage('en'), true);
    assert.deepEqual([...saved], [[LANGUAGE_KEY, 'en']]);
    assert.equal(index.storeLanguage('de'), false);
    assert.equal(index.storeLanguage(undefined), false);
    Object.defineProperty(globalThis, 'localStorage', { value: { setItem() { throw new Error('quota'); } }, configurable: true, writable: true });
    assert.equal(index.storeLanguage('cs'), false);
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
});

// ---- parity of a language with the Czech catalog -------------------------------------------------

const kind = (value) => (typeof value === 'function' ? 'function' : Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value);

/**
 * Problems of `overlay` against the source catalog `base`: keys the source does not have, different kinds,
 * functions of another arity (a different number of arguments), arrays of another length, and (with
 * `requireAll`) keys the overlay lacks. Empty means the overlay fits. `open` lists the paths of maps keyed by something
 * other than the source catalog (the object names of `world.names`, keyed by the catalogue ids: they have their own test).
 */
export function catalogProblems(base, overlay, { requireAll = false, path = '', open = [] } = {}) {
  const problems = [];
  for (const key of Object.keys(overlay)) {
    const where = path ? `${path}.${key}` : key;
    if (open.includes(where)) continue;
    if (!Object.prototype.hasOwnProperty.call(base, key)) { problems.push(`${where}: not in the source catalog`); continue; }
    const a = base[key];
    const b = overlay[key];
    if (kind(a) !== kind(b)) { problems.push(`${where}: ${kind(b)} instead of ${kind(a)}`); continue; }
    if (kind(a) === 'function' && a.length !== b.length) problems.push(`${where}: takes ${b.length} arguments, the source ${a.length}`);
    if (kind(a) === 'array' && a.length !== b.length) problems.push(`${where}: ${b.length} items, the source ${a.length}`);
    if (kind(a) === 'object') problems.push(...catalogProblems(a, b, { requireAll, path: where, open }));
  }
  if (requireAll) {
    for (const key of Object.keys(base)) {
      if (!Object.prototype.hasOwnProperty.call(overlay, key)) problems.push(`${path ? `${path}.${key}` : key}: missing`);
    }
  }
  return problems;
}

test('catalogProblems finds a missing key, a stray key, a kind change, another arity and another array length', () => {
  const base = { a: 'x', n: { b: (p, q) => `${p}${q}`, list: ['1', '2'] } };
  assert.deepEqual(catalogProblems(base, { a: 'y', n: { b: (p, q) => p + q, list: ['1', '2'] } }, { requireAll: true }), []);
  assert.deepEqual(catalogProblems(base, {}, { requireAll: true }), ['a: missing', 'n: missing']);
  assert.deepEqual(catalogProblems(base, {}), []);
  assert.deepEqual(catalogProblems(base, { z: 'q' }), ['z: not in the source catalog']);
  assert.deepEqual(catalogProblems(base, { a: () => 'y' }), ['a: function instead of string']);
  assert.deepEqual(catalogProblems(base, { n: { b: (p) => p } }), ['n.b: takes 1 arguments, the source 2']);
  assert.deepEqual(catalogProblems(base, { n: { list: ['1'] } }), ['n.list: 1 items, the source 2']);
  assert.deepEqual(catalogProblems(base, { n: {} }, { requireAll: true }), ['n.b: missing', 'n.list: missing', 'a: missing']);
});

test('every language fits the Czech catalog; one marked complete has every key', () => {
  for (const [code, locale] of Object.entries(LOCALES)) {
    assert.deepEqual(catalogProblems(cs, locale.catalog, { requireAll: locale.complete, open: ['world.names'] }), [], code);
  }
  assert.equal(LOCALES.cs.complete, true);
  assert.equal(LOCALES.en.complete, true, 'English is translated (build 35, L1)');
});

test('the names of the 365 objects: a complete language has one for every catalogue id and none for another', () => {
  const ids = CATALOG.map((entry) => entry.id);
  assert.equal(ids.length, 365);
  for (const [code, locale] of Object.entries(LOCALES)) {
    const names = locale.catalog.world?.names ?? {};
    for (const id of Object.keys(names)) assert.ok(ids.includes(id), `${code}: ${id} is not a catalogue id`);
    for (const id of Object.keys(names)) assert.match(names[id], /\S/, `${code}: ${id} is empty`);
    if (locale.complete && code !== 'cs') for (const id of ids) assert.ok(names[id], `${code}: no name for ${id}`);
  }
  assert.equal(LOCALES.en.catalog.world.names.med_097, 'Straw mattress');
  assert.equal(createI18n(LOCALES, 'en').itemName(catalogEntry('med_097')), 'Straw mattress');
  assert.equal(createI18n(LOCALES, 'cs').itemName(catalogEntry('med_097')), 'Slamník');
});

const CZECH_LETTERS = /[ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ]/;
/** Every text of a catalog, with the path: strings, array items and the source of functions. */
function textsOf(value, path = '', out = [], withFunctions = true) {
  if (typeof value === 'string') out.push([path, value]);
  else if (typeof value === 'function') { if (withFunctions) out.push([path, String(value)]); }
  else if (Array.isArray(value)) value.forEach((item, i) => textsOf(item, `${path}[${i}]`, out, withFunctions));
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) textsOf(item, path ? `${path}.${key}` : key, out, withFunctions);
  return out;
}

test('no Czech letter is left in the English texts (the endonym of Czech is the one allowed exception)', () => {
  const allowed = new Set(['settings.languageOptions.cs', 'settings.rowLanguage']);
  const left = textsOf(LOCALES.en.catalog)
    .filter(([path]) => !allowed.has(path))
    .filter(([, text]) => CZECH_LETTERS.test(text))
    .map(([path]) => path);
  assert.deepEqual(left, []);
  assert.equal(CZECH_LETTERS.test(LOCALES.en.catalog.settings.languageOptions.cs), true, 'the endonym is the only Czech text');
  assert.equal(LOCALES.en.catalog.settings.languageOptions.en, 'English');
});

test('English texts are plain: no empty text, no doubled space, no leftover placeholder', () => {
  for (const [path, text] of textsOf(LOCALES.en.catalog, '', [], false)) {
    if (path.includes('.names.') || path.startsWith('world.descriptions.')) continue; // names and descriptions are checked as a list below
    assert.match(text, /\S/, path);
    assert.doesNotMatch(text, /\s{2,}/, `${path}: doubled space`);
    assert.doesNotMatch(text, /TODO|XXX|\?\?\?/, path);
  }
  for (const [path, text] of textsOf(LOCALES.en.catalog.world.names, '', [], false)) assert.doesNotMatch(text, /\s{2,}|^\s|\s$/, path);
});

test('the English texts keep the safety numbers: 155, 112 and, in the questionnaire, 116 123', () => {
  const en = LOCALES.en.catalog;
  for (const text of [en.disclaimer.points[2], en.risk.emergency, en.risk.result.urgent, en.body.hours.safety.text, en.body.disclaimer[3]]) {
    assert.match(text, /155/);
    assert.match(text, /112/);
    assert.match(text, /Czech/i, 'the numbers are named as Czech emergency numbers');
  }
  assert.match(en.risk.selfHarm, /116 123/);
  assert.match(en.risk.selfHarm, /112/);
  assert.match(en.body.game.helpHint, /155 and 112/);
  assert.match(en.craving.helpHint, /155 and 112/);
});

test('every language has the same helpers, 12 month names and working plurals and dates', () => {
  for (const [code, locale] of Object.entries(LOCALES)) {
    const h = locale.helpers;
    assert.deepEqual(Object.keys(h).sort(), ['MONTH_NAMES', 'formatDate', 'formatDateTime', 'pluralCravings', 'pluralDays', 'pluralMonths', 'pluralYears'], code);
    assert.equal(h.MONTH_NAMES.length, 12, code);
    for (const f of [h.pluralDays, h.pluralMonths, h.pluralYears, h.pluralCravings]) {
      for (const n of [0, 1, 2, 5]) assert.match(f(n), new RegExp(`^${n} \\S+$`), `${code} ${n}`);
    }
    assert.match(h.formatDate('2026-12-08'), /2026/, code);
    assert.match(h.formatDateTime(new Date(2026, 11, 9, 2, 10).getTime()), /02:10$/, code);
  }
});
