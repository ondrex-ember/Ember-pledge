// English helpers (L1, build 35): plural forms, the line of a run, dates and month names. A leaf module: the text files
// (en-daily.js, en-account.js, en-body.js, en-safety.js, en-world.js) import from here and src/i18n/en.js re-exports it.
// The English texts (L0, L1) are working translations, not reviewed wording (owner, 18. 12. 2026).
// Wording of disclaimer/safety texts stays working wording until clinical and legal review (MRD 12.3, 12.6).

import { plural, pluralForm } from './plural.js';

export const TAG = 'en';

export const DAY_FORMS = Object.freeze({ one: 'day', other: 'days' });
export const MONTH_FORMS = Object.freeze({ one: 'month', other: 'months' });
export const YEAR_FORMS = Object.freeze({ one: 'year', other: 'years' });
export const CRAVING_FORMS = Object.freeze({ one: 'craving', other: 'cravings' });
export const CONFIRMED_DAY_FORMS = Object.freeze({ one: 'confirmed day', other: 'confirmed days' });
export const VIRTUAL_PORTION_FORMS = Object.freeze({ one: 'virtual portion', other: 'virtual portions' });
const RUN_UNIT_FORMS = Object.freeze({
  week: Object.freeze({ one: 'week', other: 'weeks' }),
  month: Object.freeze({ one: 'month', other: 'months' }),
  year: Object.freeze({ one: 'year', other: 'years' }),
});
const COUNT_WORDS = Object.freeze(['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']);
const DAY_ORDINALS = Object.freeze(['', 'The first', 'The second', 'The third', 'The fourth', 'The fifth', 'The sixth']);

/** The milestone line of a run (src/domain/day-notes.js `runMilestone`): "The sixth day is behind you.", "More than two weeks are behind you." */
export function runLine({ unit, count, exact }) {
  if (unit === 'day') return DAY_ORDINALS[count] ? `${DAY_ORDINALS[count]} day is behind you.` : `Day ${count} is behind you.`;
  const word = COUNT_WORDS[count] ?? String(count);
  const noun = pluralForm(TAG, count, RUN_UNIT_FORMS[unit]);
  const be = count === 1 ? 'is' : 'are';
  return exact ? `${word[0].toUpperCase()}${word.slice(1)} ${noun} ${be} behind you.` : `More than ${word} ${noun} ${be} behind you.`;
}

/** 1 day, 2 days, 0 days. */
export function pluralDays(n) {
  return plural(TAG, n, DAY_FORMS);
}

/** 1 month, 2 months. */
export function pluralMonths(n) {
  return plural(TAG, n, MONTH_FORMS);
}

/** 1 year, 2 years. */
export function pluralYears(n) {
  return plural(TAG, n, YEAR_FORMS);
}

/** 1 craving, 2 cravings. */
export function pluralCravings(n) {
  return plural(TAG, n, CRAVING_FORMS);
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** YYYY-MM-DD -> "8 Dec 2026". */
export function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return DATE.format(new Date(Date.UTC(year, month - 1, day)));
}

/** Instant (ms) -> "9 Dec 2026 02:10" in the device time zone (24 hours). */
export function formatDateTime(ms) {
  const date = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${DATE.format(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())))} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const MONTH_NAMES = Object.freeze([
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]);
