import test from 'node:test';
import assert from 'node:assert/strict';

import { CATALOG_YEARS, FIRST_MONTH_DAY_MILESTONES, addMonths, catalog, evaluate } from '../src/domain/achievements.js';
import { addDays } from '../src/domain/streak.js';

const ok = (date) => ({ date, abstinent: true });
const run = (n, start = '2026-01-01') => Array.from({ length: n }, (_, i) => ok(addDays(start, i)));

test('catalog: days 1-14, 16, 18, 20, 23, 26, 29, then the yearly pattern; ids unique', () => {
  assert.deepEqual(FIRST_MONTH_DAY_MILESTONES, [1,2,3,4,5,6,7,8,9,10,11,12,13,14,16,18,20,23,26,29]);
  const items = catalog();
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  const months = items.filter((i) => i.kind === 'months').map((i) => i.n);
  assert.deepEqual(months.slice(0, 10), [1, 3, 6, 9, 12, 13, 15, 18, 21, 24]);
  assert.equal(months.length, CATALOG_YEARS * 5);
  // every year closes with a year-end milestone
  assert.deepEqual(items.filter((i) => i.yearEnd).map((i) => i.n), Array.from({ length: CATALOG_YEARS }, (_, k) => 12 * (k + 1)));
  // 3 in the first half of a year, 2 in the second
  for (let year = 0; year < CATALOG_YEARS; year += 1) {
    const inYear = months.filter((m) => m > 12 * year && m <= 12 * (year + 1)).map((m) => m - 12 * year);
    assert.equal(inYear.filter((m) => m <= 6).length, 3);
    assert.equal(inYear.filter((m) => m > 6).length, 2);
  }
});

test('addMonths clamps to the end of shorter months and crosses years', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-12-08', 1), '2027-01-08');
  assert.equal(addMonths('2026-12-08', 12), '2027-12-08');
  assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  assert.throws(() => addMonths('2026-02-30', 1), RangeError);
});

test('day milestones count confirmed days only', () => {
  // 14 days Jan 1-14; on Jan 15 all of them are closed
  const result = evaluate({ checkins: run(14), relapses: [], unlockedIds: [], today: '2026-01-15' });
  assert.equal(result.confirmedDays, 14);
  assert.deepEqual(result.earned.filter((id) => id.startsWith('days-')).length, 14);
  assert.deepEqual(result.next.days, { id: 'days-16', n: 16, remaining: 2 });
});

test('a day cannot earn a milestone before it is over (MRD 4.2a)', () => {
  // the 14th is still open on Jan 14: only 13 closed days count and days-14 is not earned
  const during = evaluate({ checkins: run(14), relapses: [], unlockedIds: [], today: '2026-01-14' });
  assert.equal(during.confirmedDays, 13);
  assert.ok(!during.earned.includes('days-14'));
  assert.deepEqual(during.next.days, { id: 'days-14', n: 14, remaining: 1 });
  // the same record counts the morning after
  const after = evaluate({ checkins: run(14), relapses: [], unlockedIds: [], today: '2026-01-15' });
  assert.ok(after.earned.includes('days-14'));
  // a first day confirmed "today" earns nothing yet
  const first = evaluate({ checkins: [ok('2026-01-01')], relapses: [], unlockedIds: [], today: '2026-01-01' });
  assert.deepEqual(first.earned, []);
});

test('a lapse day does not count, nothing earned is lost, unlocked ids are not reported twice', () => {
  const checkins = [...run(5), { date: '2026-01-06', abstinent: false }, ...run(3, '2026-01-07')];
  const result = evaluate({ checkins, relapses: [], unlockedIds: ['days-1', 'days-2'], today: '2026-01-10' });
  assert.equal(result.confirmedDays, 8);
  assert.ok(result.earned.includes('days-8'));
  assert.ok(!result.earned.includes('days-9'));
  assert.deepEqual(result.newlyEarned.sort(), ['days-3','days-4','days-5','days-6','days-7','days-8'].sort());
});

test('a relapse event removes the day from the confirmed count', () => {
  const result = evaluate({
    checkins: run(3),
    relapses: [{ occurred_at: '2026-01-02T20:00:00+01:00' }],
    unlockedIds: [],
    today: '2026-01-04',
  });
  assert.equal(result.confirmedDays, 2);
});

test('calendar milestone needs a covered period: 90 % of days confirmed (guaranteed progress)', () => {
  // run starts 2026-01-31; one month later is 2026-02-28, a period of 28 days -> 26 confirmed needed
  const make = (confirmedCount) => run(confirmedCount, '2026-01-31');
  const at = (checkins, today) => evaluate({ checkins, relapses: [], unlockedIds: [], today });

  // on 2026-02-27 the 27th is still open, so 27 of the 28 days are closed and confirmed
  const early = at(make(28), '2026-02-27');
  assert.ok(!early.earned.includes('month-1'));
  assert.deepEqual(early.next.months.progress, { confirmed: 27, needed: 26, length: 28 });
  assert.equal(early.next.months.date, '2026-02-28');

  assert.ok(at(make(28), '2026-02-28').earned.includes('month-1')); // every day of the period is closed

  // 26 of 28 confirmed (gaps tolerated) is enough, 25 is not
  const gaps = (missing) => make(28).filter((c) => !missing.includes(c.date));
  assert.ok(at(gaps(['2026-02-03', '2026-02-10']), '2026-02-28').earned.includes('month-1'));
  const blocked = at(gaps(['2026-02-03', '2026-02-10', '2026-02-11']), '2026-02-28');
  assert.ok(!blocked.earned.includes('month-1'));
  assert.deepEqual(blocked.missed, [{ id: 'month-1', months: 1, progress: { confirmed: 25, needed: 26, length: 28 } }]);
  assert.equal(blocked.next.months.id, 'month-3'); // the next reachable one is shown instead

  // a single check-in and then nothing is not progress
  assert.ok(!at([ok('2026-01-31')], '2026-03-15').earned.includes('month-1'));
});

test('a lapse restarts the calendar run; earlier unlocks are kept by the caller', () => {
  // 40 confirmed days, a lapse on day 41, then 10 more confirmed days
  const checkins = [...run(40), { date: '2026-02-10', abstinent: false }, ...run(10, '2026-02-11')];
  const result = evaluate({ checkins, relapses: [], unlockedIds: ['month-1'], today: '2026-02-20' });
  assert.equal(result.runStart, '2026-02-11');
  assert.ok(!result.earned.includes('month-1')); // the new run is only 10 days old
  assert.deepEqual(result.next.months.date, '2026-03-11');

  const later = evaluate({ checkins: [...checkins, ...run(20, '2026-02-21')], relapses: [], unlockedIds: ['month-1'], today: '2026-03-12' });
  assert.ok(later.earned.includes('month-1'));
  assert.deepEqual(later.newlyEarned.filter((id) => id === 'month-1'), []); // already stored, not reported twice
});

test('a relapse event restarts the run like a lapse check-in', () => {
  const result = evaluate({
    checkins: run(45),
    relapses: [{ occurred_at: '2026-01-20T22:00:00+01:00' }],
    unlockedIds: [],
    today: '2026-02-14',
  });
  assert.equal(result.runStart, '2026-01-21');
  assert.ok(!result.earned.includes('month-1'));
});

test('year-long run unlocks the whole first-year pattern', () => {
  const checkins = run(366, '2026-01-31');
  const year = evaluate({ checkins, relapses: [], unlockedIds: [], today: '2027-01-31' });
  assert.ok(['month-1', 'month-3', 'month-6', 'month-9', 'month-12'].every((id) => year.earned.includes(id)));
  assert.ok(!year.earned.includes('month-13'));
});

test('nothing recorded: nothing earned, calendar milestone has no date yet', () => {
  const result = evaluate({ checkins: [], relapses: [], unlockedIds: [], today: '2026-12-08' });
  assert.deepEqual(result.earned, []);
  assert.equal(result.start, null);
  assert.deepEqual(result.next.days, { id: 'days-1', n: 1, remaining: 1 });
  assert.deepEqual(result.next.months, { id: 'month-1', months: 1, date: null, progress: null });
});

test('future records are ignored', () => {
  const result = evaluate({ checkins: [ok('2026-12-09')], relapses: [], unlockedIds: [], today: '2026-12-08' });
  assert.equal(result.confirmedDays, 0);
});

import { cs, pluralMonths, pluralYears } from '../src/i18n/cs.js';

test('Czech texts for milestones: plurals, names and descriptions for every catalog id', () => {
  assert.deepEqual([1, 2, 4, 5, 11, 12].map(pluralMonths), ['1 měsíc', '2 měsíce', '4 měsíce', '5 měsíců', '11 měsíců', '12 měsíců']);
  assert.deepEqual([1, 2, 5, 10].map(pluralYears), ['1 rok', '2 roky', '5 let', '10 let']);
  assert.equal(cs.achievements.name('days-7'), '7. potvrzený den');
  assert.equal(cs.achievements.name('month-1'), '1 měsíc od začátku');
  assert.equal(cs.achievements.name('month-12'), '1 rok od začátku');
  assert.equal(cs.achievements.name('month-24'), '2 roky od začátku');
  assert.equal(cs.achievements.name('month-60'), '5 let od začátku');
  for (const { id } of catalog()) {
    assert.ok(cs.achievements.name(id).length > 0);
    assert.ok(!/undefined|NaN/.test(cs.achievements.description(id)), id);
  }
});
