import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDays,
  daysBetween,
  isClosedDay,
  localDateFromTimestamp,
  statusByDay,
  summarize,
} from '../src/domain/streak.js';

const ok = (date) => ({ date, abstinent: true });
const slip = (date) => ({ date, abstinent: false });
const relapse = (occurred_at) => ({ occurred_at });

function run(checkins, { relapses = [], mode = 'reset_streak', today }) {
  return summarize({ checkins, relapses, relapseMode: mode, today });
}

// Mon 2026-11-30 .. Fri 2026-12-04
const MON = '2026-11-30', TUE = '2026-12-01', WED = '2026-12-02', THU = '2026-12-03', FRI = '2026-12-04', SAT = '2026-12-05';

test('date helpers', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(daysBetween('2026-12-01', '2026-12-04'), 3);
  assert.equal(daysBetween('2026-12-04', '2026-12-01'), -3);
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.throws(() => addDays('2026-02-30', 1), RangeError);
  assert.throws(() => addDays('2026-2-3', 1), RangeError);
});

test('local date of a timestamp', () => {
  // numeric offset: the date as written is the user's wall-clock date, on any device
  for (const tz of ['Europe/Prague', 'America/New_York', 'Pacific/Kiritimati']) {
    process.env.TZ = tz;
    assert.equal(localDateFromTimestamp('2026-12-01T23:30:00+01:00'), '2026-12-01', tz);
    assert.equal(localDateFromTimestamp('2026-12-01T00:30:00-05:00'), '2026-12-01', tz);
  }
  // "Z" has no location: converted with the device time zone
  process.env.TZ = 'Europe/Prague';
  assert.equal(localDateFromTimestamp('2026-12-01T23:30:00Z'), '2026-12-02');
  process.env.TZ = 'America/New_York';
  assert.equal(localDateFromTimestamp('2026-12-01T23:30:00Z'), '2026-12-01');
  assert.equal(localDateFromTimestamp('2026-12-01T02:00:00.5Z'), '2026-11-30');
  assert.throws(() => localDateFromTimestamp('2026-12-01'), RangeError);
  assert.throws(() => localDateFromTimestamp('2026-12-01T10:00:00'), RangeError);
});

test('nothing recorded', () => {
  const result = run([], { today: MON });
  assert.equal(result.confirmedDays, 0);
  assert.equal(result.streak.days, 0);
  assert.equal(result.todayStatus, 'open'); // today is never "unrecorded": it is not over yet
  assert.equal(result.latestLapse, null);
});

test('worked example: an unrecorded day does not break the streak (variant A)', () => {
  const checkins = [ok(MON), ok(TUE), ok(THU)]; // Wednesday not entered
  const result = run(checkins, { today: FRI }); // Thursday is closed on Friday
  assert.equal(result.confirmedDays, 3);
  assert.deepEqual(result.streak, {
    days: 4, start: MON, end: THU, confirmed: 3, unrecorded: 1, lapses: 0,
  });
  assert.equal(result.todayStatus, 'open');
});

test('today without a check-in is not counted and is not a lapse', () => {
  const result = run([ok(MON), ok(TUE)], { today: WED });
  assert.equal(result.streak.days, 2);
  assert.equal(result.streak.end, TUE);
  assert.equal(result.todayStatus, 'open');
});

test('a day is confirmed only after it is over: an abstinent check-in dated today is ignored (MRD 4.2a)', () => {
  const early = run([ok(MON), ok(TUE), ok(WED)], { today: WED });
  assert.equal(early.confirmedDays, 2);
  assert.equal(early.streak.end, TUE);
  assert.equal(early.todayStatus, 'open');

  // the very same record counts as soon as the day is closed
  const next = run([ok(MON), ok(TUE), ok(WED)], { today: THU });
  assert.equal(next.confirmedDays, 3);
  assert.deepEqual(next.streak, { days: 3, start: MON, end: WED, confirmed: 3, unrecorded: 0, lapses: 0 });

  // the first day of a series cannot be confirmed on the day itself
  const first = run([ok(MON)], { today: MON });
  assert.equal(first.confirmedDays, 0);
  assert.equal(first.streak.days, 0);
});

test('the night after: a series started in the evening does not count a day that ended with a drink', () => {
  // Monday evening a series is "started" (the check-in cannot be saved yet). At 01:30 on
  // Tuesday a drink is logged. Tuesday morning Monday is confirmed truthfully - and Tuesday,
  // the day of the drink, is a lapse from the first moment.
  const relapses = [relapse('2026-12-01T01:30:00+01:00')];
  const result = run([ok(MON)], { relapses, today: TUE });
  assert.equal(result.todayStatus, 'lapse');
  assert.equal(result.confirmedDays, 1); // Monday
  assert.equal(result.streak.days, 0); // reset_streak: nothing runs after the lapse yet

  // a drink logged for Monday itself (before midnight) means Monday is never confirmed
  const before = run([ok(MON)], { relapses: [relapse('2026-11-30T23:10:00+01:00')], today: TUE });
  assert.equal(before.confirmedDays, 0);
  assert.equal(before.latestLapse.start, MON);
  assert.equal(before.todayStatus, 'open'); // Tuesday has nothing yet
});

test('a lapse today counts at once and is not "open"', () => {
  const slipToday = run([ok(MON), slip(TUE)], { today: TUE });
  assert.equal(slipToday.todayStatus, 'lapse');
  const eventToday = run([ok(MON)], { relapses: [relapse('2026-12-01T21:00:00+01:00')], today: TUE });
  assert.equal(eventToday.todayStatus, 'lapse');
  assert.equal(eventToday.lapseDays, 1);
});

test('statusByDay always reports today, as open unless a lapse is recorded', () => {
  assert.equal(statusByDay({ checkins: [], relapses: [], today: MON }).get(MON), 'open');
  assert.equal(statusByDay({ checkins: [ok(MON)], relapses: [], today: MON }).get(MON), 'open');
  assert.equal(statusByDay({ checkins: [slip(MON)], relapses: [], today: MON }).get(MON), 'lapse');
});

test('isClosedDay: only dates before today', () => {
  assert.equal(isClosedDay(MON, TUE), true);
  assert.equal(isClosedDay(TUE, TUE), false);
  assert.equal(isClosedDay(WED, TUE), false);
  assert.throws(() => isClosedDay('x', TUE), RangeError);
});

test('lapse in reset_streak mode: streak restarts, history is kept', () => {
  const checkins = [ok(MON), ok(TUE), ok(THU), slip(FRI)];
  const result = run(checkins, { today: FRI });
  assert.equal(result.confirmedDays, 3); // never reduced
  assert.equal(result.lapseDays, 1);
  assert.equal(result.streak.days, 0);
  assert.equal(result.todayStatus, 'lapse');
  assert.deepEqual(result.latestLapse, { start: FRI, end: FRI, days: 1, outcome: 'open' });

  const next = run([...checkins, ok(SAT)], { today: '2026-12-06' }); // Saturday is closed on Sunday
  assert.equal(next.confirmedDays, 4);
  assert.deepEqual(next.streak, { days: 1, start: SAT, end: SAT, confirmed: 1, unrecorded: 0, lapses: 0 });
  assert.equal(next.latestLapse.outcome, 'isolated');
});

test('lapse in log_lapse mode: streak keeps going and reports the lapse', () => {
  const checkins = [ok(MON), ok(TUE), ok(THU), slip(FRI)];
  const result = run(checkins, { today: FRI, mode: 'log_lapse' });
  assert.deepEqual(result.streak, {
    days: 5, start: MON, end: FRI, confirmed: 3, unrecorded: 1, lapses: 1,
  });
  assert.equal(result.confirmedDays, 3);
});

test('a relapse event alone makes the day non-abstinent, and beats an abstinent check-in', () => {
  const alone = run([ok(MON), ok(TUE)], { relapses: [relapse('2026-12-02T20:15:00+01:00')], today: WED });
  assert.equal(alone.todayStatus, 'lapse');
  assert.equal(alone.lapseDays, 1);

  const both = run([ok(MON), ok(TUE), ok(WED)], { relapses: [relapse('2026-12-02T20:15:00+01:00')], today: WED });
  assert.equal(both.confirmedDays, 2); // Wednesday is not confirmed
  assert.equal(both.todayStatus, 'lapse');
});

test('lapse outcomes are described neutrally', () => {
  const multi = run([ok(MON), slip(TUE), slip(WED)], { today: WED });
  assert.deepEqual(multi.latestLapse, { start: TUE, end: WED, days: 2, outcome: 'multi_day' });

  const isolated = run([ok(MON), slip(TUE), ok(WED)], { today: THU });
  assert.equal(isolated.latestLapse.outcome, 'isolated');

  const open = run([ok(MON), slip(TUE)], { today: WED }); // next day not recorded (yet)
  assert.equal(open.latestLapse.outcome, 'open');
});

test('records dated after today are ignored', () => {
  const result = run([ok(MON), ok('2026-12-25'), slip('2026-12-30')], {
    relapses: [relapse('2026-12-31T10:00:00+01:00')],
    today: TUE,
  });
  assert.equal(result.confirmedDays, 1);
  assert.equal(result.lapseDays, 0);
});

test('input order does not matter and inputs are not mutated', () => {
  const checkins = [ok(THU), slip(FRI), ok(MON), ok(TUE)];
  const frozen = structuredClone(checkins);
  const a = run(checkins, { today: SAT });
  const b = run([...checkins].reverse(), { today: SAT });
  assert.deepEqual(a, b);
  assert.deepEqual(checkins, frozen);
});

test('invalid input is rejected', () => {
  assert.throws(() => run([], { today: '2026-13-01' }), RangeError);
  assert.throws(() => run([], { today: MON, mode: 'forgive' }), RangeError);
  assert.throws(() => run([{ date: 'x', abstinent: true }], { today: MON }), RangeError);
});

// ---------------------------------------------------------------- randomized check
// A deliberately naive day-by-day simulation, written independently of streak.js.

function reference(records, mode, today) {
  const first = Object.keys(records).sort()[0];
  if (!first) return { days: 0, confirmedDays: 0 };

  let confirmedDays = 0;
  let start = null; // first day of the running streak
  let end = null; // last day that extends it
  let lapsesInside = 0;

  for (let day = first; day <= today; day = addDays(day, 1)) {
    const kind = records[day];
    if (kind === 'confirmed' && day === today) continue; // not over yet: cannot be confirmed
    if (kind === 'confirmed') {
      confirmedDays += 1;
      if (start === null) start = day;
      end = day;
    } else if (kind === 'lapse') {
      if (mode === 'reset_streak') {
        // variant A: the streak is counted from the day after the lapse; it only
        // has length once a confirmed day follows (end === null until then)
        start = addDays(day, 1);
        end = null;
      } else if (start !== null) {
        end = day;
        lapsesInside += 1;
      }
    }
  }
  const days = start === null || end === null ? 0 : daysBetween(start, end) + 1;
  return { days, confirmedDays, start, end, lapsesInside };
}

test('randomized: matches a naive day-by-day reference in both modes', () => {
  let seed = 20261208;
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

  for (let round = 0; round < 3000; round += 1) {
    const length = 1 + Math.floor(random() * 40);
    const first = '2026-11-01';
    const today = addDays(first, length - 1);
    const records = {};
    const checkins = [];
    const relapses = [];

    for (let i = 0; i < length; i += 1) {
      const day = addDays(first, i);
      const roll = random();
      if (roll < 0.45) { records[day] = 'confirmed'; checkins.push(ok(day)); }
      else if (roll < 0.58) { records[day] = 'lapse'; checkins.push(slip(day)); }
      else if (roll < 0.66) { records[day] = 'lapse'; relapses.push(relapse(`${day}T21:00:00+01:00`)); }
      else if (roll < 0.72) { records[day] = 'lapse'; checkins.push(ok(day)); relapses.push(relapse(`${day}T22:00:00+01:00`)); }
      // else: nothing recorded
    }

    for (const mode of ['reset_streak', 'log_lapse']) {
      const expected = reference(records, mode, today);
      const actual = summarize({ checkins, relapses, relapseMode: mode, today });
      const context = `round ${round} ${mode} ${JSON.stringify(records)}`;
      assert.equal(actual.confirmedDays, expected.confirmedDays, context);
      assert.equal(actual.streak.days, expected.days, context);
      if (mode === 'log_lapse' && expected.days > 0) {
        assert.equal(actual.streak.lapses, expected.lapsesInside, context);
      }
      assert.equal(
        actual.streak.days,
        actual.streak.confirmed + actual.streak.unrecorded + actual.streak.lapses,
        context
      );
    }
  }
});
