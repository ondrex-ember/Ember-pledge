// Pure helpers behind the "Dnes" view (MRD FR-03, FR-05, 4.2). No DOM, no storage, no clock.

import { checkMoment, toLocalRfc3339 } from './anchor.js';
import { RELAPSE_MODES } from './streak.js';

// Default until the owner decides otherwise (MRD 12.8): the streak restarts after a
// non-abstinent day, history and achievements are kept either way.
export const DEFAULT_RELAPSE_MODE = 'reset_streak';

// Used only when the profile has no settings yet. Everything optional is off so that
// choosing a relapse mode never switches on notifications the user did not ask for.
const DEFAULT_SETTINGS = Object.freeze({
  relapse_mode: DEFAULT_RELAPSE_MODE,
  unit_preference: 'metric',
  warnings: Object.freeze({
    enabled: false,
    streak_enabled: false,
    risk_day_enabled: false,
    threshold_days: Object.freeze([]),
  }),
});

export function relapseModeOf(profile) {
  const mode = profile?.settings?.relapse_mode;
  return RELAPSE_MODES.includes(mode) ? mode : DEFAULT_RELAPSE_MODE;
}

/** New profile object with `settings.relapse_mode` set; everything else is carried over. */
export function profileWithRelapseMode(profile, mode) {
  if (!RELAPSE_MODES.includes(mode)) throw new RangeError(`Unknown relapse mode: ${mode}`);
  const base = profile ?? {};
  const defaults = structuredClone(DEFAULT_SETTINGS);
  return { ...base, settings: { ...defaults, ...(base.settings ?? {}), relapse_mode: mode } };
}

/** New profile object with `settings.currency` (ISO 4217, e.g. CZK); the rest is carried over. */
export function profileWithCurrency(profile, currency) {
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
    throw new RangeError('currency must be a 3-letter ISO 4217 code');
  }
  const base = profile ?? {};
  const defaults = structuredClone(DEFAULT_SETTINGS);
  return { ...base, settings: { ...defaults, ...(base.settings ?? {}), currency } };
}

/**
 * Build a daily check-in record from form values. Throws RangeError on values the form
 * should never produce; schema validation still happens in the data layer.
 * @param {{date:string, abstinent:boolean, mood:number|null, symptoms:{name:string, severity:number}[], notes:string}} input
 * @param {{existing: {id:string}|null, newId: () => string}} context
 */
export function buildCheckin(input, { existing, newId }) {
  if (typeof input.abstinent !== 'boolean') throw new RangeError('abstinent must be answered');

  let mood = input.mood ?? null;
  if (mood !== null && !(Number.isInteger(mood) && mood >= 1 && mood <= 5)) {
    throw new RangeError('mood must be 1-5 or null');
  }

  const symptoms = [];
  for (const symptom of input.symptoms ?? []) {
    const name = String(symptom.name ?? '').trim();
    if (name === '') continue; // an empty row is simply not a symptom
    const severity = Number(symptom.severity);
    if (!Number.isInteger(severity) || severity < 1 || severity > 5) {
      throw new RangeError('symptom severity must be 1-5');
    }
    symptoms.push({ name, severity });
  }

  const checkin = {
    id: existing?.id ?? newId(),
    date: input.date,
    abstinent: input.abstinent,
    mood,
    symptoms,
  };
  const notes = String(input.notes ?? '').trim();
  if (notes !== '') checkin.notes = notes;
  return checkin;
}

// ---------------------------------------------------------------- slip ("Uklouzl jsem")


/**
 * Relapse event for a slip that happened at `atMs` (possibly hours ago, reported later).
 * Saving it moves the Tělo anchor to that time; the day-based streak reads the same event
 * through its local date. `confirmedBeforeAnchor` is true once the user accepted the warning
 * that the time is earlier than the current anchor.
 * @returns {{event:object}|{warning:'before_anchor'}}
 * @throws {RangeError} with `.code` 'future' | 'invalid'
 */
export function buildRelapseEvent({ atMs, nowMs, anchorMs = null, note = '', confirmedBeforeAnchor = false }, { newId }) {
  const check = checkMoment({ atMs, nowMs, anchorMs });
  if (!check.ok) {
    const error = new RangeError(`Slip time rejected: ${check.reason}`);
    error.code = check.reason;
    throw error;
  }
  if (check.warning === 'before_anchor' && !confirmedBeforeAnchor) return { warning: 'before_anchor' };
  const event = { id: newId(), occurred_at: toLocalRfc3339(atMs) };
  const text = String(note ?? '').trim();
  if (text !== '') event.notes = text;
  return { event };
}

/** New profile with the user's own "last drink" time; everything else is carried over. */
export function profileWithAbstinenceStart(profile, atMs, nowMs) {
  const check = checkMoment({ atMs, nowMs });
  if (!check.ok) {
    const error = new RangeError(`Start time rejected: ${check.reason}`);
    error.code = check.reason;
    throw error;
  }
  return { ...(profile ?? {}), abstinence_started_at: toLocalRfc3339(atMs) };
}
