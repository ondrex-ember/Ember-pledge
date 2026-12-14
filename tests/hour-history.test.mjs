import test from 'node:test';
import assert from 'node:assert/strict';

import { hourHistory } from '../src/domain/hour-history.js';
import { buildMoment } from '../src/domain/body-hours.js';
import { buildRelapseEvent, profileWithAbstinenceStart } from '../src/domain/today.js';
import { MS_PER_HOUR as H, instantOf } from '../src/domain/anchor.js';
import { cs } from '../src/i18n/cs.js';

const start = '2026-12-08T22:00:00+01:00';
const A = instantOf(start);
const profile = { abstinence_started_at: start };
const ids = () => { let n = 0; return { newId: () => `id${(n += 1)}` }; };

test('current run lists chapters reached (first 48 h only) and its moments, newest first', () => {
  const moments = [
    { id: 'a', occurred_at: '2026-12-09T03:00:00+01:00', mood: 2 },
    { id: 'b', occurred_at: '2026-12-09T08:00:00+01:00', notes: 'ranní' },
  ];
  const h = hourHistory({ profile, relapses: [], moments, nowMs: A + 60 * H });
  assert.deepEqual(h.current.chapters.map((c) => c.id), ['embers', 'storm', 'night', 'peak', 'turn']);
  assert.deepEqual(h.current.moments.map((m) => m.id), ['b', 'a']);
  assert.equal(h.earlier.length, 0);
  assert.equal(h.loose.length, 0);
});

test('a slip ends the earlier run, keeps its moments with it and restarts the chapters', () => {
  const relapses = [{ id: 'r', occurred_at: '2026-12-09T02:00:00+01:00' }];
  const moments = [
    { id: 'old', occurred_at: '2026-12-09T00:30:00+01:00', mood: 3 },
    { id: 'new', occurred_at: '2026-12-09T05:00:00+01:00', mood: 1 },
  ];
  const nowMs = Date.parse('2026-12-09T09:00:00+01:00');
  const h = hourHistory({ profile, relapses, moments, nowMs });
  assert.equal(h.earlier.length, 1);
  assert.equal(h.earlier[0].hours, 4);
  assert.equal(h.earlier[0].moments, 1);
  assert.deepEqual(h.current.moments.map((m) => m.id), ['new']);
  assert.deepEqual(h.current.chapters.map((c) => c.id), ['embers', 'storm']);
  assert.equal(h.current.hours, 7);
});

test('moments before any run are kept as loose; no anchor means no current run', () => {
  const h = hourHistory({ profile: null, relapses: [], moments: [{ id: 'x', occurred_at: start }], nowMs: A + H });
  assert.equal(h.current, null);
  assert.equal(h.loose.length, 1);
});

test('buildRelapseEvent: backdated slip is accepted, future rejected, earlier than anchor warns first', () => {
  const nowMs = A + 12 * H;
  const ok = buildRelapseEvent({ atMs: nowMs - 3 * H, nowMs, anchorMs: A, note: ' noc ' }, ids());
  assert.match(ok.event.occurred_at, /^2026-12-09T/);
  assert.equal(ok.event.notes, 'noc');
  assert.throws(() => buildRelapseEvent({ atMs: nowMs + 5 * H, nowMs }, ids()), { code: 'future' });
  assert.throws(() => buildRelapseEvent({ atMs: NaN, nowMs }, ids()), { code: 'invalid' });
  assert.deepEqual(buildRelapseEvent({ atMs: A - H, nowMs, anchorMs: A }, ids()), { warning: 'before_anchor' });
  assert.ok(buildRelapseEvent({ atMs: A - H, nowMs, anchorMs: A, confirmedBeforeAnchor: true }, ids()).event);
});

test('profileWithAbstinenceStart keeps the rest of the profile and refuses the future', () => {
  const nowMs = A + H;
  const next = profileWithAbstinenceStart({ age: 40 }, A, nowMs);
  assert.equal(next.age, 40);
  assert.equal(instantOf(next.abstinence_started_at), A);
  assert.throws(() => profileWithAbstinenceStart({}, nowMs + 9 * H, nowMs), { code: 'future' });
});

test('buildMoment needs content, validates ranges and never writes empty fields', () => {
  const nowMs = A + 5 * H;
  assert.throws(() => buildMoment({ atMs: nowMs, nowMs }, ids()), { code: 'empty' });
  assert.throws(() => buildMoment({ atMs: nowMs, nowMs, mood: 9 }, ids()), { code: 'mood' });
  assert.throws(() => buildMoment({ atMs: nowMs, nowMs, symptoms: [{ name: 'třes', severity: 0 }] }, ids()), { code: 'severity' });
  assert.throws(() => buildMoment({ atMs: nowMs + 3 * H, nowMs, mood: 3 }, ids()), { code: 'future' });
  const m = buildMoment({ atMs: nowMs, nowMs, mood: 2, symptoms: [{ name: ' ', severity: 3 }, { name: 'třes', severity: 3 }], notes: '  ' }, ids());
  assert.deepEqual(Object.keys(m).sort(), ['id', 'mood', 'occurred_at', 'symptoms']);
  assert.deepEqual(m.symptoms, [{ name: 'třes', severity: 3 }]);
});

test('hourly texts carry no percentages or measured values', () => {
  const all = JSON.stringify(cs.body.hours);
  assert.ok(!all.includes('%'));
  assert.ok(!/\d+\s*(mmHg|kPa|‰)/.test(all));
});
