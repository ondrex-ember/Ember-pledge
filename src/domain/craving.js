// Cravings (DESIGN_craving.md, phase C0/C1): one episode = one craving the person wrote down.
// Pure: no DOM, no storage, no clock (callers pass `nowMs`).
//
// Principles (MRD 1.4, 4.2, 4.3):
//  - the app MEASURES how long a craving lasts for this person and promises nothing about it;
//  - the duration is never stored, it is derived from `started_at` and `ended_at`;
//  - a craving never touches check-ins, the streak or the milestones; a drink goes through the
//    normal relapse event (`relapse_event_id` only points to it);
//  - statistics describe the person's own records only, with a minimum count before a number
//    is shown, and never judge a trend as better or worse.
//
// Shape of a record (records.schema.json, craving_episodes, export 1.5.0):
//   live  : { id, started_at, source: 'live' }                                  while it lasts
//           + { ended_at, outcome: 'passed' | 'drank' [, relapse_event_id] }   when closed
//           + { outcome: 'unknown' }                                            12 h without an answer
//   retro : { id, started_at, source: 'retro', outcome: 'passed', duration_bucket }
// and optionally peak_intensity (1-5), triggers[], coping[], note.

import { MS_PER_HOUR, checkMoment, instantOf, toLocalRfc3339 } from './anchor.js';

export const TRIGGERS = Object.freeze(['stress', 'boredom', 'loneliness', 'social', 'place', 'tiredness', 'hunger', 'conflict', 'seeing_alcohol', 'other']);
export const COPING = Object.freeze(['water', 'food', 'breath', 'rest', 'connection', 'distract', 'move', 'other']);
/** Care needs that map 1:1 onto a coping entry (the rest of COPING are "extras" of the craving screen). */
export const NEED_COPING = Object.freeze(['water', 'food', 'breath', 'rest', 'connection']);

/** Rough duration of a remembered craving, in minutes: upper bound of each bucket (null = open). */
export const BUCKETS = Object.freeze([
  Object.freeze({ id: 'le5', maxMin: 5 }),
  Object.freeze({ id: '5to15', maxMin: 15 }),
  Object.freeze({ id: '15to30', maxMin: 30 }),
  Object.freeze({ id: '30to60', maxMin: 60 }),
  Object.freeze({ id: 'gt60', maxMin: null }),
]);
export const BUCKET_IDS = Object.freeze(BUCKETS.map((bucket) => bucket.id));

/** After this long a running craving gets the soft "tell someone" card (test threshold, MRD 12.3). */
export const SOFT_CARD_AFTER_MS = 60 * 60_000;
/** A running craving with no answer for this long is stored as "unknown", never as passed. */
export const STALE_AFTER_MS = 12 * MS_PER_HOUR;
export const NOTE_MAX = 500;

/** Minimum number of records before a statistic is shown at all. */
export const MIN_N = Object.freeze({ duration: 5, timeOfDay: 10, coping: 3 });

/** Time of day bands, by local start hour. */
export const DAY_BANDS = Object.freeze([
  Object.freeze({ id: 'night', from: 0, to: 6 }),
  Object.freeze({ id: 'morning', from: 6, to: 12 }),
  Object.freeze({ id: 'afternoon', from: 12, to: 18 }),
  Object.freeze({ id: 'evening', from: 18, to: 24 }),
]);

const MS_PER_DAY = 24 * MS_PER_HOUR;

function fail(code) {
  return Object.assign(new RangeError(`Craving rejected: ${code}`), { code });
}

function cleanList(values, allowed, code) {
  if (values === undefined || values === null) return [];
  if (!Array.isArray(values)) throw fail(code);
  for (const value of values) if (!allowed.includes(value)) throw fail(code);
  return allowed.filter((value) => values.includes(value)); // fixed order, no duplicates
}

function cleanIntensity(value) {
  if (value === undefined || value === null) return null;
  if (!(Number.isInteger(value) && value >= 1 && value <= 5)) throw fail('intensity');
  return value;
}

function cleanNote(value) {
  const text = String(value ?? '').trim();
  if ([...text].length > NOTE_MAX) throw fail('note');
  return text;
}

function compact(record) {
  const out = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    if (value === '') continue;
    out[key] = value;
  }
  return out;
}

// ---------------------------------------------------------------- reading

export function isRunning(episode) {
  return episode?.source === 'live' && episode.outcome === undefined;
}

/** The newest running craving, or null. At most one is meant to run, a repaired import may hold more. */
export function runningEpisode(episodes) {
  let best = null;
  for (const episode of episodes) {
    if (!isRunning(episode)) continue;
    const at = instantOf(episode.started_at);
    if (at === null) continue;
    if (best === null || at > best.at) best = { at, episode };
  }
  return best ? best.episode : null;
}

export function startedAtMs(episode) {
  return instantOf(episode?.started_at);
}

/** Milliseconds a running craving has lasted so far (never negative). */
export function elapsedMs(episode, nowMs) {
  const at = startedAtMs(episode);
  return at === null ? 0 : Math.max(0, nowMs - at);
}

/** Length of a live craving that passed; null for everything else (retro, drank, unknown, running). */
export function durationMs(episode) {
  if (episode?.source !== 'live' || episode.outcome !== 'passed') return null;
  const start = instantOf(episode.started_at);
  const end = instantOf(episode.ended_at);
  if (start === null || end === null || end < start) return null;
  return end - start;
}

/** "N minutes" as whole minutes, at least 1 for any craving that lasted. */
export function minutesOf(ms) {
  return Math.max(1, Math.round(ms / 60_000));
}

/** Rough duration of a closed craving in minutes for display: exact for live, the bucket for retro. */
export function bucketOfMs(ms) {
  const minutes = ms / 60_000;
  return BUCKETS.find((bucket) => bucket.maxMin === null || minutes <= bucket.maxMin).id;
}

/** Ids of the care needs ticked between `fromMs` and `toMs` (inclusive), in the fixed order. */
export function copingFromActions(careActions, fromMs, toMs) {
  const seen = new Set();
  for (const action of careActions) {
    const at = instantOf(action?.occurred_at);
    if (at !== null && at >= fromMs && at <= toMs && NEED_COPING.includes(action.need)) seen.add(action.need);
  }
  return NEED_COPING.filter((need) => seen.has(need));
}

// ---------------------------------------------------------------- building

/**
 * A new running craving. One tap, nothing else is asked.
 * @throws {RangeError} with `.code` 'invalid' | 'future'
 */
export function startEpisode({ nowMs }, { newId }) {
  const check = checkMoment({ atMs: nowMs, nowMs });
  if (!check.ok) throw fail(check.reason);
  return { id: newId(), started_at: toLocalRfc3339(nowMs, { millis: true }), source: 'live' };
}

function requireRunning(episode) {
  if (!isRunning(episode)) throw fail('not_running');
}

/** The running craving with a (higher) intensity; the highest entered value counts. */
export function withIntensity(episode, intensity) {
  requireRunning(episode);
  const value = cleanIntensity(intensity);
  if (value === null) return episode;
  return { ...episode, peak_intensity: Math.max(episode.peak_intensity ?? 0, value) };
}

/** The running craving with the extras of the craving screen (distract, move, ...) switched on or off. */
export function withCoping(episode, coping) {
  requireRunning(episode);
  return compact({ ...episode, coping: cleanList(coping, COPING, 'coping') });
}

/**
 * The craving as closed by the person.
 *  outcome 'passed': it went away at `atMs`;  'drank': they drank (needs `relapseEventId`).
 * @throws {RangeError} with `.code` 'not_running' | 'invalid' | 'future' | 'before_start' | 'outcome'
 *         | 'relapse' | 'intensity' | 'triggers' | 'coping' | 'note'
 */
export function closeEpisode(episode, { atMs, nowMs, outcome = 'passed', intensity, triggers, coping, note, relapseEventId } = {}) {
  requireRunning(episode);
  if (outcome !== 'passed' && outcome !== 'drank') throw fail('outcome');
  const check = checkMoment({ atMs, nowMs });
  if (!check.ok) throw fail(check.reason);
  const start = startedAtMs(episode);
  if (start === null || atMs < start) throw fail('before_start');
  if (outcome === 'drank' && !(typeof relapseEventId === 'string' && relapseEventId !== '')) throw fail('relapse');

  const peak = cleanIntensity(intensity);
  return compact({
    ...episode,
    ended_at: toLocalRfc3339(atMs, { millis: true }),
    outcome,
    peak_intensity: peak === null ? episode.peak_intensity : Math.max(episode.peak_intensity ?? 0, peak),
    triggers: triggers === undefined ? episode.triggers : cleanList(triggers, TRIGGERS, 'triggers'),
    coping: coping === undefined ? episode.coping : cleanList(coping, COPING, 'coping'),
    note: note === undefined ? episode.note : cleanNote(note),
    relapse_event_id: outcome === 'drank' ? relapseEventId : undefined,
  });
}

/** Running cravings that have waited for an answer longer than STALE_AFTER_MS. */
export function staleEpisodes(episodes, nowMs) {
  return episodes.filter((episode) => isRunning(episode) && elapsedMs(episode, nowMs) >= STALE_AFTER_MS);
}

/** The stale craving as "unknown": counted as a craving, never as passed, never in duration statistics. */
export function expireEpisode(episode) {
  requireRunning(episode);
  return { ...episode, outcome: 'unknown' };
}

/**
 * A craving remembered afterwards ("Měl/a jsem chuť dřív"): a start (estimate) and a rough duration.
 * Counted in the numbers, never in the duration statistics.
 * @throws {RangeError} with `.code` 'invalid' | 'future' | 'bucket' | 'intensity' | 'triggers' | 'coping' | 'note'
 */
export function buildRetroEpisode({ startedAtMs: atMs, bucket, nowMs, intensity, triggers, coping, note }, { newId }) {
  const check = checkMoment({ atMs, nowMs });
  if (!check.ok) throw fail(check.reason);
  if (!BUCKET_IDS.includes(bucket)) throw fail('bucket');
  return compact({
    id: newId(),
    started_at: toLocalRfc3339(atMs, { millis: true }),
    source: 'retro',
    outcome: 'passed',
    duration_bucket: bucket,
    peak_intensity: cleanIntensity(intensity),
    triggers: cleanList(triggers, TRIGGERS, 'triggers'),
    coping: cleanList(coping, COPING, 'coping'),
    note: cleanNote(note),
  });
}

/**
 * Invariants the schema cannot express. Returns codes, never values.
 * Used by the export check; the builders above produce records that pass it.
 */
export function episodeProblems(episode) {
  const problems = [];
  const start = instantOf(episode.started_at);
  const end = episode.ended_at === undefined ? null : instantOf(episode.ended_at);
  if (end !== null && start !== null && end < start) problems.push('craving_ends_before_start');
  if (episode.source === 'retro') {
    if (episode.outcome !== 'passed' || episode.duration_bucket === undefined || episode.ended_at !== undefined) problems.push('craving_retro_shape');
  } else {
    if (episode.duration_bucket !== undefined) problems.push('craving_live_bucket');
    if (episode.ended_at !== undefined && episode.outcome !== 'passed' && episode.outcome !== 'drank') problems.push('craving_end_without_outcome');
    if ((episode.outcome === 'passed' || episode.outcome === 'drank') && episode.ended_at === undefined) problems.push('craving_outcome_without_end');
  }
  if (episode.relapse_event_id !== undefined && episode.outcome !== 'drank') problems.push('craving_relapse_link');
  return problems;
}

// ---------------------------------------------------------------- statistics

function median(sorted) {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function countBy(items, keys) {
  const counts = new Map(keys.map((key) => [key, 0]));
  for (const item of items) for (const key of item) if (counts.has(key)) counts.set(key, counts.get(key) + 1);
  return keys.map((id) => ({ id, count: counts.get(id) })).filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count);
}

/**
 * Neutral statistics of the person's own cravings. Nothing is shown below its minimum count
 * (`enough: false` and the count `n`), no trend is judged, no prediction is made.
 *  recent      : { days, total, passed, drank, unknown } for the last 7 and 30 days
 *  passedTotal : every craving that passed (live and retro)
 *  durations   : live cravings that passed; with n >= MIN_N.duration: { n, enough, medianMin, minMin, maxMin, histogram }
 *  timeOfDay   : live cravings by start hour band; with n >= MIN_N.timeOfDay
 *  triggers    : counts of what the person ticked, most frequent first
 *  coping      : counts of what the person tried in passed cravings (n >= MIN_N.coping); NOT a claim about what helped
 *  weekly      : counts of cravings per 7 days, oldest first, last entry is the latest 7 days
 */
export function cravingStats(episodes, { nowMs }) {
  const closed = episodes.filter((episode) => episode.outcome !== undefined && startedAtMs(episode) !== null);
  const passed = closed.filter((episode) => episode.outcome === 'passed');

  const inLast = (days) => {
    const since = nowMs - days * MS_PER_DAY;
    const subset = closed.filter((episode) => startedAtMs(episode) >= since && startedAtMs(episode) <= nowMs);
    const count = (outcome) => subset.filter((episode) => episode.outcome === outcome).length;
    return { days, total: subset.length, passed: count('passed'), drank: count('drank'), unknown: count('unknown') };
  };

  const lengths = passed.map(durationMs).filter((ms) => ms !== null).sort((a, b) => a - b);
  const histogramCounts = new Map(BUCKET_IDS.map((id) => [id, 0]));
  for (const ms of lengths) histogramCounts.set(bucketOfMs(ms), histogramCounts.get(bucketOfMs(ms)) + 1);
  const durations =
    lengths.length >= MIN_N.duration
      ? {
          n: lengths.length,
          enough: true,
          medianMin: Math.round(median(lengths) / 60_000),
          minMin: Math.round(lengths[0] / 60_000),
          maxMin: Math.round(lengths[lengths.length - 1] / 60_000),
          histogram: BUCKET_IDS.map((id) => ({ id, count: histogramCounts.get(id) })),
        }
      : { n: lengths.length, enough: false };

  const live = closed.filter((episode) => episode.source === 'live');
  const bandCounts = DAY_BANDS.map((band) => ({ id: band.id, count: 0 }));
  for (const episode of live) {
    const hour = new Date(startedAtMs(episode)).getHours();
    bandCounts[DAY_BANDS.findIndex((band) => hour >= band.from && hour < band.to)].count += 1;
  }
  const timeOfDay = live.length >= MIN_N.timeOfDay ? { n: live.length, enough: true, bands: bandCounts } : { n: live.length, enough: false };

  const withTriggers = closed.filter((episode) => (episode.triggers ?? []).length > 0);
  const withCoping = passed.filter((episode) => (episode.coping ?? []).length > 0);
  const weekly = [3, 2, 1, 0].map((weeksAgo) => {
    const to = nowMs - weeksAgo * 7 * MS_PER_DAY;
    const from = to - 7 * MS_PER_DAY;
    return { weeksAgo, count: closed.filter((episode) => startedAtMs(episode) > from && startedAtMs(episode) <= to).length };
  });

  return {
    total: closed.length,
    passedTotal: passed.length,
    recent: [inLast(7), inLast(30)],
    durations,
    timeOfDay,
    triggers: { n: withTriggers.length, counts: countBy(withTriggers.map((episode) => episode.triggers), TRIGGERS) },
    coping:
      withCoping.length >= MIN_N.coping
        ? { n: withCoping.length, enough: true, counts: countBy(withCoping.map((episode) => episode.coping), COPING) }
        : { n: withCoping.length, enough: false, counts: [] },
    weekly,
  };
}
