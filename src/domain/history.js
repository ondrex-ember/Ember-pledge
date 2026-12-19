// Month view model for the Historie view (MRD FR-17). Pure: no DOM, storage or clock.

import { addDays, localDateFromTimestamp, statusByDay } from './streak.js';

export const FILTERS = Object.freeze(['all', 'confirmed', 'lapse', 'unrecorded', 'notes']);

const MONTH_RE = /^(\d{4})-(\d{2})$/;

function parseMonth(month) {
  const match = MONTH_RE.exec(month);
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) {
    throw new RangeError(`Not a YYYY-MM month: ${month}`);
  }
  return [Number(match[1]), Number(match[2])];
}

export function monthOf(date) {
  return date.slice(0, 7);
}

export function shiftMonth(month, delta) {
  const [year, number] = parseMonth(month);
  const index = year * 12 + (number - 1) + delta;
  const pad = (n, width) => String(n).padStart(width, '0');
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1, 2)}`;
}

/**
 * One row per calendar day of `month` up to and including `today`, newest first.
 * status: 'confirmed' | 'lapse' | 'open' (today, not over yet) | 'unrecorded'. `hasRelapse` tells that a relapse event
 * (not just a check-in) marks the day, which then wins over an abstinent check-in.
 */
export function buildRows({ month, today, checkins, relapses }) {
  parseMonth(month);
  const status = statusByDay({ checkins, relapses, today });
  const byDate = new Map(checkins.map((checkin) => [checkin.date, checkin]));
  const relapseDays = new Set(relapses.map((relapse) => localDateFromTimestamp(relapse.occurred_at)));

  const first = `${month}-01`;
  const lastOfMonth = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const last = lastOfMonth < today ? lastOfMonth : today;

  const rows = [];
  for (let day = last; day >= first; day = addDays(day, -1)) {
    rows.push({
      date: day,
      status: status.get(day) ?? 'unrecorded',
      checkin: byDate.get(day) ?? null,
      hasRelapse: relapseDays.has(day),
    });
  }
  return rows;
}

/**
 * The month as a calendar grid, Monday first (the same in every language): an array of weeks of seven entries, `null`
 * before the 1st and after the last day. `rows` are the rows of `buildRows` (days up to today); a day after `today` is
 * 'future'. A cell is `{ date, day, status, isToday, hasCheckin }`; the grid only shows what the rows say, it decides nothing.
 */
export function monthGrid({ month, today, rows }) {
  const [year, number] = parseMonth(month);
  const lastDay = Number(addDays(`${shiftMonth(month, 1)}-01`, -1).slice(8));
  const byDate = new Map(rows.map((row) => [row.date, row]));
  const lead = (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7; // 0 = Monday
  const cells = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= lastDay; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    const row = byDate.get(date);
    cells.push({
      date,
      day,
      status: date > today ? 'future' : (row?.status ?? 'unrecorded'),
      isToday: date === today,
      hasCheckin: Boolean(row?.checkin),
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function filterRows(rows, filter) {
  if (!FILTERS.includes(filter)) throw new RangeError(`Unknown filter: ${filter}`);
  switch (filter) {
    case 'all':
      return rows;
    case 'notes':
      return rows.filter((row) => row.checkin && ((row.checkin.notes ?? '') !== '' || row.checkin.symptoms.length > 0));
    default:
      return rows.filter((row) => row.status === filter);
  }
}

export function countByStatus(rows) {
  const counts = { confirmed: 0, lapse: 0, open: 0, unrecorded: 0 };
  for (const row of rows) counts[row.status] += 1;
  return counts;
}
