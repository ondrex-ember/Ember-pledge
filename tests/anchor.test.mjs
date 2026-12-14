import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MS_PER_HOUR,
  anchorOf,
  checkMoment,
  elapsedSince,
  hoursAgo,
  instantOf,
  lastClockTime,
  runsOf,
  toLocalRfc3339,
} from '../src/domain/anchor.js';
import { localDateFromTimestamp } from '../src/domain/streak.js';

const T0 = Date.parse('2026-12-08T22:00:00+01:00');
const H = MS_PER_HOUR;

test('instantOf accepts RFC 3339 date-times only', () => {
  assert.equal(instantOf('2026-12-08T22:00:00+01:00'), T0);
  assert.equal(instantOf('2026-12-08T21:00:00Z'), T0);
  assert.equal(instantOf('2026-12-08'), null);
  assert.equal(instantOf('yesterday'), null);
  assert.equal(instantOf(undefined), null);
});

test('no anchor without a start time or a relapse', () => {
  assert.equal(anchorOf({ profile: null, relapses: [] }), null);
  assert.equal(anchorOf({ profile: {}, relapses: undefined }), null);
});

test('the anchor is the profile start time when there is no relapse', () => {
  const a = anchorOf({ profile: { abstinence_started_at: '2026-12-08T22:00:00+01:00' }, relapses: [] });
  assert.equal(a.ms, T0);
  assert.equal(a.source, 'profile');
});

test('a later relapse moves the anchor; an earlier one does not', () => {
  const profile = { abstinence_started_at: '2026-12-08T22:00:00+01:00' };
  const later = anchorOf({ profile, relapses: [{ id: 'r', occurred_at: '2026-12-09T02:30:00+01:00' }] });
  assert.equal(later.source, 'relapse');
  assert.equal(later.ms, Date.parse('2026-12-09T02:30:00+01:00'));
  const earlier = anchorOf({ profile, relapses: [{ id: 'r', occurred_at: '2026-12-01T10:00:00+01:00' }] });
  assert.equal(earlier.source, 'profile');
});

test('without a start time the latest relapse is the anchor; garbage is ignored', () => {
  const a = anchorOf({
    profile: { abstinence_started_at: 'nonsense' },
    relapses: [
      { id: '1', occurred_at: '2026-12-01T10:00:00+01:00' },
      { id: '2', occurred_at: '2026-12-05T10:00:00+01:00' },
      { id: '3', occurred_at: 'bad' },
    ],
  });
  assert.equal(a.ms, Date.parse('2026-12-05T10:00:00+01:00'));
});

test('elapsed time is exact in milliseconds and never negative', () => {
  const e = elapsedSince(T0, T0 + 25.5 * H);
  assert.equal(e.wholeHours, 25);
  assert.equal(e.days, 1);
  assert.equal(e.hours, 25.5);
  assert.equal(elapsedSince(T0, T0 - 5 * H).ms, 0);
});

test('elapsed hours do not depend on calendar days or DST (instants, not wall-clock)', () => {
  // 2026-03-29 02:00 Prague jumps to 03:00: only 1 real hour between 01:30 and 03:30.
  const a = Date.parse('2026-03-29T01:30:00+01:00');
  const b = Date.parse('2026-03-29T03:30:00+02:00');
  assert.equal(elapsedSince(a, b).hours, 1);
});

test('checkMoment: future is rejected, invalid is rejected, earlier than the anchor warns', () => {
  const now = T0 + 10 * H;
  assert.deepEqual(checkMoment({ atMs: now - H, nowMs: now, anchorMs: T0 }), { ok: true });
  assert.deepEqual(checkMoment({ atMs: now + 5 * H, nowMs: now }), { ok: false, reason: 'future' });
  assert.deepEqual(checkMoment({ atMs: now + 30_000, nowMs: now }), { ok: true });
  assert.deepEqual(checkMoment({ atMs: NaN, nowMs: now }), { ok: false, reason: 'invalid' });
  assert.deepEqual(checkMoment({ atMs: 0, nowMs: now }), { ok: false, reason: 'invalid' });
  assert.deepEqual(checkMoment({ atMs: T0 - H, nowMs: now, anchorMs: T0 }), { ok: true, warning: 'before_anchor' });
});

test('hoursAgo and lastClockTime', () => {
  assert.equal(hoursAgo(T0, 3), T0 - 3 * H);
  const now = new Date(2026, 11, 9, 9, 0, 0).getTime(); // local 09:00
  assert.equal(lastClockTime(now, 2), new Date(2026, 11, 9, 2, 0, 0).getTime());
  assert.equal(lastClockTime(now, 22), new Date(2026, 11, 8, 22, 0, 0).getTime());
});

test('toLocalRfc3339 round-trips and keeps the wall-clock date for the streak', () => {
  const ms = new Date(2026, 11, 9, 0, 40, 0).getTime();
  const text = toLocalRfc3339(ms);
  assert.match(text, /^2026-12-09T00:40:00[+-]\d{2}:\d{2}$/);
  assert.equal(instantOf(text), ms);
  assert.equal(localDateFromTimestamp(text), '2026-12-09');
});

test('runs: profile start, relapses end and start runs, earlier relapses are ignored', () => {
  const profile = { abstinence_started_at: '2026-12-01T10:00:00+01:00' };
  const relapses = [
    { id: 'old', occurred_at: '2026-11-20T10:00:00+01:00' },
    { id: 'slip', occurred_at: '2026-12-05T03:00:00+01:00' },
  ];
  const nowMs = Date.parse('2026-12-09T10:00:00+01:00');
  const runs = runsOf({ profile, relapses, nowMs });
  assert.equal(runs.length, 2);
  assert.equal(runs[0].endMs, Date.parse('2026-12-05T03:00:00+01:00'));
  assert.equal(runs[1].endMs, null);
  assert.equal(runs[1].source, 'relapse');
});

test('runs: a relapse reported later with an earlier time still yields correct runs', () => {
  const profile = { abstinence_started_at: '2026-12-08T22:00:00+01:00' };
  // reported next morning, happened at 02:10 the same night
  const relapses = [{ id: 'slip', occurred_at: '2026-12-09T02:10:00+01:00' }];
  const nowMs = Date.parse('2026-12-09T09:00:00+01:00');
  const runs = runsOf({ profile, relapses, nowMs });
  assert.equal(runs[0].endMs, Date.parse('2026-12-09T02:10:00+01:00'));
  const a = anchorOf({ profile, relapses });
  assert.equal(elapsedSince(a.ms, nowMs).hours, 6.833333333333333);
});

test('runs: nothing in the future and none without data', () => {
  assert.deepEqual(runsOf({ profile: null, relapses: [], nowMs: T0 }), []);
  const runs = runsOf({ profile: { abstinence_started_at: '2030-01-01T00:00:00Z' }, relapses: [], nowMs: T0 });
  assert.deepEqual(runs, []);
});
