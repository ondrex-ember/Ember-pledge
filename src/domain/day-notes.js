// The two lines under the name of the flame on Svět in the daily phase (build 34, MRD 4.6, 12.41). Pure: no DOM, no
// storage, no clock.
//
// Before build 34 the line came from one of the six flame levels (from day 1, 7, 30, 90 and 365), so days 2 to 6 all said
// "the first day is behind you" and days 7 to 29 all said "a week and more". Now:
//  - the first line is the milestone of the current run, from its number of whole days (the "Uplynulo: N dní" of the picture);
//  - the second line says what changed at the hearth that very day, and only that. Where nothing at the hearth changed it
//    names the object that arrived in the home (the home has one per day up to day 31). Where there is nothing to say
//    there is no second line.
//
// Nothing here may claim a change that did not happen. After a lapse the flame and the home keep their higher level
// (they never shrink, MRD 4.2, 4.6e), so a change is only reported when the picture really reached this level today:
// the flame level must start exactly on this day of the run and the home's progress must equal it.

import { AVATAR_TIERS } from './body.js';
import { sceneState } from './scene.js';

const whole = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * Days of progress at which the hearth of the home changes (the picture's day N begins after N - 1 completed days, so the
 * day of the pack minus one). tests/day-notes.test.mjs compares them with the layers of the picture.
 */
export const HEARTH_DAYS = Object.freeze({ firewood: 7, fireplace: 13, platform: 29 });

const DAYS_PER_WEEK = 7;
const DAYS_PER_MONTH = 30; // the decoration scale of body.js, not a calendar rule
const DAYS_PER_YEAR = 365;

/**
 * The milestone a run of `days` whole days has reached, or null below one day.
 *  unit   'day' (1 to 6), 'week' (1 to 3), 'month' (1 to 12), 'year'
 *  count  the number of units
 *  exact  true on the day the milestone is reached ("a week is behind you"), false after it ("a week and more")
 */
export function runMilestone(days) {
  const n = whole(days);
  if (n < 1) return null;
  if (n < DAYS_PER_WEEK) return { unit: 'day', count: n, exact: true };
  if (n < 2 * DAYS_PER_WEEK) return { unit: 'week', count: 1, exact: n === DAYS_PER_WEEK };
  if (n < 3 * DAYS_PER_WEEK) return { unit: 'week', count: 2, exact: n === 2 * DAYS_PER_WEEK };
  if (n < DAYS_PER_MONTH) return { unit: 'week', count: 3, exact: n === 3 * DAYS_PER_WEEK };
  if (n < DAYS_PER_YEAR) return { unit: 'month', count: Math.floor(n / DAYS_PER_MONTH), exact: n % DAYS_PER_MONTH === 0 };
  return { unit: 'year', count: Math.floor(n / DAYS_PER_YEAR), exact: n % DAYS_PER_YEAR === 0 };
}

/**
 * What changed at the hearth on this day of the run, as a list for the second line (empty = no second line).
 *  days      whole days of the current run (daily phase), the number shown as "Uplynulo"
 *  homeDays  the progress of the home (`sceneDays`: the higher of the run, the confirmed days and the best shown so far)
 *  tierId    the level of the flame now
 * Notes: `{ kind: 'flame', tierId }` (the flame level starts today), `{ kind: 'firewood' | 'fireplace' | 'platform' }`
 * (the hearth object that appeared with the home's progress today) and, only when none of these applies,
 * `{ kind: 'item', itemId }` (the object of the home that arrived today).
 */
export function dayNotes({ days, homeDays, tierId }) {
  const n = whole(days);
  const home = whole(homeDays);
  const notes = [];
  if (n < 1) return notes;
  const tier = AVATAR_TIERS.find((entry) => entry.id === tierId);
  if (tier && tier.from > 1 && tier.from === n) notes.push({ kind: 'flame', tierId });
  if (home === n) {
    for (const [kind, day] of Object.entries(HEARTH_DAYS)) if (day === n) notes.push({ kind });
    if (notes.length === 0) {
      const scene = sceneState({ days: home });
      if (scene.arrived && scene.latest !== null) notes.push({ kind: 'item', itemId: scene.latest.id });
    }
  }
  return notes;
}
