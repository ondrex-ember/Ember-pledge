// The language of the app: the stored choice (device-local, not part of the export or the database)
// or Czech. Everything else imports its texts and formats from here, never from cs.js directly.
//
// The language is fixed when the first module is evaluated (modules bind `const t = msg.xxx` at the
// top level), so a change is stored and the page reloaded; nothing is re-rendered in place.
// Czech is the default for everybody: the browser language is deliberately not consulted.

import { createI18n } from './create.js';
import * as csLocale from './cs.js';
import * as enLocale from './en.js';

export const DEFAULT_LANG = 'cs';
/** localStorage key of the chosen language. */
export const LANGUAGE_KEY = 'ember.lang';

function helpersOf(locale) {
  return {
    formatDate: locale.formatDate,
    formatDateTime: locale.formatDateTime,
    MONTH_NAMES: locale.MONTH_NAMES,
    pluralDays: locale.pluralDays,
    pluralMonths: locale.pluralMonths,
    pluralYears: locale.pluralYears,
    pluralCravings: locale.pluralCravings,
  };
}

/** The languages of the app. `complete: false` means not fully translated (not offered in the UI); English is complete since build 35. */
export const LOCALES = Object.freeze({
  cs: Object.freeze({ tag: 'cs-CZ', collation: 'cs', complete: true, catalog: csLocale.cs, helpers: helpersOf(csLocale) }),
  en: Object.freeze({ tag: 'en-GB', collation: 'en', complete: true, catalog: enLocale.en, helpers: helpersOf(enLocale) }),
});

function readStoredLanguage() {
  try {
    return globalThis.localStorage?.getItem(LANGUAGE_KEY) ?? null;
  } catch {
    return null; // storage blocked or unavailable: Czech
  }
}

const active = createI18n(LOCALES, readStoredLanguage(), DEFAULT_LANG);

export const LANG = active.lang;
export const TAG = active.tag;
export const msg = active.msg;
export const {
  formatDate,
  formatDateTime,
  MONTH_NAMES,
  pluralDays,
  pluralMonths,
  pluralYears,
  pluralCravings,
  intlDateTime,
  intlNumber,
  compareText,
  localized,
  itemName,
} = active;

if (typeof document !== 'undefined') document.documentElement.lang = LANG;

/** Stores the language for the next start (the caller reloads the page). False for an unknown code or blocked storage. */
export function storeLanguage(lang) {
  if (typeof lang !== 'string' || !Object.prototype.hasOwnProperty.call(LOCALES, lang)) return false;
  try {
    globalThis.localStorage.setItem(LANGUAGE_KEY, lang);
    return true;
  } catch {
    return false;
  }
}
