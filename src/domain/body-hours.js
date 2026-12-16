// "Tělo" hourly game layer for the first 48 hours after the last drink (MRD 4.6a).
// Pure: no DOM, no storage, no clock. Contains NO numbers about body state: the chapters are
// named, emotional steps; their timing is only the GENERAL window reported in the clinical
// literature on alcohol withdrawal, never a prediction for this user. Texts: cs.body.hours.
//
// Timing basis (both papers read in full, see REFERENCES in body.js):
//  - Jesse et al. 2017: symptoms usually arise 1-3 days after the last drink; minor
//    withdrawal starts around 6 h; seizures may emerge 6-48 h after the last drink and more
//    than 90 % of them within 48 h; delirium tremens 48-72 h. Severe states exist, which is
//    why the safety strip below stays visible until 72 h.
//  - Bharadwaj & Kattimani 2013: minor withdrawal watched for up to ~36 h, seizure patients
//    for 36-48 h (no exact hourly table available to the review).

import { MS_PER_HOUR, checkMoment, elapsedSince, instantOf, toLocalRfc3339 } from './anchor.js';

/** After this many hours the Tělo tab switches to the daily stages of body.js. */
export const HOURLY_PHASE_HOURS = 48;
/** The "tremor, seizures, hallucinations, confusion -> 155/112" strip stays until this hour. */
export const SAFETY_STRIP_UNTIL_HOURS = 72;

/**
 * Chapters of the first 48 hours. `from` inclusive, `to` exclusive, in hours since the anchor.
 * `phase` drives the flame (dim ember -> flickering -> rekindled). `missions` are small,
 * optional things to do (ids -> cs.body.hours.missions).
 */
export const HOUR_CHAPTERS = Object.freeze([
  { id: 'embers', from: 0, to: 6, phase: 'dim', evidence: 'general', refs: ['jesse2017'], missions: ['water', 'eat', 'tell'] },
  { id: 'storm', from: 6, to: 12, phase: 'flicker', evidence: 'general', refs: ['jesse2017'], missions: ['water', 'eat', 'breathe', 'tell'] },
  { id: 'night', from: 12, to: 24, phase: 'flicker', evidence: 'general', refs: ['jesse2017'], missions: ['water', 'rest', 'tell', 'numbers'] },
  { id: 'peak', from: 24, to: 36, phase: 'flicker', evidence: 'general', refs: ['jesse2017', 'kattimani2013'], missions: ['water', 'eat', 'tell', 'numbers'] },
  { id: 'turn', from: 36, to: 48, phase: 'rekindle', evidence: 'general', refs: ['jesse2017', 'kattimani2013'], missions: ['water', 'eat', 'tell', 'note'] },
]);

export const CHAPTER_IDS = Object.freeze(HOUR_CHAPTERS.map((c) => c.id));

export function chapterAt(hours) {
  const h = Number.isFinite(hours) && hours > 0 ? hours : 0;
  for (const chapter of HOUR_CHAPTERS) if (h >= chapter.from && h < chapter.to) return chapter;
  return null; // 48 h or more: daily mode
}

// ---------------------------------------------------------------- flame progression (game only)
// Purely presentational numbers: they size and light the flame, they say nothing about the body.

/** Flame scale at 0 h and at 48 h; the scale between them grows linearly and never shrinks. */
export const FLAME_SCALE_START = 0.28;
export const FLAME_SCALE_END = 0.62;
/** Every done mission of the current run adds FUEL_STEP to the scale, at most FUEL_MAX_STEPS times. */
export const FUEL_STEP = 0.01;
export const FUEL_MAX_STEPS = 6;
/** One extra spark around the flame per this many hours, at most SPARK_MAX. */
export const SPARK_EVERY_HOURS = 8;
export const SPARK_MAX = 6;

function clampHours(hours) {
  return Number.isFinite(hours) ? Math.min(Math.max(hours, 0), HOURLY_PHASE_HOURS) : 0;
}

/** Flame scale for the hourly view; `fuel` = number of done missions in this run. */
export function flameScale(hours, fuel = 0) {
  const base = FLAME_SCALE_START + ((FLAME_SCALE_END - FLAME_SCALE_START) * clampHours(hours)) / HOURLY_PHASE_HOURS;
  const steps = Number.isInteger(fuel) ? Math.min(Math.max(fuel, 0), FUEL_MAX_STEPS) : 0;
  return Number((base + steps * FUEL_STEP).toFixed(4));
}

/** Sparks around the flame: one more every SPARK_EVERY_HOURS hours. */
export function sparkCount(hours) {
  return Math.min(SPARK_MAX, Math.floor(clampHours(hours) / SPARK_EVERY_HOURS));
}

/**
 * The 48 hour cells: 'done' for every whole hour passed, one 'current' (the hour being lived),
 * the rest 'todo'. After 48 h every cell is 'done'. `chapterStart` is true on the first cell of
 * every chapter except the first, so the strip can show where one chapter ends.
 */
export function hourCells(hours) {
  const whole = Math.floor(clampHours(hours));
  const starts = new Set(HOUR_CHAPTERS.map((chapter) => chapter.from).filter((from) => from > 0));
  return Array.from({ length: HOURLY_PHASE_HOURS }, (_, index) => {
    const state = index < whole ? 'done' : index === whole ? 'current' : 'todo';
    return { index, state, chapterStart: starts.has(index) };
  });
}

/** Mood (1-5) of the newest feeling record written during the current run, else null. */
export function currentMood(moments, anchorMs) {
  let best = null;
  for (const moment of moments ?? []) {
    const ms = instantOf(moment?.occurred_at);
    const mood = moment?.mood;
    if (ms === null || ms < anchorMs || !Number.isInteger(mood) || mood < 1 || mood > 5) continue;
    if (best === null || ms > best.ms) best = { ms, mood };
  }
  return best === null ? null : best.mood;
}

export function safetyStripActive(hours) {
  return Number.isFinite(hours) && hours >= 0 && hours < SAFETY_STRIP_UNTIL_HOURS;
}

/**
 * Everything the Tělo view needs from the anchor.
 *  mode 'none'  : no anchor; the view stays day-based as before.
 *  mode 'hours' : under 48 h; `chapter`, `index`, `chapterProgress` (0..1), `overallProgress`
 *                 (0..1 of the 48 h), `msToNext` and `nextId` ('daily' after the last chapter).
 *  mode 'days'  : 48 h or more; `days` = whole 24 h periods since the anchor.
 * `safetyStrip` is true until 72 h in every mode with an anchor.
 */
export function hourlyState({ anchorMs, nowMs }) {
  if (anchorMs === null || anchorMs === undefined || !Number.isFinite(anchorMs)) {
    return { mode: 'none', safetyStrip: false };
  }
  const elapsed = elapsedSince(anchorMs, nowMs);
  const base = {
    anchorMs,
    hours: elapsed.hours,
    wholeHours: elapsed.wholeHours,
    days: elapsed.days,
    safetyStrip: safetyStripActive(elapsed.hours),
  };
  const chapter = chapterAt(elapsed.hours);
  if (chapter === null) return { ...base, mode: 'days' };

  const index = HOUR_CHAPTERS.indexOf(chapter);
  const span = chapter.to - chapter.from;
  const next = HOUR_CHAPTERS[index + 1] ?? null;
  return {
    ...base,
    mode: 'hours',
    chapter,
    index,
    total: HOUR_CHAPTERS.length,
    chapterProgress: Math.min(1, Math.max(0, (elapsed.hours - chapter.from) / span)),
    overallProgress: Math.min(1, elapsed.hours / HOURLY_PHASE_HOURS),
    msToNext: Math.max(0, anchorMs + chapter.to * MS_PER_HOUR - nowMs),
    nextId: next ? next.id : 'daily',
  };
}

/** Chapters already reached, each with the instant it began: derived, so always retroactive. */
export function reachedChapters({ anchorMs, nowMs }) {
  const hours = elapsedSince(anchorMs, nowMs).hours;
  return HOUR_CHAPTERS.filter((c) => c.from <= hours).map((c) => ({
    id: c.id,
    atMs: anchorMs + c.from * MS_PER_HOUR,
  }));
}

/** "3 h 20 min" style split of a duration in ms; minutes round up so 0 is never shown early. */
export function splitDuration(ms) {
  const total = Math.max(0, Math.ceil(ms / 60_000));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

// ---------------------------------------------------------------- missions (local only)

/** Which mission keys (`<chapter>:<mission>`) are done for THIS run. */
export function missionsDone(stored, anchorMs) {
  if (!stored || stored.anchorMs !== anchorMs || !Array.isArray(stored.done)) return new Set();
  return new Set(stored.done.filter((key) => typeof key === 'string'));
}

/** New stored value with `key` toggled; a different anchor starts a fresh set. */
export function toggleMission(stored, anchorMs, key) {
  const done = missionsDone(stored, anchorMs);
  if (done.has(key)) done.delete(key);
  else done.add(key);
  return { anchorMs, done: [...done].sort() };
}

// ---------------------------------------------------------------- "pocit" log (body_moments)

/**
 * Record for the optional hourly feeling log. At least one of mood, a symptom or a note is
 * required, so an empty tap does not create a record. `atMs` may be in the past, never
 * in the future (checked against `nowMs`).
 * @throws {RangeError} with `.code` 'empty' | 'future' | 'invalid' | 'mood' | 'severity'
 */
export function buildMoment({ atMs, nowMs, mood = null, symptoms = [], notes = '' }, { newId }) {
  const fail = (code) => Object.assign(new RangeError(`Moment rejected: ${code}`), { code });
  const check = checkMoment({ atMs, nowMs });
  if (!check.ok) throw fail(check.reason);
  if (mood !== null && !(Number.isInteger(mood) && mood >= 1 && mood <= 5)) throw fail('mood');
  const cleaned = [];
  for (const symptom of symptoms) {
    const name = String(symptom?.name ?? '').trim();
    if (name === '') continue;
    const severity = Number(symptom.severity);
    if (!Number.isInteger(severity) || severity < 1 || severity > 5) throw fail('severity');
    cleaned.push({ name, severity });
  }
  const text = String(notes ?? '').trim();
  if (mood === null && cleaned.length === 0 && text === '') throw fail('empty');
  const record = { id: newId(), occurred_at: toLocalRfc3339(atMs) };
  if (mood !== null) record.mood = mood;
  if (cleaned.length > 0) record.symptoms = cleaned;
  if (text !== '') record.notes = text;
  return record;
}
