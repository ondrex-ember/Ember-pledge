// Streak and confirmed-day logic (MRD FR-03..FR-06, 4.2, 12.8). Pure functions: no DOM,
// no storage, no clock. The caller passes `today` as a local calendar date (YYYY-MM-DD).
//
// Rules (owner decisions, MRD 12.8):
//  - A day is NOT abstinent when it has a check-in with abstinent=false OR a relapse event
//    on that local day (either is enough; a lapse wins over an abstinent check-in).
//  - A day is CONFIRMED only by a check-in with abstinent=true, and only once the day is
//    CLOSED (its local date is before `today`, MRD 4.2a). Today is "open": an abstinent
//    check-in dated today is ignored, so a series cannot start before the day is over. A
//    lapse (check-in abstinent=false or a relapse event) counts at once, also today.
//  - A closed day with no record is "unrecorded": never confirmed, never a lapse, and it
//    does not break the streak.
//  - reset_streak: the streak starts the day after the last lapse (or at the first confirmed
//    day if there never was a lapse) and ends at the last confirmed day.
//  - log_lapse: the streak is not reset; it spans from the first confirmed day to the last
//    recorded day (confirmed or lapse) and reports how many lapse days it contains.
//  - confirmedDays is an all-time count; lapses never reduce it and never remove anything.
//  - Records dated after `today` are ignored (clock or time-zone changes).
//  - No points or penalties here; achievements may only be based on confirmedDays.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIMESTAMP_RE =
  /^(\d{4}-\d{2}-\d{2})[Tt]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:([Zz])|[+-]\d{2}:\d{2})$/;
const MS_PER_DAY = 86_400_000;

export const RELAPSE_MODES = Object.freeze(['reset_streak', 'log_lapse']);

// ---------------------------------------------------------------- dates

/** A day is closed once its local date is before today; only closed days can be confirmed. */
export function isClosedDay(date, today) {
  return toDayNumber(date) < toDayNumber(today);
}

function toDayNumber(date) {
  const match = DATE_RE.exec(date);
  if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new RangeError(`Not a real calendar date: ${date}`);
  }
  return ms / MS_PER_DAY;
}

function fromDayNumber(dayNumber) {
  return new Date(dayNumber * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(date, count) {
  return fromDayNumber(toDayNumber(date) + count);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from, to) {
  return toDayNumber(to) - toDayNumber(from);
}

/**
 * Local calendar date of an RFC 3339 timestamp.
 * With a numeric offset the date as written is the wall-clock date where the user was, so it
 * is taken as is (stable when the device later changes time zone). A UTC "Z" timestamp has no
 * location, so it is converted with the device's current time zone.
 */
export function localDateFromTimestamp(timestamp) {
  const match = TIMESTAMP_RE.exec(timestamp);
  if (!match) throw new RangeError('Not an RFC 3339 timestamp');
  if (!match[2]) return match[1];
  const instant = new Date(timestamp);
  const pad = (n) => String(n).padStart(2, '0');
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

/** Local calendar date (device time zone) of a Date, as YYYY-MM-DD. The only clock-dependent
 *  helper here: the caller supplies the Date, so everything else stays deterministic. */
export function localDate(now) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new RangeError('Not a valid Date');
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// ---------------------------------------------------------------- summary

/**
 * Status of every day that has a record, up to and including `today`:
 * Map<YYYY-MM-DD, 'confirmed' | 'lapse' | 'open'>. Closed days without a record are absent
 * (unrecorded). `today` is always present: 'lapse' when a lapse is recorded, else 'open'.
 * A relapse event beats an abstinent check-in of the same local day; later dates are ignored,
 * and so is an abstinent check-in dated today (the day is not over yet).
 */
export function statusByDay({ checkins, relapses, today }) {
  const todayNumber = toDayNumber(today);
  const status = new Map();
  for (const checkin of checkins) {
    const day = toDayNumber(checkin.date);
    if (day > todayNumber) continue;
    if (checkin.abstinent && day === todayNumber) continue; // today cannot be confirmed yet
    status.set(checkin.date, checkin.abstinent ? 'confirmed' : 'lapse');
  }
  for (const relapse of relapses) {
    const date = localDateFromTimestamp(relapse.occurred_at);
    if (toDayNumber(date) > todayNumber) continue;
    status.set(date, 'lapse');
  }
  if (!status.has(today)) status.set(today, 'open');
  return status;
}

/**
 * @param {{
 *   checkins: {date:string, abstinent:boolean}[],
 *   relapses: {occurred_at:string}[],
 *   relapseMode: 'reset_streak'|'log_lapse',
 *   today: string
 * }} input
 */
export function summarize({ checkins, relapses, relapseMode, today }) {
  if (!RELAPSE_MODES.includes(relapseMode)) throw new RangeError(`Unknown relapse mode: ${relapseMode}`);
  const status = statusByDay({ checkins, relapses, today });

  const confirmed = [];
  const lapses = [];
  for (const [date, kind] of status) {
    if (kind === 'confirmed') confirmed.push(date);
    else if (kind === 'lapse') lapses.push(date);
  }
  confirmed.sort();
  lapses.sort();

  const firstConfirmed = confirmed[0] ?? null;
  const lastConfirmed = confirmed.at(-1) ?? null;
  const lastLapse = lapses.at(-1) ?? null;

  return {
    todayStatus: status.get(today), // 'open' | 'lapse'
    confirmedDays: confirmed.length,
    lapseDays: lapses.length,
    streak: computeStreak({ relapseMode, status, firstConfirmed, lastConfirmed, lastLapse }),
    latestLapse: describeLatestLapse(status, lapses),
  };
}

function computeStreak({ relapseMode, status, firstConfirmed, lastConfirmed, lastLapse }) {
  const empty = { days: 0, start: null, end: null, confirmed: 0, unrecorded: 0, lapses: 0 };

  let start;
  let end;
  if (relapseMode === 'reset_streak') {
    start = lastLapse ? addDays(lastLapse, 1) : firstConfirmed;
    end = lastConfirmed;
  } else {
    start = firstConfirmed;
    end = [lastConfirmed, lastLapse].filter(Boolean).sort().at(-1) ?? null;
  }
  if (start === null || end === null || start > end) return empty;

  let confirmed = 0;
  let lapses = 0;
  const days = daysBetween(start, end) + 1;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const kind = status.get(day);
    if (kind === 'confirmed') confirmed += 1;
    else if (kind === 'lapse') lapses += 1;
  }
  return { days, start, end, confirmed, unrecorded: days - confirmed - lapses, lapses };
}

/**
 * The most recent run of consecutive lapse days, described neutrally:
 *  isolated  – a single lapse day followed by a confirmed day
 *  multi_day – two or more consecutive lapse days
 *  open      – a single lapse day not (yet) followed by a confirmed day
 */
function describeLatestLapse(status, lapses) {
  const last = lapses.at(-1);
  if (!last) return null;

  let start = last;
  while (status.get(addDays(start, -1)) === 'lapse') start = addDays(start, -1);
  const length = daysBetween(start, last) + 1;

  let outcome;
  if (length >= 2) outcome = 'multi_day';
  else outcome = status.get(addDays(last, 1)) === 'confirmed' ? 'isolated' : 'open';

  return { start, end: last, days: length, outcome };
}
