// Pure helpers behind the profile form and the disclaimer consent (MRD FR-01, FR-02, FR-09,
// 4.1, 12.6). No DOM, no storage, no clock. Every personal field is optional; an empty form
// field means "not provided" and the key is removed, never stored as an empty value.

export const SEX_VALUES = Object.freeze(['female', 'male', 'intersex', 'other', 'prefer_not_to_say']);
export const DRINK_KINDS = Object.freeze(['beer', 'wine', 'spirit', 'cider', 'cocktail', 'other']);
export const PERIODS = Object.freeze(['week', 'month']);
export const UNITS = Object.freeze(['metric', 'imperial']);
export const TRISTATE = Object.freeze(['', 'yes', 'no']);

const MAX_WEIGHT_KG = 500; // typo guards only; the schema itself sets no upper bound
const MAX_HEIGHT_CM = 300;
const MAX_TEXT = 2000;

// Same safe defaults as today.js: nothing optional is switched on by creating a profile.
const DEFAULT_SETTINGS = Object.freeze({
  relapse_mode: 'reset_streak',
  unit_preference: 'metric',
  warnings: Object.freeze({ enabled: false, streak_enabled: false, risk_day_enabled: false, threshold_days: Object.freeze([]) }),
});

const blank = (value) => String(value ?? '').trim() === '';

function number(name, value) {
  const parsed = typeof value === 'number' ? value : Number(String(value).trim().replace(',', '.'));
  if (!Number.isFinite(parsed)) throw new RangeError(`${name} must be a number`);
  return parsed;
}

function optionalNumber(name, value, { min = -Infinity, minExclusive = false, max = Infinity, integer = false } = {}) {
  if (blank(value)) return null;
  const parsed = number(name, value);
  if (integer && !Number.isInteger(parsed)) throw new RangeError(`${name} must be a whole number`);
  if (minExclusive ? parsed <= min : parsed < min) throw new RangeError(`${name} is below the allowed range`);
  if (parsed > max) throw new RangeError(`${name} is above the allowed range`);
  return parsed;
}

function oneOf(name, value, allowed) {
  if (!allowed.includes(value)) throw new RangeError(`${name} is not an allowed value`);
  return value;
}

function triState(name, value) {
  const v = value ?? '';
  oneOf(name, v, TRISTATE);
  return v === '' ? null : v === 'yes';
}

function text(name, value, { max = MAX_TEXT } = {}) {
  const trimmed = String(value ?? '').trim();
  if (trimmed.length > max) throw new RangeError(`${name} is too long`);
  return trimmed;
}

/** "a, b\nc" -> ['a','b','c']; empty parts dropped, duplicates removed, order kept. */
export function splitList(value) {
  const seen = new Set();
  const result = [];
  for (const part of String(value ?? '').split(/[,\n;]/)) {
    const item = part.trim();
    if (item !== '' && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

function buildGoals(rows = []) {
  const goals = [];
  for (const row of rows) {
    if (blank(row.value)) continue;
    goals.push({
      value: optionalNumber('goal value', row.value, { min: 0, minExclusive: true, max: 1000 }),
      period: oneOf('goal period', row.period, PERIODS),
    });
  }
  return goals;
}

function buildHistory(rows = []) {
  const items = [];
  for (const row of rows) {
    const fields = [row.abv, row.volume_ml, row.price, row.frequency_per_week];
    if (fields.every(blank)) continue; // an untouched row is not an entry
    if (fields.some(blank)) throw new RangeError('drinking history row is incomplete');
    items.push({
      type: oneOf('drink type', row.type, DRINK_KINDS),
      abv: optionalNumber('abv', row.abv, { min: 0, max: 100 }),
      volume_ml: optionalNumber('volume', row.volume_ml, { min: 0, minExclusive: true, max: 10_000 }),
      price: optionalNumber('price', row.price, { min: 0 }),
      frequency_per_week: optionalNumber('frequency', row.frequency_per_week, { min: 0, max: 1000 }),
    });
  }
  return items;
}

/**
 * Build the next profile from form values. Personal fields come only from the form; `settings`,
 * `consent` and any key this form does not manage are carried over from `existing`.
 * Throws RangeError for values the form should never produce; the data layer still validates.
 */
export function buildProfile(input, existing = null) {
  const next = { ...(existing ?? {}) };
  for (const key of [
    'avatar_name', 'age', 'sex', 'weight_kg', 'height_cm', 'drinking_history',
    'abstinence_windows_per_period', 'health_factors',
  ]) {
    delete next[key];
  }

  const avatar = text('avatar_name', input.avatar_name, { max: 60 });
  if (avatar !== '') next.avatar_name = avatar;

  const age = optionalNumber('age', input.age, { min: 0, max: 130, integer: true });
  if (age !== null) next.age = age;

  if (!blank(input.sex)) next.sex = oneOf('sex', input.sex, SEX_VALUES);

  const weight = optionalNumber('weight_kg', input.weight_kg, { min: 0, minExclusive: true, max: MAX_WEIGHT_KG });
  if (weight !== null) next.weight_kg = weight;
  const height = optionalNumber('height_cm', input.height_cm, { min: 0, minExclusive: true, max: MAX_HEIGHT_CM });
  if (height !== null) next.height_cm = height;

  const history = buildHistory(input.drinking_history);
  if (history.length > 0) next.drinking_history = history;
  const goals = buildGoals(input.goals);
  if (goals.length > 0) next.abstinence_windows_per_period = goals;

  const health = {};
  for (const key of ['liver_disease', 'diabetes', 'smoking']) {
    const value = triState(key, input[key]);
    if (value !== null) health[key] = value; // unanswered stays absent, never "no"
  }
  const sleep = text('sleep', input.sleep);
  if (sleep !== '') health.sleep = sleep;
  const medications = splitList(input.medications);
  if (medications.length > 0) health.medications = medications;
  const other = text('other', input.other_health);
  if (other !== '') health.other = other;
  if (Object.keys(health).length > 0) next.health_factors = health;

  if (!blank(input.unit_preference)) {
    const unit = oneOf('unit_preference', input.unit_preference, UNITS);
    const base = structuredClone(DEFAULT_SETTINGS);
    next.settings = { ...base, ...(existing?.settings ?? {}), unit_preference: unit };
  }
  return next;
}

/** Profile without any personal data; settings and the disclaimer consent stay. */
export function withoutPersonalData(profile) {
  return buildProfile({}, profile);
}

/** Values for pre-filling the form from a stored profile (strings, '' = not provided). */
export function formValues(profile) {
  const p = profile ?? {};
  const h = p.health_factors ?? {};
  const tri = (v) => (v === true ? 'yes' : v === false ? 'no' : '');
  const str = (v) => (v === undefined || v === null ? '' : String(v));
  return {
    avatar_name: str(p.avatar_name),
    age: str(p.age),
    sex: str(p.sex),
    weight_kg: str(p.weight_kg),
    height_cm: str(p.height_cm),
    unit_preference: p.settings?.unit_preference ?? 'metric',
    goals: (p.abstinence_windows_per_period ?? []).map((g) => ({ value: str(g.value), period: g.period })),
    drinking_history: (p.drinking_history ?? []).map((d) => ({
      type: d.type, abv: str(d.abv), volume_ml: str(d.volume_ml), price: str(d.price), frequency_per_week: str(d.frequency_per_week),
    })),
    liver_disease: tri(h.liver_disease),
    diabetes: tri(h.diabetes),
    smoking: tri(h.smoking),
    sleep: str(h.sleep),
    medications: (h.medications ?? []).join(', '),
    other_health: str(h.other),
  };
}

// ---------------------------------------------------------------- disclaimer consent

export function hasAcceptedDisclaimer(profile) {
  const at = profile?.consent?.disclaimer_accepted_at;
  return typeof at === 'string' && at !== '';
}

export function disclaimerAcceptedAt(profile) {
  return hasAcceptedDisclaimer(profile) ? profile.consent.disclaimer_accepted_at : null;
}

/** New profile with the acceptance time (RFC 3339) recorded; everything else is carried over. */
export function profileWithDisclaimerAccepted(profile, timestamp) {
  if (typeof timestamp !== 'string' || Number.isNaN(Date.parse(timestamp))) {
    throw new RangeError('timestamp must be an RFC 3339 date-time');
  }
  return { ...(profile ?? {}), consent: { disclaimer_accepted_at: timestamp } };
}

// ---------------------------------------------------------------- warnings (FR-07)

/** New profile with the two informational switches set; thresholds and the rest are kept. */
export function profileWithRiskWarnings(profile, { enabled, risk_day_enabled }) {
  if (typeof enabled !== 'boolean' || typeof risk_day_enabled !== 'boolean') {
    throw new RangeError('warning switches must be booleans');
  }
  const base = profile ?? {};
  const defaults = structuredClone(DEFAULT_SETTINGS);
  const settings = { ...defaults, ...(base.settings ?? {}) };
  settings.warnings = { ...defaults.warnings, ...(base.settings?.warnings ?? {}), enabled, risk_day_enabled };
  return { ...base, settings };
}

/** Unit system switch (Settings). Creates `settings` with safe defaults when the profile has none. */
export function profileWithUnitPreference(profile, unit) {
  oneOf('unit_preference', unit, UNITS);
  const base = profile ?? {};
  const settings = { ...structuredClone(DEFAULT_SETTINGS), ...(base.settings ?? {}), unit_preference: unit };
  return { ...base, settings };
}

const MAX_THRESHOLD_DAY = 36_500;

/** "7, 30 100" -> [7, 30, 100] (unique, ascending). Throws RangeError for anything but whole days >= 1. */
export function parseThresholds(value) {
  const days = new Set();
  for (const token of String(value ?? '').split(/[\s,;]+/)) {
    if (token === '') continue;
    if (!/^\d+$/.test(token)) throw new RangeError('thresholds must be whole numbers');
    const n = Number(token);
    if (n < 1 || n > MAX_THRESHOLD_DAY) throw new RangeError('threshold out of range');
    days.add(n);
  }
  return [...days].sort((a, b) => a - b);
}

/** New profile with the streak notice switch and the user's own threshold days (FR-07). */
export function profileWithStreakWarnings(profile, { streak_enabled, threshold_days }) {
  if (typeof streak_enabled !== 'boolean') throw new RangeError('streak_enabled must be a boolean');
  const days = [...new Set(threshold_days)].sort((a, b) => a - b);
  if (!days.every((n) => Number.isInteger(n) && n >= 1 && n <= MAX_THRESHOLD_DAY)) throw new RangeError('bad threshold');
  const base = profile ?? {};
  const defaults = structuredClone(DEFAULT_SETTINGS);
  const settings = { ...defaults, ...(base.settings ?? {}) };
  settings.warnings = { ...defaults.warnings, ...(base.settings?.warnings ?? {}), streak_enabled, threshold_days: days };
  return { ...base, settings };
}

/** The threshold the current streak has just reached, or null. Purely informational. */
export function reachedThreshold(profile, streakDays) {
  const w = profile?.settings?.warnings;
  if (!w?.enabled || !w?.streak_enabled) return null;
  return Array.isArray(w.threshold_days) && w.threshold_days.includes(streakDays) ? streakDays : null;
}
