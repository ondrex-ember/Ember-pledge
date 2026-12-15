import test from 'node:test';
import assert from 'node:assert/strict';

import { statusByDay } from '../src/domain/streak.js';
import { buildRows, countByStatus, filterRows, monthOf, shiftMonth } from '../src/domain/history.js';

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
