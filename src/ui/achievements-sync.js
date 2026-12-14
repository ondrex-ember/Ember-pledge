// Stores newly earned milestones. Called after a check-in is saved and when the achievements
// view opens (calendar milestones unlock by time passing). Never removes anything (MRD 4.3).

import { STORE, getAll, putRecord } from '../data/db.js';
import { evaluate } from '../domain/achievements.js';
import { localDate } from '../domain/streak.js';

/** @returns {Promise<string[]>} ids unlocked by this call */
export async function syncAchievements(db, now = new Date()) {
  const [checkins, relapses, unlocked] = await Promise.all([
    getAll(db, STORE.DAILY_CHECKINS),
    getAll(db, STORE.RELAPSE_EVENTS),
    getAll(db, STORE.ACHIEVEMENTS_UNLOCKED),
  ]);
  const result = evaluate({
    checkins,
    relapses,
    unlockedIds: unlocked.map((item) => item.id),
    today: localDate(now),
  });
  const stamp = now.toISOString();
  for (const id of result.newlyEarned) {
    await putRecord(db, STORE.ACHIEVEMENTS_UNLOCKED, { id, unlocked_at: stamp });
  }
  return result.newlyEarned;
}

/** Sync that must never break the caller (the check-in is already saved). */
export async function syncQuietly(db, now) {
  try {
    return await syncAchievements(db, now);
  } catch {
    return [];
  }
}
