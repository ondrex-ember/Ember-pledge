// Pure helpers behind the "Dnes" view (MRD FR-03, FR-05, 4.2). No DOM, no storage, no clock.

import { checkMoment, instantOf, toLocalRfc3339 } from './anchor.js';
import { totalPortions } from './drinks.js';
import { RELAPSE_MODES, addDays, daysBetween, localDateFromTimestamp, statusByDay } from './streak.js';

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
 * A day can be confirmed as abstinent only after it is over (MRD 4.2a): `abstinent: true`
 * for today or later is rejected with `.code` 'not_closed'; a date after `today` is
 * rejected with `.code` 'future'. A lapse (`abstinent: false`) may be saved for today.
 * @param {{date:string, abstinent:boolean, mood:number|null, symptoms:{name:string, severity:number}[], notes:string}} input
 * @param {{existing: {id:string}|null, newId: () => string, today: string}} context
 */
export function buildCheckin(input, { existing, newId, today }) {
  if (typeof today !== 'string') throw new RangeError('today is required');
  if (typeof input.abstinent !== 'boolean') throw new RangeError('abstinent must be answered');
  const ahead = daysBetween(today, input.date); // RangeError for a malformed date
  if (ahead > 0) throw Object.assign(new RangeError('date is in the future'), { code: 'future' });
  if (input.abstinent && ahead >= 0) {
    throw Object.assign(new RangeError('a day can be confirmed only after it is over'), { code: 'not_closed' });
  }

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
export function buildRelapseEvent(
  { atMs, nowMs, anchorMs = null, note = '', confirmedBeforeAnchor = false, drinks = [] },
  { newId }
) {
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
  if (drinks.length > 0) event.drinks = drinks;
  return { event };
}

/**
 * Relapse event for a day that is already over, reported later ("Pil/a jsem" in the morning
 * card for yesterday). `time` is the local wall-clock time 'HH:MM' on `date`.
 * Same result and errors as buildRelapseEvent; `.code` 'invalid' for a malformed time.
 */
export function buildDayRelapseEvent({ date, time, ...rest }, context) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(time ?? ''));
  const [year, month, day] = String(date).split('-').map(Number);
  const hours = match ? Number(match[1]) : Number.NaN;
  const minutes = match ? Number(match[2]) : Number.NaN;
  if (!match || hours > 23 || minutes > 59 || !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw Object.assign(new RangeError('Day relapse rejected: invalid'), { code: 'invalid' });
  }
  const atMs = new Date(year, month - 1, day, hours, minutes, 0, 0).getTime();
  return buildRelapseEvent({ atMs, ...rest }, context);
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

// ---------------------------------------------------------------- the day in progress (build 30)

/**
 * How much of the local calendar day has passed at `nowMs`, in whole percent (0 to 99): the bar under the big number of Dnes.
 * A day is confirmed only after it is over (MRD 4.2a), so the bar only shows how far the open day is from that moment;
 * it never reaches 100 before midnight, and it carries no rule. Uses the device's local day (also on days that are 23 or 25 h long).
 */
export function dayProgress(nowMs) {
  const now = new Date(nowMs);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  return Math.min(99, Math.max(0, Math.floor(((nowMs - start) / (end - start)) * 100)));
}

// ---------------------------------------------------------------- morning review ("včerejšek")

/**
 * What the morning card for yesterday needs (MRD 4.2a), or null when there is nothing to ask:
 * no record, relapse or series start exists yet, or the first one is today.
 *  status: 'confirmed' | 'lapse' | 'unrecorded' for yesterday.
 *  portions: total drinks logged with relapse events on yesterday's local date (0 if none).
 *  olderUnrecorded: closed days before yesterday without a record, counted from the first
 *  day the user recorded anything (never before it, so a new user is not asked about the past).
 * @returns {null | {date:string, status:string, checkin:object|null, hasRelapse:boolean,
 *                   portions:number, olderUnrecorded:number}}
 */
export function morningReview({ checkins, relapses, profile, today }) {
  const date = addDays(today, -1);
  const status = statusByDay({ checkins, relapses, today });

  const days = checkins.map((checkin) => checkin.date);
  for (const relapse of relapses) days.push(localDateFromTimestamp(relapse.occurred_at));
  if (instantOf(profile?.abstinence_started_at) !== null) days.push(localDateFromTimestamp(profile.abstinence_started_at));
  const first = days.filter((day) => day <= today).sort()[0] ?? null;
  if (first === null || first > date) return null;

  const ofYesterday = relapses.filter((relapse) => localDateFromTimestamp(relapse.occurred_at) === date);
  let olderUnrecorded = 0;
  const from = first > addDays(date, -366) ? first : addDays(date, -366);
  for (let day = from; day < date; day = addDays(day, 1)) if (!status.has(day)) olderUnrecorded += 1;

  return {
    date,
    status: status.get(date) ?? 'unrecorded',
    checkin: checkins.find((checkin) => checkin.date === date) ?? null,
    hasRelapse: ofYesterday.length > 0,
    portions: ofYesterday.reduce((sum, relapse) => sum + totalPortions(relapse.drinks), 0),
    olderUnrecorded,
  };
}
