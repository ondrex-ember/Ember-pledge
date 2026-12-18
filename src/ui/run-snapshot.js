// One reading of the person's run for the views that show the flame, the home and the body systems (Svět,
// Pokrok > Tělo, from build 29 also Dnes). No DOM: it reads the records through src/data/db.js and asks the
// domain layer (anchor, hours, streak, body, game, scene, craving); nothing is computed here that a view did not
// already compute itself. The pure part (`buildRunSnapshot`) is tested in Node.

import { STORE, getAll, getMeta, getProfile, setMeta } from '../data/db.js';
import { anchorOf } from '../domain/anchor.js';
import { bodyOverview } from '../domain/body.js';
import { currentMood, hourlyState } from '../domain/body-hours.js';
import { runningEpisode } from '../domain/craving.js';
import { gameState } from '../domain/game.js';
import { sceneDays } from '../domain/scene.js';
import { localDate, summarize } from '../domain/streak.js';
import { relapseModeOf } from '../domain/today.js';
import { syncQuietly } from './achievements-sync.js';
import { loadCravings } from './craving.js';

/** Local high-water mark of the home's progress (metadata is never exported): objects never disappear (MRD 4.6e). */
export const HOME_META_KEY = 'scene_best_days';

export async function bestHomeDays(db) {
  try {
    const value = await getMeta(db, HOME_META_KEY);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

/** Remembers `days` as the best home progress when it is higher than the stored one; returns `days`. */
export async function rememberHome(db, days) {
  try {
    if (days > (await bestHomeDays(db))) await setMeta(db, HOME_META_KEY, days);
  } catch {
    // best effort: the home is then simply recomputed from the anchor and the confirmed days
  }
  return days;
}

/**
 * Everything a view needs, computed from the records; pure.
 * `records`: { checkins, relapses, unlocked, profile, moments, careActions, cravings }; `bestDays`: the stored home mark.
 */
export function buildRunSnapshot(records, { nowMs, bestDays = 0 }) {
  const { checkins, relapses, unlocked, profile, moments, careActions, cravings } = records;
  const anchor = anchorOf({ profile, relapses });
  const state = hourlyState({ anchorMs: anchor?.ms ?? null, nowMs });
  const summary = summarize({ checkins, relapses, relapseMode: relapseModeOf(profile), today: localDate(new Date(nowMs)) });
  const stageDays = state.mode === 'days' ? state.days : summary.streak.days;
  const overview = bodyOverview({ streakDays: stageDays, unlockedIds: unlocked.map((item) => item.id), elapsedDays: state.mode === 'days' ? state.days : 0 });
  const mood = anchor ? currentMood(moments, anchor.ms) : null;
  const game = gameState({ anchorMs: anchor?.ms ?? null, nowMs, careActions, moments, cravings });
  // The home of the first month: never smaller than what was shown before, so a lapse takes nothing away.
  const homeDays = sceneDays({ anchorMs: anchor?.ms ?? null, nowMs, confirmedDays: summary.confirmedDays, bestDays });
  return {
    nowMs,
    profile,
    anchor,
    state,
    summary,
    overview,
    tier: overview.avatar,
    mood,
    game,
    homeDays,
    running: runningEpisode(cravings),
    moments,
    careActions,
    cravings,
  };
}

/** Reads the records (and settles stale cravings, as the views always did) and builds the snapshot. */
export async function loadRunSnapshot(db, nowMsOverride = null) {
  await syncQuietly(db);
  const nowMs = nowMsOverride ?? Date.now();
  const [checkins, relapses, unlocked, profile, moments, careActions, cravings] = await Promise.all([
    getAll(db, STORE.DAILY_CHECKINS),
    getAll(db, STORE.RELAPSE_EVENTS),
    getAll(db, STORE.ACHIEVEMENTS_UNLOCKED),
    getProfile(db),
    getAll(db, STORE.BODY_MOMENTS),
    getAll(db, STORE.CARE_ACTIONS),
    loadCravings(db, nowMs),
  ]);
  const bestDays = await bestHomeDays(db);
  const snapshot = buildRunSnapshot({ checkins, relapses, unlocked, profile, moments, careActions, cravings }, { nowMs, bestDays });
  await rememberHome(db, snapshot.homeDays);
  return snapshot;
}
