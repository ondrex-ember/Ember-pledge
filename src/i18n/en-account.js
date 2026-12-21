// English texts of the frame, the account and the savings (L1, build 35): navigation, titles, Profile and settings, the virtual
// savings, milestones, the disclaimer and the footer. Working translation, not reviewed wording (owner, 18. 12. 2026). The
// source is src/i18n/cs.js; keys, function arities and array lengths are the same (tests/i18n.test.mjs).
// The region of the English version is still the Czech one: default drinks, prices and emergency numbers are the Czech ones.

import { pluralForm } from './plural.js';
import { TAG, VIRTUAL_PORTION_FORMS, pluralDays, pluralMonths, pluralYears } from './en-helpers.js';

export const enAccount = Object.freeze({
  appName: 'Ember Pledge',
  skipLink: 'Skip to content',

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
    today: Object.freeze({ title: 'Today' }),
    history: Object.freeze({ title: 'Calendar' }),
    cravings: Object.freeze({ title: 'Cravings' }),
    feelings: Object.freeze({ title: 'Feelings' }),
    bar: Object.freeze({ title: 'Virtual savings' }),
    achievements: Object.freeze({ title: 'Milestones' }),
    body: Object.freeze({ title: 'Body and flame' }),
    bodySystems: Object.freeze({ title: 'Body' }),
    settings: Object.freeze({ title: 'Profile and settings' }),
    risk: Object.freeze({ title: 'Risk-day questionnaire' }),
    craving: Object.freeze({ title: 'Craving' }),
    about: Object.freeze({ title: 'About' }),
  }),

  settings: Object.freeze({
    aboutLink: (version, build) => `About the app and version history (v${version}, build ${build})`,
    settingsHeading: 'Settings',
    rowLanguage: 'Language · Jazyk',
    rowUnits: 'Units and currency',
    rowBackup: 'Backup and restore',
    rowPrivacy: 'Privacy and storage',
    languageIntro: 'Language of the app. The choice is stored on this device only; the app reloads after a change. Your data and the export do not depend on the language.',
    languageLegend: 'Language of the app',
    languageOptions: Object.freeze({ cs: 'Čeština', en: 'English' }),
    languageNote: 'The English version is a working translation without review, health and safety texts included. The region is still the Czech one: emergency numbers, default drinks and prices are those of the Czech Republic.',
    languageFailed: 'The choice could not be stored (the browser storage is blocked). The language stays as it is.',
    privacyIntro: 'Your data stays on this device only and is never sent anywhere. The app has no account and no analytics.',
    relapseModeNote: 'You will find the setting for how the streak is counted on the Today screen.',
    backupHeading: 'Data backup',
    backupIntro:
      'All data is on this device only and the browser does not encrypt it. The export is the only backup. The file contains personal data, so keep it in a safe place.',
    exportAction: 'Export data',
    exportDone: 'The export has been downloaded.',
    exportFailed: 'The export could not be created.',
    importHeading: 'Restore from a backup',
    importIntro: 'Import replaces all current data on this device with the content of the file. The whole file is checked first; if there is an error, nothing changes.',
    importFileLabel: 'Backup file (.json)',
    importConfirm: 'Really replace all current data with the content of this file?',
    importAction: 'Import and replace',
    importDone: 'The import is complete.',
    importTooLarge: 'The file is too large. Your current data is unchanged.',
    importErrors: Object.freeze({
      invalid_json: 'The file is not valid JSON.',
      unsupported_version: 'The file comes from another version of the format, which this app cannot read.',
      schema_invalid: 'The file does not have the expected structure.',
      checksum_mismatch: 'The checksum does not match; the file was changed or damaged.',
      integrity: 'The data in the file is inconsistent (duplicates or broken references).',
      other: 'The import failed.',
    }),
    importUnchanged: 'Your current data is unchanged.',
    cancel: 'Cancel',
    deleteHeading: 'Delete data',
    deleteIntro: 'Removes the profile, records, milestones and the virtual bar from this device. It cannot be undone; consider an export first.',
    deleteStart: 'Delete all data…',
    deleteAck: 'I understand that the data cannot be restored unless I have a backup.',
    deleteAction: 'Delete everything',
    deleteDone: 'All data on this device has been deleted.',
    deleteFailed: 'The data could not be deleted.',
    storageHeading: 'Storage',
    storageStatus: Object.freeze({
      persisted: 'The browser has marked the data as persistent.',
      notPersisted: 'The data is not marked as persistent; the browser may remove it when space runs low.',
      unsupported: 'This browser cannot ask for persistent storage.',
    }),
    storageAction: 'Ask for persistent storage',
    storageDenied: 'The browser did not allow persistent storage. Rely on the export.',
  }),

  bar: Object.freeze({
    intro:
      'Each tap is one portion you virtually did not have. It is a motivational calculation, not a record of real consumption and not a verified saving.',
    noDrinks: 'There are no drinks yet.',
    usePresets: 'Use the default drinks',
    presetsNote: 'The names, volumes, percentages and prices are only defaults of the Czech region (Czech beer categories, prices in CZK); edit them to suit you.',
    pickLegend: 'Drink',
    drinkMeta: (volume, abv, price) => `${volume} · ${abv} % · ${price}`,
    add: 'Add a portion (virtual)',
    added: (name) => `Added: ${name} (virtual).`,
    undo: 'Undo the last entry',
    undone: 'The last entry has been undone.',
    statsHeading: 'Portions by period (virtual)',
    windows: Object.freeze({
      today: 'Today', yesterday: 'Yesterday', last7: '7 days', last30: '30 days', lastWeek: 'Last week',
      lastMonth: 'Last month', lastYear: 'Last year', last3Months: '3 months', last365: '365 days', total: 'Total',
    }),
    grams: (value) => `${value} g of alcohol`,
    heroCaption: 'Indicative virtual savings (last 30 days)',
    heroPortions: (n) => `${n} ${pluralForm(TAG, n, VIRTUAL_PORTION_FORMS)}`,
    moneyHeading: 'Indicative savings',
    moneyWindow: (days) => pluralDays(days),
    moneyNote: 'The amount is indicative and based on the prices you entered; it is not a verified saving.',
    chartHeading: 'Last 7 days',
    chartLabel: (parts) => `Virtual portions in the last 7 days: ${parts.join(', ')}.`,
    settingsSummary: 'Drinks',
    currencyNote: (code) => `Currency: ${code}.`,
    currencyLink: 'Change in Profile',
    typeLabels: Object.freeze({
      beer: 'Beer', wine: 'Wine', spirit: 'Spirit', cider: 'Cider', cocktail: 'Cocktail', other: 'Other',
    }),
    drinkHeadingNew: 'New drink',
    drinkHeadingEdit: 'Edit the drink',
    fieldName: 'Name',
    fieldType: 'Type',
    fieldAbv: 'Alcohol (% vol.)',
    fieldVolume: (unit) => `Portion size (${unit})`,
    fieldPrice: 'Price of a portion',
    addDrink: 'Add a drink',
    saveDrink: 'Save the drink',
    edit: 'Edit',
    remove: 'Delete',
    removed: 'The drink has been deleted.',
    removeBlocked: 'The drink has entries in the history, so it cannot be deleted. You can edit it.',
    drinkSaved: 'Drink saved.',
    failed: 'The action could not be completed. Check the values you entered.',
    bacHeading: 'Estimated blood alcohol concentration',
    bacPending:
      'An estimate of blood alcohol concentration is not shown yet. It is waiting for a clinical review; until then the app neither calculates nor shows such a figure. It will never be usable to judge whether it is safe to drive.',
  }),

  achievements: Object.freeze({
    unlockedHeading: 'Unlocked milestones',
    none: 'No milestone yet. The first comes after the first day recorded as alcohol-free.',
    unlockedAt: (date) => `unlocked ${date}`,
    nextHeading: 'Next milestone',
    dotLabel(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return String(n);
      return n % 12 === 0 ? `${n / 12} y` : `${n} mo`;
    },
    showAll: (n) => `Show all (${n})`,
    showLess: 'Show fewer',
    linksLabel: 'Related views',
    linkBody: 'What studies describe',
    linkSavings: 'Virtual savings',
    nextDays: (n, remaining) => `Confirmed day ${n} (${pluralDays(remaining)} to go)`,
    nextMonthsDated: (name, date, confirmed, needed) =>
      `${name} (from ${date}; ${confirmed} of the required ${needed} days confirmed so far)`,
    missed: (name, confirmed, needed) =>
      `${name}: the period has ended with ${confirmed} of the required ${needed} days confirmed, so the milestone was not unlocked this time.`,
    nextMonthsUndated: (name) => `${name} (counted from the first confirmed day)`,
    rulesSummary: 'How milestones unlock',
    rules: Object.freeze([
      'Days 1–14: a milestone for every confirmed day; then the 16th, 18th, 20th, 23rd, 26th and 29th confirmed day.',
      'Days are counted only from confirmed “No alcohol” check-ins. A non-abstinent day is not counted, and nothing is taken away.',
      'Calendar milestones (1, 3, 6, 9 and 12 months, and every further year the same way) unlock only for a continuous period without a non-abstinent day in which at least 90 % of the days are confirmed. The period is counted from the first confirmed day, or after a non-abstinent day from the day that follows it.',
      'Milestones you have earned always stay. They reward the days you recorded; they are not a statement about your health.',
    ]),
    name(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return `Confirmed day ${n}`;
      return n % 12 === 0 ? `${pluralYears(n / 12)} since the start` : `${pluralMonths(n)} since the start`;
    },
    description(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return `You have ${pluralDays(n)} confirmed and recorded as alcohol-free.`;
      return `${n % 12 === 0 ? pluralYears(n / 12) : pluralMonths(n)} have passed on the calendar since the first day recorded as alcohol-free.`;
    },
    newlyUnlocked: (names) => `New milestone: ${names.join(', ')}.`,
  }),

  testBadge: 'Test version',

  disclaimer: Object.freeze({
    heading: 'Important notice',
    badge: 'Test version',
    testNote:
      'This wording is a working draft for testing. It has had no medical or legal review and will be replaced before a public release.',
    points: Object.freeze([
      'Ember Pledge is a tool for your own records and motivation. It is not a medical device, makes no diagnosis and does not replace a doctor or professional care.',
      'After long-term heavy drinking, stopping alcohol suddenly can be dangerous to health. Talk to a doctor or another health professional before you stop.',
      'In case of severe tremor, confusion, hallucinations, seizures, a racing heart or other serious symptoms, call emergency services: 155 or 112 (the emergency numbers of the Czech Republic).',
      'The virtual bar and the amounts are indicative motivation. They are not a record of real consumption or a verified saving.',
      'Milestones are a personal record of the days you confirmed yourself. They are not a measure of health recovery.',
      'The app never judges whether you may drive or do any other activity where safety is at stake.',
      'The data stays on this device only, is not encrypted and the browser may delete it. The export is the only backup; the export file may contain sensitive data.',
    ]),
    accept: 'I acknowledge this',
    acceptedAt: (when) => `Notice acknowledged: ${when}.`,
    notAccepted: 'The notice has not been acknowledged yet. You can use the app without acknowledging it.',
    saved: 'The acknowledgement is saved.',
    failed: 'The acknowledgement could not be saved.',
    settingsHeading: 'Notice',
  }),

  profile: Object.freeze({
    heading: 'Profile',
    head: Object.freeze({ noName: 'No name yet', world: 'World', mode: 'Medieval' }),
    sectionNames: Object.freeze({ personal: 'Personal details', goals: 'Abstinence goals', history: 'Drinking history', health: 'Health details' }),
    intro:
      'All details are optional and stay on this device only. The check-in, the bar and the milestones work without a profile. An empty field means “not given”.',
    avatar: 'Avatar name',
    age: 'Age (years)',
    sex: 'Sex (your own label)',
    sexOptions: Object.freeze({
      '': 'Not given',
      female: 'Female',
      male: 'Male',
      intersex: 'Intersex',
      other: 'Other',
      prefer_not_to_say: 'Prefer not to say',
    }),
    weight: (unit) => `Weight (${unit})`,
    height: (unit) => `Height (${unit})`,
    unitsIntro: 'Applies to weight, height and drink volumes in the profile and in Virtual savings. The conversion shows at once. Values are always stored in kg, cm and ml (the export is the same with either choice); the amount of alcohol is calculated in grams.',
    unitsLegend: 'System of units',
    unitOptions: Object.freeze({
      metric: 'Metric (kg, cm, ml)',
      imperial: 'Imperial (lb, in, US fl oz)',
    }),
    unitsSaved: 'Units saved, the values have been converted.',
    unitNames: Object.freeze({ metric: 'Metric', imperial: 'Imperial' }),
    currencyLabel: 'Currency',
    currencySaved: 'Currency saved.',
    currencyNote: 'The currency only changes how amounts are labelled in Virtual savings and in drink prices. Amounts are not converted.',
    unitsRounding: 'In imperial units values are shown rounded to 0.1; the stored value does not change until you edit the field.',
    goalsHint: 'For example 5 days a week or 20 days a month. It is your own goal; the app does not judge it.',
    goalValue: 'Number of days',
    goalPeriod: 'Per period',
    periodOptions: Object.freeze({ week: 'week', month: 'month' }),
    addGoal: 'Add a goal',
    historyHint: 'Optional. It serves as your own estimate of your usual drinking; it is not a health assessment.',
    drinkType: 'Type of drink',
    drinkTypes: Object.freeze({
      beer: 'Beer', wine: 'Wine', spirit: 'Spirit', cider: 'Cider', cocktail: 'Cocktail', other: 'Other',
    }),
    abv: 'Alcohol (% vol.)',
    volume: (unit) => `Portion size (${unit})`,
    price: 'Price of a portion',
    frequency: 'Portions per week',
    addHistory: 'Add a drink',
    removeRow: 'Remove',
    healthHint: 'The app does not evaluate them and draws no conclusion from them. Fill them in only if you want to.',
    liver: 'Liver disease',
    diabetes: 'Diabetes',
    smoking: 'Smoking',
    triOptions: Object.freeze({ '': 'Not given', yes: 'Yes', no: 'No' }),
    sleep: 'Note on sleep',
    medications: 'Medication (separated by commas)',
    otherHealth: 'Other note',
    save: 'Save the profile',
    saved: 'The profile is saved.',
    failed: 'The profile could not be saved. Check the values you entered; an incomplete drink row cannot be saved.',
    failedSection: (name) => `The profile could not be saved. Check the values in the section "${name}".`,
    clearStart: 'Remove personal details from the profile…',
    clearConfirm: 'Remove the avatar, details, goals and health notes from the profile? Check-ins, the bar and settings stay.',
    clearAction: 'Remove the details',
    cleared: 'Personal details have been removed from the profile.',
  }),

  footer:
    'Ember Pledge is a support tool. It is not medical advice or a diagnosis and does not replace professional care.',

  update: Object.freeze({
    message: 'A new version of the app is available.',
    action: 'Update',
  }),

  errors: Object.freeze({
    storage:
      'The local storage could not be opened. In this state the app cannot save data.',
  }),
});
