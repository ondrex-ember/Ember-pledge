// English overlay (build 26: the mechanics only). The texts are translated in a later build; until then
// every key missing here falls back to the Czech catalog (src/i18n/create.js), and the language is not
// offered anywhere in the UI. The English texts (L0, L1) are working translations, not reviewed wording (owner, 18. 12. 2026).
// Dates, month names and plurals are real so the layer can be tested.
// Wording of disclaimer/safety texts stays a placeholder until clinical and legal review (MRD 12.3, 12.6).

import { plural, pluralForm } from './plural.js';

const TAG = 'en';

const DAY_FORMS = Object.freeze({ one: 'day', other: 'days' });
const MONTH_FORMS = Object.freeze({ one: 'month', other: 'months' });
const YEAR_FORMS = Object.freeze({ one: 'year', other: 'years' });
const CRAVING_FORMS = Object.freeze({ one: 'craving', other: 'cravings' });
const CONFIRMED_DAY_FORMS = Object.freeze({ one: 'confirmed day', other: 'confirmed days' });
const VIRTUAL_PORTION_FORMS = Object.freeze({ one: 'virtual portion', other: 'virtual portions' });
const RUN_UNIT_FORMS = Object.freeze({
  week: Object.freeze({ one: 'week', other: 'weeks' }),
  month: Object.freeze({ one: 'month', other: 'months' }),
  year: Object.freeze({ one: 'year', other: 'years' }),
});
const COUNT_WORDS = Object.freeze(['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']);
const DAY_ORDINALS = Object.freeze(['', 'The first', 'The second', 'The third', 'The fourth', 'The fifth', 'The sixth']);

/** The milestone line of a run (src/domain/day-notes.js `runMilestone`): "The sixth day is behind you.", "More than two weeks are behind you." */
function runLine({ unit, count, exact }) {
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

/** Overlay of src/i18n/cs.js `cs`; the rest is filled in when English is translated (L1). New texts of a build come in both languages. */
export const en = Object.freeze({
  nav: Object.freeze({
    label: 'Main navigation',
    subLabel: (tab) => `${tab}: sections`,
    today: 'Today',
    world: 'World',
    records: 'Records',
    progress: 'Progress',
    profile: 'Profile',
    milestones: 'Milestones',
    savings: 'Savings',
    body: 'Body',
    calendar: 'Calendar',
    cravings: 'Cravings',
    feelings: 'Feelings',
  }),

  appearance: Object.freeze({
    heading: 'Appearance',
    intro: 'Colour theme of the app. The choice is stored on this device only and applies at once.',
    legend: 'Colour theme',
    dark: 'Dark',
    light: 'Light',
  }),

  views: Object.freeze({
    achievements: Object.freeze({ title: 'Milestones' }),
    bar: Object.freeze({ title: 'Virtual savings' }),
    bodySystems: Object.freeze({ title: 'Body' }),
    history: Object.freeze({ title: 'Calendar' }),
    cravings: Object.freeze({ title: 'Cravings' }),
    feelings: Object.freeze({ title: 'Feelings' }),
  }),

  settings: Object.freeze({
    settingsHeading: 'Settings',
    rowUnits: 'Units and currency',
    rowBackup: 'Backup and restore',
    rowPrivacy: 'Privacy and storage',
    privacyIntro: 'Your data stays on this device only and is never sent anywhere. The app has no account and no analytics.',
  }),

  profile: Object.freeze({
    head: Object.freeze({ noName: 'No name yet', world: 'World', mode: 'Medieval' }),
    sectionNames: Object.freeze({ personal: 'Personal details', goals: 'Abstinence goals', history: 'Drinking history', health: 'Health details' }),
    failedSection: (name) => `The profile could not be saved. Check the values in the section "${name}".`,
    unitNames: Object.freeze({ metric: 'Metric', imperial: 'Imperial' }),
    currencyLabel: 'Currency',
    currencySaved: 'Currency saved.',
    currencyNote: 'The currency only changes how amounts are labelled in Virtual savings and in drink prices. Amounts are not converted.',
  }),

  bar: Object.freeze({
    settingsSummary: 'Drinks',
    currencyNote: (code) => `Currency: ${code}.`,
    currencyLink: 'Change in Profile',
    heroCaption: 'Indicative virtual savings (last 30 days)',
    heroPortions: (n) => `${n} ${pluralForm(TAG, n, VIRTUAL_PORTION_FORMS)}`,
  }),

  achievements: Object.freeze({
    unlockedHeading: 'Unlocked milestones',
    nextHeading: 'Next milestone',
    dotLabel(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return String(n);
      return n % 12 === 0 ? `${n / 12} y` : `${n} mo`;
    },
    unlockedAt: (date) => `unlocked ${date}`,
    showAll: (n) => `Show all (${n})`,
    showLess: 'Show fewer',
    linksLabel: 'Related views',
    linkBody: 'What studies describe',
    linkSavings: 'Virtual savings',
  }),

  feelings: Object.freeze({
    intro: 'Note how you feel right now. Entries are optional and stay on this device only.',
  }),

  history: Object.freeze({
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    gridHint: 'Tap a day to record or edit it. Today is confirmed tomorrow, on the Today screen.',
    legendLabel: 'What the marks mean',
    today: 'today',
    yesterday: "Yesterday's entry",
    listHeading: 'Days of the month',
    status: Object.freeze({ confirmed: 'No alcohol', lapse: 'Non-abstinent day', open: 'Today: still open', unrecorded: 'No entry', future: 'Not yet' }),
  }),

  craving: Object.freeze({
    heading: 'Craving right now',
    elapsedLabel: 'Time elapsed',
    back: 'Back',
    log: Object.freeze({
      intro: 'Record a new craving here, add an earlier one and read your own numbers.',
      running: 'A craving is running right now.',
    }),
  }),

  today: Object.freeze({
    dateLine: (ms) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ms),
    confirmedLabel: (n) => pluralForm(TAG, n, CONFIRMED_DAY_FORMS),
    since: (days, hours) => `${days} d ${hours} h since the start`,
    actionsLabel: 'Quick actions',
    portal: Object.freeze({
      title: 'My world',
      count: (n, total) => `${n} of ${total} objects`,
    }),
    dayProgress: Object.freeze({
      label: (n) => `Confirmed day ${n}`,
      open: 'Today',
      percent: (percent) => `${percent} % of the day`,
      aria: (percent) => `Today: ${percent} % of the day has passed until midnight`,
    }),
    morning: Object.freeze({
      row: "Yesterday's entry",
      rowState: Object.freeze({ unrecorded: 'waiting for your entry', confirmed: 'no alcohol', lapse: 'non-abstinent day' }),
    }),
  }),

  body: Object.freeze({
    pageHeading: 'What changes in the body',
    pageSubtitle: 'General information, not a diagnosis',
    sourcesRow: Object.freeze({
      title: 'Sources and method',
      legendHeading: 'What the level of evidence means',
      referencesHeading: 'Sources used',
      methodHeading: 'How the period is chosen',
      method:
        'Which period a system shows depends on the days since the last drink, or on the length of the current run of confirmed days. The texts describe what the studies cited report about groups of people; they do not say what is happening in your body.',
      methodNote: 'Working wording without medical or legal review.',
    }),
    systemsLink: 'Body systems and sources: Progress → Body',
    systemsHoursNote: 'During the first 48 hours the chapters of the hourly journey replace the overview of body systems. You will find them on the Today screen; the overview appears when the hourly journey ends.',
    systemsHoursLink: 'Open Today',
    hours: Object.freeze({
      todayLink: 'The chapter, the time elapsed and the countdown are on Today',
    }),
    // Build 34 (working translation): the line under the name of the flame and what changed at the hearth that day. The
    // names of the flame levels and of the home's objects come with L1 (until then they are the Czech ones).
    avatar: Object.freeze({
      run: runLine,
      notes: Object.freeze({
        flame: (name) => `The flame has grown to the level "${name}".`,
        firewood: 'A basket of firewood stands by the fireplace.',
        fireplace: 'The fireplace is bigger.',
        platform: 'A stone platform has been added by the fireplace.',
        item: (name) => `New in the home: ${name}.`,
      }),
    }),
  }),
});
