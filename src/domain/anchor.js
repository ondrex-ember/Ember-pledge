// Time anchor of the current abstinence run ("hodina od poslední sklenice"). Pure functions:
// no DOM, no storage, no clock (the caller passes `nowMs`).
//
// The anchor is the LATER of
//   - profile.abstinence_started_at (the user's own "last drink" time), and
//   - the latest relapse event's occurred_at.
// So a slip reported the next morning with the time it really happened simply moves the
// anchor to that time; nothing is deleted. The day-based streak and the achievements do NOT
// use the anchor and are unchanged (src/domain/streak.js).

export const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** A slip may be entered up to this far ahead of the device clock (clock skew). */
export const FUTURE_TOLERANCE_MS = 60_000;
/** Earlier than this is treated as a typo, not a drink time. */
export const MIN_INSTANT_MS = Date.UTC(2000, 0, 1);

const RFC3339_RE = /^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})$/;

/** Milliseconds since the epoch of an RFC 3339 date-time, or null when it is not one. */
export function instantOf(text) {
  if (typeof text !== 'string' || !RFC3339_RE.test(text)) return null;
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * RFC 3339 text of `ms` with the device's UTC offset, e.g. 2026-12-09T02:15:00+01:00.
 * The date as written is then the user's wall-clock date, which is what the day-based
 * streak reads from a relapse event (localDateFromTimestamp). With `millis` the seconds carry
 * a .mmm fraction (still RFC 3339), for records that must keep their order within a second.
 */
export function toLocalRfc3339(ms, { millis = false } = {}) {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) throw new RangeError('Not a valid instant');
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  return (
    `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${millis ? `.${pad(date.getMilliseconds(), 3)}` : ''}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

// ---------------------------------------------------------------- anchor

/**
 * The current anchor, or null when the user never gave a start time and has no relapse
 * event (the app then stays on its day-based Tělo view).
 * @returns {{ms:number, iso:string, source:'profile'|'relapse'}|null}
 */
export function anchorOf({ profile, relapses }) {
  let best = null;
  const consider = (iso, source) => {
    const ms = instantOf(iso);
    if (ms === null) return;
    if (best === null || ms > best.ms) best = { ms, iso, source };
  };
  consider(profile?.abstinence_started_at, 'profile');
  for (const event of relapses ?? []) consider(event?.occurred_at, 'relapse');
  return best;
}

/** Elapsed time since `anchorMs` at `nowMs`; never negative (a clock set back reads as 0). */
export function elapsedSince(anchorMs, nowMs) {
  const ms = Math.max(0, nowMs - anchorMs);
  const hours = ms / MS_PER_HOUR;
  return { ms, hours, wholeHours: Math.floor(hours), days: Math.floor(ms / MS_PER_DAY) };
}

// ---------------------------------------------------------------- validating a time

/**
 * Check a drink/slip time entered by the user.
 * ok=false: 'invalid' (not a usable instant) or 'future' (after now, 60 s tolerance).
 * ok=true may carry warning 'before_anchor': it is earlier than the current anchor, so it
 * would not move anything; the UI asks the user to confirm.
 * @returns {{ok:boolean, reason?:'invalid'|'future', warning?:'before_anchor'}}
 */
export function checkMoment({ atMs, nowMs, anchorMs = null }) {
  if (!Number.isFinite(atMs) || atMs < MIN_INSTANT_MS) return { ok: false, reason: 'invalid' };
  if (atMs > nowMs + FUTURE_TOLERANCE_MS) return { ok: false, reason: 'future' };
  if (anchorMs !== null && atMs < anchorMs) return { ok: true, warning: 'before_anchor' };
  return { ok: true };
}

/** `hours` before now. */
export function hoursAgo(nowMs, hours) {
  return nowMs - hours * MS_PER_HOUR;
}

/** The most recent local wall-clock time `hour:00` that is not after `nowMs` ("dnes v noci"). */
export function lastClockTime(nowMs, hour) {
  const now = new Date(nowMs);
  const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
  if (candidate.getTime() > nowMs) candidate.setDate(candidate.getDate() - 1);
  return candidate.getTime();
}

// ---------------------------------------------------------------- runs

/**
 * Runs of abstinence derived from the start time and the relapse events, oldest first.
 * A run starts at the profile start time (if any) and at every relapse that is not before it;
 * it ends where the next one starts. Used by Historie so earlier runs stay visible.
 * @returns {{startMs:number, endMs:number|null, source:'profile'|'relapse'}[]}
 */
export function runsOf({ profile, relapses, nowMs }) {
  const starts = [];
  const profileMs = instantOf(profile?.abstinence_started_at);
  if (profileMs !== null && profileMs <= nowMs) starts.push({ startMs: profileMs, source: 'profile' });
  for (const event of relapses ?? []) {
    const ms = instantOf(event?.occurred_at);
    if (ms === null || ms > nowMs) continue;
    if (profileMs !== null && ms < profileMs) continue;
    starts.push({ startMs: ms, source: 'relapse' });
  }
  starts.sort((a, b) => a.startMs - b.startMs);
  const unique = starts.filter((s, i) => i === 0 || s.startMs !== starts[i - 1].startMs);
  return unique.map((run, i) => ({
    startMs: run.startMs,
    endMs: i + 1 < unique.length ? unique[i + 1].startMs : null,
    source: run.source,
  }));
}
