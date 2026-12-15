import test from 'node:test';
import assert from 'node:assert/strict';

import { morningReview, profileWithAbstinenceStart } from '../src/domain/today.js';
import { runDayOf } from '../src/domain/risk.js';
import { summarize } from '../src/domain/streak.js';

const ok = (date) => ({ id: date, date, abstinent: true, mood: null, symptoms: [] });
const slip = (date) => ({ id: date, date, abstinent: false, mood: null, symptoms: [] });
const review = (input) => morningReview({ checkins: [], relapses: [], profile: null, ...input });

const TODAY = '2026-12-09';

test('nothing to ask before anything was recorded or a series was started', () => {
  assert.equal(review({ today: TODAY }), null);
  // the first record is today: yesterday is not part of the user's story yet
  assert.equal(review({ checkins: [slip(TODAY)], today: TODAY }), null);
  assert.equal(review({ relapses: [{ id: 'r', occurred_at: '2026-12-09T01:00:00+01:00' }], today: TODAY }), null);
  const started = profileWithAbstinenceStart(null, new Date(2026, 11, 9, 14, 0).getTime(), new Date(2026, 11, 9, 14, 0).getTime());
  assert.equal(review({ profile: started, today: TODAY }), null);
});

test('the day after the first record yesterday is asked about, unanswered', () => {
  const started = profileWithAbstinenceStart(null, new Date(2026, 11, 8, 14, 0).getTime(), new Date(2026, 11, 8, 14, 0).getTime());
  const result = review({ profile: started, today: TODAY });
  assert.deepEqual(result, {
    date: '2026-12-08', status: 'unrecorded', checkin: null, hasRelapse: false, portions: 0, olderUnrecorded: 0,
  });
});

test('yesterday states: confirmed, lapse from a check-in, lapse from a night event with drinks', () => {
  const confirmed = review({ checkins: [ok('2026-12-07'), ok('2026-12-08')], today: TODAY });
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(confirmed.checkin.date, '2026-12-08');

  const lapse = review({ checkins: [ok('2026-12-07'), slip('2026-12-08')], today: TODAY });
  assert.equal(lapse.status, 'lapse');
  assert.equal(lapse.hasRelapse, false);

  const relapses = [
    { id: 'a', occurred_at: '2026-12-08T21:30:00+01:00', drinks: [{ name: 'Pivo', count: 3 }, { name: 'Shot', count: 0.5 }] },
    { id: 'b', occurred_at: '2026-12-08T23:20:00+01:00', drinks: [{ name: 'Pivo', count: 1 }] },
    { id: 'c', occurred_at: '2026-12-09T01:10:00+01:00', drinks: [{ name: 'Pivo', count: 9 }] }, // today, not yesterday
  ];
  const night = review({ checkins: [ok('2026-12-07'), ok('2026-12-08')], relapses, today: TODAY });
  assert.equal(night.status, 'lapse'); // the event beats an abstinent check-in
  assert.equal(night.hasRelapse, true);
  assert.equal(night.portions, 4.5);
});

test('older unrecorded days are counted from the first record, never before it', () => {
  const result = review({ checkins: [ok('2026-12-01'), ok('2026-12-02'), ok('2026-12-06')], today: TODAY });
  // Dec 3, 4, 5 are closed days without a record; Dec 7 and 8 too, but yesterday (8) is the card itself
  assert.equal(result.status, 'unrecorded');
  assert.equal(result.olderUnrecorded, 4); // Dec 3, 4, 5, 7
  assert.equal(review({ checkins: [ok('2026-12-07')], today: TODAY }).olderUnrecorded, 0);
});

test('risk day does not wait for a confirmed day after a lapse (the questionnaire stays available in the first days)', () => {
  // drink yesterday evening, nothing confirmed yet: today is day 1 of the run
  const relapses = [{ id: 'r', occurred_at: '2026-12-08T22:00:00+01:00' }];
  assert.equal(runDayOf({ checkins: [], relapses, today: TODAY }), 1);
  assert.equal(runDayOf({ checkins: [], relapses, today: '2026-12-11' }), 3);
  // a drink today: the run has not begun
  assert.equal(runDayOf({ checkins: [], relapses: [{ id: 'r', occurred_at: '2026-12-09T01:00:00+01:00' }], today: TODAY }), null);
  // never anything recorded
  assert.equal(runDayOf({ checkins: [], relapses: [], today: TODAY }), null);
});

test('end to end: the user\'s scenario, hour by hour of the calendar', () => {
  const sum = (checkins, relapses, today) => summarize({ checkins, relapses, relapseMode: 'reset_streak', today });
  // Mon 20:00 a series is started. Nothing can be confirmed yet.
  assert.equal(sum([], [], '2026-12-07').streak.days, 0);
  // Tue morning: Monday was abstinent -> confirmed, the series begins.
  const tue = sum([ok('2026-12-07')], [], '2026-12-08');
  assert.deepEqual([tue.confirmedDays, tue.streak.days, tue.todayStatus], [1, 1, 'open']);
  // Tue 23:50 a drink; Tue stays unconfirmed (it is a lapse), Mon stays confirmed.
  const night = sum([ok('2026-12-07')], [{ occurred_at: '2026-12-08T23:50:00+01:00' }], '2026-12-08');
  assert.deepEqual([night.confirmedDays, night.todayStatus], [1, 'lapse']);
  // Wed morning, the user also says Tuesday was abstinent (it was not): the event wins.
  const wed = sum([ok('2026-12-07'), ok('2026-12-08')], [{ occurred_at: '2026-12-08T23:50:00+01:00' }], '2026-12-09');
  assert.equal(wed.confirmedDays, 1);
  assert.equal(wed.latestLapse.start, '2026-12-08');
});
