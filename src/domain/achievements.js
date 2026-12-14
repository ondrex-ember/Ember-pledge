// Milestone catalog and unlock rules (MRD 4.3, 12.9). Pure: no DOM, storage or clock.
//
// Owner decisions (MRD 12.9):
//  - Days 1-14: a milestone every day; then days 16, 18, 20, 23, 26, 29.
//  - "Day" milestones count CONFIRMED days only (check-in "bez alkoholu"), all-time.
//  - Calendar milestones count real calendar months from the first confirmed day. The first
//    one (month-1, the end of the first month, 28-31 days) closes the first month.
//  - "Guaranteed progress" (owner: "I will not reward him for nothing"): a calendar milestone
//    needs an unbroken run. The run starts the day after the last non-abstinent day (or at the
//    first confirmed day if there never was one); the milestone is reached when the calendar
//    period of that many months from the run start has passed AND at least MIN_CONFIRMED_SHARE
//    of the days in that period are confirmed check-ins. Recommended value, to be confirmed
//    (MRD 12.22). Milestones already unlocked are never taken back, so after a lapse the run
//    (and the calendar count) starts again and only not-yet-unlocked milestones can follow.
//  - After the first month, per year: 3 milestones in the first half and 2 in the second, the
//    last one closing the year (365 days / 12 months). PROPOSED months, to be confirmed:
//    1, 3, 6 | 9, 12 of year one; the same pattern repeats every year (13, 15, 18 | 21, 24 ...).
//  - Achievements are never removed. A calendar milestone currently has no condition on
//    confirmed days inside the period (open point 12.22), so texts must say "since the first
//    recorded day", never "months without alcohol".

import { addDays, daysBetween, statusByDay } from './streak.js';

export const FIRST_MONTH_DAY_MILESTONES = Object.freeze([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 23, 26, 29,
]);

// Offsets within one year, in months from the start of that year.
const YEAR_PATTERN = Object.freeze([1, 3, 6, 9, 12]);
export const MIN_CONFIRMED_SHARE = 0.9;
export const CATALOG_YEARS = 10; // the rule is open-ended; the list shown is cut here

/** Calendar date `count` months after `date`, clamped to the last day of the month. */
export function addMonths(date, count) {
  addDays(date, 0); // validates the date
  const [year, month, day] = date.split('-').map(Number);
  const index = year * 12 + (month - 1) + count;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const pad = (n, width) => String(n).padStart(width, '0');
  return `${pad(targetYear, 4)}-${pad(targetMonth + 1, 2)}-${pad(Math.min(day, lastDay), 2)}`;
}

/** All milestone definitions, ordered by their rough position in time. */
export function catalog({ years = CATALOG_YEARS } = {}) {
  const items = FIRST_MONTH_DAY_MILESTONES.map((n) => ({ id: `days-${n}`, kind: 'days', n }));
  for (let year = 0; year < years; year += 1) {
    for (const offset of YEAR_PATTERN) {
      const months = year * 12 + offset;
      items.push({ id: `month-${months}`, kind: 'months', n: months, yearEnd: months % 12 === 0 });
    }
  }
  return items;
}

/**
 * Start of the current run: the day after the last non-abstinent day, or the first confirmed
 * day when there never was one. null when nothing is confirmed yet.
 */
function runStartOf(status, confirmed) {
  if (confirmed.length === 0) return null;
  const lapses = [...status].filter(([, kind]) => kind === 'lapse').map(([date]) => date).sort();
  const lastLapse = lapses.at(-1) ?? null;
  return lastLapse === null ? confirmed[0] : addDays(lastLapse, 1);
}

/**
 * Confirmed days so far inside the period [from, to) and what the rule requires for the
 * whole period (counting stops at `today`).
 */
function periodProgress(confirmedSet, from, to, today) {
  const length = daysBetween(from, to);
  const stop = to <= today ? to : addDays(today, 1);
  let confirmed = 0;
  for (let day = from; day < stop; day = addDays(day, 1)) if (confirmedSet.has(day)) confirmed += 1;
  return { confirmed, needed: Math.ceil(length * MIN_CONFIRMED_SHARE), length };
}

/**
 * @param {{checkins:{date:string,abstinent:boolean}[], relapses:{occurred_at:string}[],
 *          unlockedIds:Iterable<string>, today:string}} input
 */
export function evaluate({ checkins, relapses, unlockedIds, today }) {
  const status = statusByDay({ checkins, relapses, today });
  const confirmed = [...status].filter(([, kind]) => kind === 'confirmed').map(([date]) => date).sort();
  const confirmedSet = new Set(confirmed);
  const confirmedDays = confirmed.length;
  const start = confirmed[0] ?? null;
  const runStart = runStartOf(status, confirmed);
  const unlocked = new Set(unlockedIds);

  const earned = [];
  let nextDays = null;
  let nextMonths = null;
  const missed = []; // period is over but too few confirmed days: cannot be reached in this run
  for (const item of catalog()) {
    if (item.kind === 'days') {
      if (confirmedDays >= item.n) earned.push(item.id);
      else nextDays ??= { id: item.id, n: item.n, remaining: item.n - confirmedDays };
      continue;
    }
    if (runStart === null) {
      nextMonths ??= { id: item.id, months: item.n, date: null, progress: null };
      continue;
    }
    const end = addMonths(runStart, item.n);
    const progress = periodProgress(confirmedSet, runStart, end, today);
    const reached = end <= today && progress.confirmed >= progress.needed;
    if (reached) earned.push(item.id);
    else if (end <= today) missed.push({ id: item.id, months: item.n, progress });
    else nextMonths ??= { id: item.id, months: item.n, date: end, progress };
  }

  return {
    confirmedDays,
    start,
    runStart,
    earned,
    // Everything earned that is not stored yet; stored ones stay even if the rules change.
    newlyEarned: earned.filter((id) => !unlocked.has(id)),
    next: { days: nextDays, months: nextMonths },
    missed,
  };
}
