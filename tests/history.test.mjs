import test from 'node:test';
import assert from 'node:assert/strict';

import { statusByDay } from '../src/domain/streak.js';
import { buildRows, countByStatus, filterRows, monthGrid, monthOf, shiftMonth } from '../src/domain/history.js';

const ok = (date, extra = {}) => ({ date, abstinent: true, mood: null, symptoms: [], ...extra });
const slip = (date) => ({ date, abstinent: false, mood: null, symptoms: [] });

test('shiftMonth crosses year boundaries both ways and validates input', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', -13), '2025-11');
  assert.equal(shiftMonth('2026-05', 0), '2026-05');
  assert.equal(monthOf('2026-12-08'), '2026-12');
  assert.throws(() => shiftMonth('2026-13', 1), RangeError);
  assert.throws(() => shiftMonth('2026-1', 1), RangeError);
});

test('statusByDay: relapse beats abstinent check-in, future ignored, unrecorded absent', () => {
  const status = statusByDay({
    checkins: [ok('2026-12-01'), ok('2026-12-02'), slip('2026-12-03'), ok('2026-12-08'), ok('2026-12-20')],
    relapses: [{ occurred_at: '2026-12-02T21:00:00+01:00' }],
    today: '2026-12-08',
  });
  // an abstinent check-in dated today is ignored: today is open until midnight
  assert.deepEqual([...status], [
    ['2026-12-01', 'confirmed'],
    ['2026-12-02', 'lapse'],
    ['2026-12-03', 'lapse'],
    ['2026-12-08', 'open'],
  ]);
});

test('buildRows: whole current month up to today, newest first', () => {
  const rows = buildRows({
    month: '2026-12',
    today: '2026-12-04',
    checkins: [ok('2026-12-02', { notes: 'x' }), slip('2026-12-04')],
    relapses: [{ occurred_at: '2026-12-03T20:00:00+01:00' }],
  });
  assert.deepEqual(rows.map((r) => r.date), ['2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01']);
  assert.deepEqual(rows.map((r) => r.status), ['lapse', 'lapse', 'confirmed', 'unrecorded']);
  assert.equal(rows[1].hasRelapse, true);
  assert.equal(rows[1].checkin, null); // relapse event without a check-in
  assert.equal(rows[2].checkin.notes, 'x');
});

test('buildRows: past month is complete (leap February), future month is empty', () => {
  const leap = buildRows({ month: '2028-02', today: '2028-03-10', checkins: [], relapses: [] });
  assert.equal(leap.length, 29);
  assert.equal(leap[0].date, '2028-02-29');
  assert.equal(leap.at(-1).date, '2028-02-01');
  assert.equal(buildRows({ month: '2027-01', today: '2026-12-08', checkins: [], relapses: [] }).length, 0);
});

test('filters and counts', () => {
  const rows = buildRows({
    month: '2026-12',
    today: '2026-12-05',
    checkins: [
      ok('2026-12-01', { notes: 'dobrý den' }),
      ok('2026-12-02', { symptoms: [{ name: 'spánek', severity: 2 }] }),
      slip('2026-12-03'),
    ],
    relapses: [],
  });
  assert.deepEqual(countByStatus(rows), { confirmed: 2, lapse: 1, open: 1, unrecorded: 1 });
  assert.equal(filterRows(rows, 'all').length, 5);
  assert.deepEqual(filterRows(rows, 'lapse').map((r) => r.date), ['2026-12-03']);
  assert.deepEqual(filterRows(rows, 'unrecorded').map((r) => r.date), ['2026-12-04']);
  assert.equal(rows[0].status, 'open'); // today
  assert.deepEqual(filterRows(rows, 'notes').map((r) => r.date), ['2026-12-02', '2026-12-01']);
  assert.throws(() => filterRows(rows, 'weird'), RangeError);
});

test('monthGrid: Monday-first weeks of seven, padding nulls, statuses from rows, future days marked', () => {
  const checkins = [ok('2026-12-01'), slip('2026-12-03')];
  const rows = buildRows({ month: '2026-12', today: '2026-12-08', checkins, relapses: [] });
  const weeks = monthGrid({ month: '2026-12', today: '2026-12-08', rows });
  // 1 December 2026 is a Tuesday: one leading null, 31 days, 35 cells = 5 weeks.
  assert.equal(weeks.length, 5);
  assert.ok(weeks.every((week) => week.length === 7));
  assert.equal(weeks[0][0], null);
  assert.equal(weeks[0][1].date, '2026-12-01');
  assert.equal(weeks[0][1].status, 'confirmed');
  assert.equal(weeks[0][3].status, 'lapse');
  assert.equal(weeks[0][4].status, 'unrecorded'); // 2 Dec, no record
  const flat = weeks.flat().filter(Boolean);
  assert.equal(flat.length, 31);
  assert.equal(flat.filter((cell) => cell.isToday).length, 1);
  assert.equal(flat.find((cell) => cell.isToday).date, '2026-12-08');
  assert.equal(flat.find((cell) => cell.isToday).status, 'open');
  assert.equal(flat.find((cell) => cell.date === '2026-12-09').status, 'future');
  assert.equal(flat.find((cell) => cell.date === '2026-12-31').status, 'future');
  assert.equal(weeks[4][6], null);
  assert.equal(weeks.at(-1).at(-1), null);
});

test('monthGrid: month starting on Monday and ending on Sunday has no padding, February of a leap year has 29 days', () => {
  const none = monthGrid({ month: '2026-06', today: '2026-07-01', rows: [] });
  assert.equal(none[0][0].date, '2026-06-01'); // Monday
  const leap = monthGrid({ month: '2028-02', today: '2028-03-01', rows: [] });
  assert.equal(leap.flat().filter(Boolean).length, 29);
  assert.throws(() => monthGrid({ month: '2026-13', today: '2026-12-01', rows: [] }), RangeError);
});
