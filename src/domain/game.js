// Game layer of the Tělo tab (GAME_DESIGN.md, phase G0): "the keeper of the fire" and the
// small needs they have. Pure: no DOM, no storage, no clock. Everything here is derived from
// stored records, so it is always retroactive and reproducible.
//
// Rules (MRD 1.4 and GAME_DESIGN.md section 2):
//  - needs only fill, they never drain: an open need is just "not done yet", never "failed";
//  - the reward is deterministic and small: every done need (and a logged feeling) is +1 fuel,
//    at most FUEL_MAX; fuel brightens the flame a little and only for the current window;
//  - nothing here says anything about the person's body; it is a game about small real steps;
//  - "I need help" is not a need and has no state: the UI shows it permanently;
//  - a craving that passed shares the SIXTH fuel slot with the logged feeling (either one fills it),
//    so writing cravings down can never outweigh care and time; there are no craving streaks, no
//    random rewards and nothing is ever taken away (DESIGN_craving.md, section 5).

import { MS_PER_HOUR, checkMoment, elapsedSince, instantOf, toLocalRfc3339 } from './anchor.js';
import { durationMs, elapsedMs, runningEpisode } from './craving.js';
import { FUEL_MAX_STEPS, HOURLY_PHASE_HOURS, chapterAt, flameScale, hourlyState } from './body-hours.js';

/** The five needs, in the order the UI shows them. Ids are stored in `care_actions[].need`. */
export const NEEDS = Object.freeze(['water', 'food', 'breath', 'rest', 'connection']);

/** In the hourly mode (first 48 h) every need renews after this many hours since the anchor. */
export const NEED_WINDOW_HOURS = 6;

/** Fuel = done needs + the sixth slot (a logged feeling or a craving that passed). Matches the six coals of the flame. */
export const FUEL_MAX = FUEL_MAX_STEPS;

/** Which of the three poses the keeper takes after a need: sitting, refreshing or resting. */
export const POSES = Object.freeze(['sit', 'refresh', 'rest']);
const POSE_OF_NEED = Object.freeze({
  water: 'refresh',
  food: 'refresh',
  breath: 'rest',
  rest: 'rest',
  connection: 'sit',
});

/**
 * Validated record for one done need, ready for the `care_actions` store.
 * @throws {RangeError} with `.code` 'need' | 'invalid' | 'future'
 */
export function buildCareAction({ need, atMs, nowMs }, { newId }) {
  const fail = (code) => Object.assign(new RangeError(`Care action rejected: ${code}`), { code });
  if (!NEEDS.includes(need)) throw fail('need');
  const check = checkMoment({ atMs, nowMs });
  if (!check.ok) throw fail(check.reason);
  // Milliseconds keep two quick taps in order, which decides the keeper's pose.
  return { id: newId(), need, occurred_at: toLocalRfc3339(atMs, { millis: true }) };
}

function localDayBounds(ms) {
  const d = new Date(ms);
  return {
    startMs: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
    endMs: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(),
  };
}

/**
 * The window in which needs count as done right now.
 *  mode 'hours': a NEED_WINDOW_HOURS slice counted from the anchor (the last one is cut at 48 h);
 *  mode 'days' : the local calendar day (midnight to midnight, MRD 12.25).
 * @returns {{kind:'hours'|'day', startMs:number, endMs:number}|null}  null without an anchor
 */
export function needWindow({ mode, anchorMs, nowMs }) {
  if (mode === 'hours') {
    const hours = elapsedSince(anchorMs, nowMs).hours;
    const index = Math.min(Math.floor(hours / NEED_WINDOW_HOURS), HOURLY_PHASE_HOURS / NEED_WINDOW_HOURS - 1);
    return {
      kind: 'hours',
      startMs: anchorMs + index * NEED_WINDOW_HOURS * MS_PER_HOUR,
      endMs: anchorMs + Math.min((index + 1) * NEED_WINDOW_HOURS, HOURLY_PHASE_HOURS) * MS_PER_HOUR,
    };
  }
  if (mode === 'days') return { kind: 'day', ...localDayBounds(nowMs) };
  return null;
}

function inWindow(ms, window, nowMs) {
  return ms !== null && ms >= window.startMs && ms < window.endMs && ms <= nowMs;
}

/**
 * Everything the game needs to draw one frame.
 *  mode      : 'none' (no anchor, no game yet) | 'hours' | 'days', as hourlyState().
 *  window    : see needWindow(); `msToRenewal` is the time left in it.
 *  needs     : always the five NEEDS: { id, state: 'open'|'done', atMs, actionIds } where
 *              `actionIds` are the care_actions of this window (so the UI can take a tap back).
 *  feeling   : { state: 'open'|'done', atMs }, done when a body_moment lies in the window.
 *  fuel      : done needs + the feeling, 0..FUEL_MAX.
 *  pose      : pose of the newest done need in the window, else 'sit'.
 *  lastNeed  : id of that newest done need, else null (the home picture shows where it happens).
 *  scale     : flame scale in the hourly mode (flameScale of the hours and the fuel), else null.
 *  craving   : { state: 'none'|'active', startedAtMs, elapsedMs, passedInWindow }; `passedInWindow` fills the sixth slot.
 *  passedTotal / passedInRun : cravings that passed, all time / since the anchor (a counter, never a streak).
 *  lastPassed: { endedAtMs, durationMs } of the newest live craving that passed, else null.
 */
export function gameState({ anchorMs, nowMs, careActions = [], moments = [], cravings = [] }) {
  const base = hourlyState({ anchorMs: anchorMs ?? null, nowMs });
  const mode = base.mode;
  if (mode === 'none') {
    return { mode, window: null, msToRenewal: 0, needs: [], feeling: { state: 'open', atMs: null }, fuel: 0, pose: 'sit', lastNeed: null, scale: null, ...cravingPart({ anchorMs: null, nowMs, cravings, window: null }) };
  }

  const window = needWindow({ mode, anchorMs, nowMs });
  const needs = NEEDS.map((id) => {
    const mine = [];
    for (const action of careActions) {
      if (action?.need !== id) continue;
      const atMs = instantOf(action.occurred_at);
      if (inWindow(atMs, window, nowMs)) mine.push({ atMs, id: action.id });
    }
    const latest = mine.reduce((best, item) => (best === null || item.atMs > best ? item.atMs : best), null);
    return { id, state: mine.length > 0 ? 'done' : 'open', atMs: latest, actionIds: mine.map((item) => item.id) };
  });

  let feelingAt = null;
  for (const moment of moments) {
    const atMs = instantOf(moment?.occurred_at);
    if (inWindow(atMs, window, nowMs) && (feelingAt === null || atMs > feelingAt)) feelingAt = atMs;
  }
  const feeling = { state: feelingAt === null ? 'open' : 'done', atMs: feelingAt };

  const craving = cravingPart({ anchorMs, nowMs, cravings, window });
  // The sixth slot: a logged feeling OR a craving that passed in this window, never both.
  const sixth = feeling.state === 'done' || craving.craving.passedInWindow;
  const fuel = Math.min(FUEL_MAX, needs.filter((need) => need.state === 'done').length + (sixth ? 1 : 0));

  // Newest done need decides the pose; the same instant is settled by the order of NEEDS (later wins).
  const newest = needs.filter((need) => need.state === 'done').sort((a, b) => b.atMs - a.atMs || NEEDS.indexOf(b.id) - NEEDS.indexOf(a.id))[0];
  const pose = newest ? POSE_OF_NEED[newest.id] : 'sit';
  // The home picture (MRD 4.6f) puts the keeper where this need happens.
  const lastNeed = newest ? newest.id : null;

  return {
    mode,
    window,
    msToRenewal: Math.max(0, window.endMs - nowMs),
    needs,
    feeling,
    fuel,
    pose,
    lastNeed,
    scale: mode === 'hours' ? flameScale(base.hours, fuel) : null,
    chapterId: mode === 'hours' ? chapterAt(base.hours).id : null,
    ...craving,
  };
}

/** Craving part of the game state (see gameState). `window` may be null (no anchor). */
function cravingPart({ anchorMs, nowMs, cravings, window }) {
  const running = runningEpisode(cravings);
  const passed = cravings.filter((episode) => episode?.outcome === 'passed');

  let passedTotal = 0;
  let passedInRun = 0;
  let passedInWindow = false;
  let lastPassed = null;
  for (const episode of passed) {
    const startMs = instantOf(episode.started_at);
    if (startMs === null || startMs > nowMs) continue;
    passedTotal += 1;
    if (anchorMs !== null && startMs >= anchorMs) passedInRun += 1;
    // A live craving counts when it ended in the window, a remembered one when it started in it.
    const endMs = episode.source === 'live' ? instantOf(episode.ended_at) : startMs;
    if (window && endMs !== null && inWindow(endMs, window, nowMs)) passedInWindow = true;
    const length = durationMs(episode);
    const endedAtMs = instantOf(episode.ended_at);
    if (length !== null && endedAtMs !== null && (lastPassed === null || endedAtMs > lastPassed.endedAtMs)) {
      lastPassed = { endedAtMs, durationMs: length };
    }
  }
  return {
    craving: running
      ? { state: 'active', startedAtMs: instantOf(running.started_at), elapsedMs: elapsedMs(running, nowMs), passedInWindow }
      : { state: 'none', startedAtMs: null, elapsedMs: 0, passedInWindow },
    passedTotal,
    passedInRun,
    lastPassed,
  };
}
