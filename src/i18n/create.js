// Pure factory of the active language bundle. No DOM, no storage: src/i18n/index.js reads the stored
// choice and calls this; tests call it with any language.
//
// A locale is `{ tag, collation, complete, catalog, helpers }`:
//   tag        BCP 47 tag for Intl ('cs-CZ', 'en-GB')
//   collation  language tag for sorting ('cs', 'en')
//   complete   true when every key of the default language's catalog is translated (tests/i18n.test.mjs)
//   catalog    the texts: nested objects, strings and functions (src/i18n/cs.js `cs`)
//   helpers    formatDate, formatDateTime, MONTH_NAMES and the pluralX functions of that language
// The default language is the source: a language that is not complete falls back to its keys.

/** Deep copy of `base` in which every key present in `overlay` is replaced; plain objects are merged, anything else is replaced. */
export function mergeCatalog(base, overlay) {
  if (overlay === undefined || overlay === null) return base;
  const out = {};
  for (const key of Object.keys(base)) out[key] = base[key];
  for (const key of Object.keys(overlay)) {
    const own = base[key];
    const next = overlay[key];
    out[key] = isPlain(own) && isPlain(next) ? mergeCatalog(own, next) : next;
  }
  return Object.freeze(out);
}

function isPlain(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** The text of a language from a `{ cs: ..., en: ... }` map, falling back to the default language; undefined when neither exists. */
export function pickLocalized(map, lang, fallback = 'cs') {
  if (!isPlain(map)) return undefined;
  return map[lang] ?? map[fallback];
}

/**
 * @param {Record<string, {tag: string, collation: string, complete: boolean, catalog: object, helpers: object}>} locales
 * @param {string | null | undefined} requested language code asked for (stored choice); unknown values give the default
 * @param {string} defaultLang the source language of the catalog
 */
export function createI18n(locales, requested, defaultLang = 'cs') {
  const lang = typeof requested === 'string' && Object.prototype.hasOwnProperty.call(locales, requested) ? requested : defaultLang;
  const locale = locales[lang];
  const source = locales[defaultLang];
  const msg = lang === defaultLang ? source.catalog : mergeCatalog(source.catalog, locale.catalog);
  const helpers = { ...source.helpers, ...locale.helpers };

  return Object.freeze({
    lang,
    tag: locale.tag,
    msg,
    formatDate: helpers.formatDate,
    formatDateTime: helpers.formatDateTime,
    MONTH_NAMES: helpers.MONTH_NAMES,
    pluralDays: helpers.pluralDays,
    pluralMonths: helpers.pluralMonths,
    pluralYears: helpers.pluralYears,
    pluralCravings: helpers.pluralCravings,
    /** Intl.DateTimeFormat in the active language. */
    intlDateTime: (options) => new Intl.DateTimeFormat(locale.tag, options),
    /** Intl.NumberFormat in the active language (the currency stays a separate setting: pass it in options). */
    intlNumber: (options) => new Intl.NumberFormat(locale.tag, options),
    /** Sort order of two texts in the active language. */
    compareText: (a, b) => a.localeCompare(b, locale.collation),
    /** Text of the active language from a `{ cs, en }` map (falls back to the default language). */
    localized: (map) => pickLocalized(map, lang, defaultLang),
    /** Display name of a catalog object: the active language's name for its id, else the catalog's (default language) name. */
    itemName: (entry) => msg.world?.names?.[entry.id] ?? entry.name,
  });
}
