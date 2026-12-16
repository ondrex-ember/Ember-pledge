// Ticking a small need on or off (a `care_actions` record), shared by the Tělo view and the craving
// screen. The rules live in src/domain/game.js; this only reads, writes and reports.

import { STORE, deleteById, getAll, putRecord } from '../data/db.js';
import { buildCareAction, gameState } from '../domain/game.js';

function newId() {
  return globalThis.crypto.randomUUID();
}

/**
 * Ticks `need` on (a new care action) or takes the tick back (removes this window's actions of that need).
 * @returns {Promise<{wasOpen: boolean}|null>} null when there is no anchor or no such need
 */
export async function toggleCareNeed(db, { anchorMs, need, nowMs = Date.now() }) {
  if (anchorMs === null || anchorMs === undefined) return null;
  const [careActions, moments, cravings] = await Promise.all([
    getAll(db, STORE.CARE_ACTIONS),
    getAll(db, STORE.BODY_MOMENTS),
    getAll(db, STORE.CRAVING_EPISODES),
  ]);
  const entry = gameState({ anchorMs, nowMs, careActions, moments, cravings }).needs.find((item) => item.id === need);
  if (!entry) return null;
  if (entry.state === 'done') {
    for (const id of entry.actionIds) await deleteById(db, STORE.CARE_ACTIONS, id);
  } else {
    await putRecord(db, STORE.CARE_ACTIONS, buildCareAction({ need, atMs: nowMs, nowMs }, { newId }));
  }
  return { wasOpen: entry.state === 'open' };
}
