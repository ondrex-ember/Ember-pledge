import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FLAME_SCALE_END,
  FLAME_SCALE_START,
  FUEL_MAX_STEPS,
  HOURLY_PHASE_HOURS,
  HOUR_CHAPTERS,
  SAFETY_STRIP_UNTIL_HOURS,
  chapterAt,
  currentMood,
  flameScale,
  hourCells,
  hourlyState,
  reachedChapters,
  safetyStripActive,
  sinceParts,
  sparkCount,
  splitDuration,
} from '../src/domain/body-hours.js';
import { MS_PER_HOUR as H } from '../src/domain/anchor.js';
import { REFERENCES } from '../src/domain/body.js';
import { cs } from '../src/i18n/cs.js';

const A = Date.parse('2026-12-08T22:00:00+01:00');

test('chapters tile 0-48 h without gaps or overlaps', () => {
  assert.equal(HOUR_CHAPTERS[0].from, 0);
  for (let i = 1; i < HOUR_CHAPTERS.length; i += 1) assert.equal(HOUR_CHAPTERS[i].from, HOUR_CHAPTERS[i - 1].to);
  assert.equal(HOUR_CHAPTERS.at(-1).to, HOURLY_PHASE_HOURS);
});

test('every chapter has texts, evidence, existing references', () => {
  for (const chapter of HOUR_CHAPTERS) {
    const text = cs.body.hours.chapters[chapter.id];
    assert.ok(text?.name && text.lead && text.text, chapter.id);
    for (const ref of chapter.refs) assert.ok(REFERENCES[ref], `${chapter.id}: ${ref}`);
  }
});

test('chapterAt: boundaries belong to the later chapter, 48 h is daily mode', () => {
  assert.equal(chapterAt(0).id, 'embers');
  assert.equal(chapterAt(5.99).id, 'embers');
  assert.equal(chapterAt(6).id, 'storm');
  assert.equal(chapterAt(23.999).id, 'night');
  assert.equal(chapterAt(24).id, 'peak');
  assert.equal(chapterAt(47.99).id, 'turn');
  assert.equal(chapterAt(48), null);
  assert.equal(chapterAt(-3).id, 'embers');
  assert.equal(chapterAt(NaN).id, 'embers');
});

test('no anchor -> mode none', () => {
  assert.deepEqual(hourlyState({ anchorMs: null, nowMs: A }), { mode: 'none', safetyStrip: false });
});

test('hourly state: chapter, progress, countdown and next chapter', () => {
  const s = hourlyState({ anchorMs: A, nowMs: A + 9 * H });
  assert.equal(s.mode, 'hours');
  assert.equal(s.chapter.id, 'storm');
  assert.equal(s.index, 1);
  assert.equal(s.chapterProgress, 0.5);
  assert.equal(s.msToNext, 3 * H);
  assert.equal(s.nextId, 'night');
  assert.equal(s.overallProgress, 9 / 48);
  assert.equal(s.safetyStrip, true);
});

test('last hourly chapter counts down to daily mode', () => {
  const s = hourlyState({ anchorMs: A, nowMs: A + 40 * H });
  assert.equal(s.chapter.id, 'turn');
  assert.equal(s.nextId, 'daily');
  assert.equal(s.msToNext, 8 * H);
});

test('from 48 h the state is daily and the safety strip lasts until 72 h', () => {
  const at48 = hourlyState({ anchorMs: A, nowMs: A + 48 * H });
  assert.equal(at48.mode, 'days');
  assert.equal(at48.days, 2);
  assert.equal(at48.safetyStrip, true);
  assert.equal(hourlyState({ anchorMs: A, nowMs: A + 71.9 * H }).safetyStrip, true);
  const at72 = hourlyState({ anchorMs: A, nowMs: A + 72 * H });
  assert.equal(at72.safetyStrip, false);
  assert.equal(at72.days, 3);
  assert.equal(SAFETY_STRIP_UNTIL_HOURS, 72);
  assert.equal(safetyStripActive(-1), false);
});

test('a slip reported later restarts the chapters from the slip time', () => {
  const slip = A + 4 * H; // happened at 02:00, now it is 09:00 next morning
  const now = A + 11 * H;
  const before = hourlyState({ anchorMs: A, nowMs: now });
  const after = hourlyState({ anchorMs: slip, nowMs: now });
  assert.equal(before.chapter.id, 'storm');
  assert.equal(after.chapter.id, 'storm'); // 7 h since the slip
  assert.equal(after.wholeHours, 7);
  assert.equal(after.msToNext, 5 * H);
});

test('reachedChapters is derived: always matches the anchor, also retroactively', () => {
  const reached = reachedChapters({ anchorMs: A, nowMs: A + 30 * H });
  assert.deepEqual(reached.map((c) => c.id), ['embers', 'storm', 'night', 'peak']);
  assert.equal(reached[2].atMs, A + 12 * H);
  assert.equal(reachedChapters({ anchorMs: A, nowMs: A + 100 * H }).length, HOUR_CHAPTERS.length);
});

test('splitDuration rounds minutes up', () => {
  assert.deepEqual(splitDuration(3 * H + 20 * 60_000), { hours: 3, minutes: 20 });
  assert.deepEqual(splitDuration(1), { hours: 0, minutes: 1 });
  assert.deepEqual(splitDuration(-5), { hours: 0, minutes: 0 });
});

test('flameScale: grows continuously from start to end and never shrinks', () => {
  assert.equal(flameScale(0), FLAME_SCALE_START);
  assert.equal(flameScale(48), FLAME_SCALE_END);
  let previous = -1;
  for (let minutes = 0; minutes <= 48 * 60; minutes += 10) {
    const value = flameScale(minutes / 60);
    assert.ok(value >= previous, `shrank at ${minutes} min`);
    previous = value;
  }
  // inside one chapter the size still changes (the old tiers did not)
  assert.ok(flameScale(18) > flameScale(13));
  assert.ok(flameScale(33) > flameScale(26));
});

test('flameScale: out-of-range and bad input are clamped, fuel adds a capped bonus', () => {
  assert.equal(flameScale(-5), FLAME_SCALE_START);
  assert.equal(flameScale(NaN), FLAME_SCALE_START);
  assert.equal(flameScale(200), FLAME_SCALE_END);
  assert.ok(flameScale(10, 2) > flameScale(10, 0));
  assert.equal(flameScale(10, 99), flameScale(10, FUEL_MAX_STEPS));
  assert.equal(flameScale(10, -3), flameScale(10, 0));
  assert.equal(flameScale(10, 1.5), flameScale(10, 0));
});

test('sparkCount: one more spark every 8 h, at most 6', () => {
  assert.equal(sparkCount(0), 0);
  assert.equal(sparkCount(7.99), 0);
  assert.equal(sparkCount(8), 1);
  assert.equal(sparkCount(32.5), 4);
  assert.equal(sparkCount(48), 6);
  assert.equal(sparkCount(500), 6);
});

test('hourCells: 48 cells, whole hours done, one current, the rest todo', () => {
  const cells = hourCells(32.5);
  assert.equal(cells.length, 48);
  assert.equal(cells.filter((c) => c.state === 'done').length, 32);
  assert.equal(cells.filter((c) => c.state === 'current').length, 1);
  assert.equal(cells[32].state, 'current');
  assert.equal(cells.filter((c) => c.state === 'todo').length, 15);
  assert.ok(hourCells(0).every((c, i) => c.state === (i === 0 ? 'current' : 'todo')));
  assert.ok(hourCells(48).every((c) => c.state === 'done'));
  assert.equal(hourCells(NaN)[0].state, 'current');
});

test('hourCells: chapterStart marks the first cell of every chapter but the first', () => {
  const starts = hourCells(10).filter((c) => c.chapterStart).map((c) => c.index);
  assert.deepEqual(starts, [6, 12, 24, 36]);
  assert.deepEqual(starts, HOUR_CHAPTERS.slice(1).map((c) => c.from));
});

test('currentMood: newest mood of the current run, older runs and bad data ignored', () => {
  const anchor = Date.parse('2026-12-08T22:00:00+01:00');
  const at = (hours) => new Date(anchor + hours * H).toISOString();
  assert.equal(currentMood([], anchor), null);
  assert.equal(currentMood(undefined, anchor), null);
  const moments = [
    { occurred_at: at(-5), mood: 1 },
    { occurred_at: at(2), mood: 2 },
    { occurred_at: at(9), mood: 4 },
    { occurred_at: at(12), notes: 'bez nálady' },
    { occurred_at: at(13), mood: 9 },
    { occurred_at: 'nonsense', mood: 5 },
  ];
  assert.equal(currentMood(moments, anchor), 4);
  assert.equal(currentMood(moments.slice(0, 1), anchor), null);
});

test('sinceParts: whole days and whole hours, never a fraction, never negative', () => {
  assert.deepEqual(sinceParts({ anchorMs: A, nowMs: A }), { days: 0, hours: 0 });
  assert.deepEqual(sinceParts({ anchorMs: A, nowMs: A + 59 * 60_000 }), { days: 0, hours: 0 });
  assert.deepEqual(sinceParts({ anchorMs: A, nowMs: A + 23 * H + 59 * 60_000 }), { days: 0, hours: 23 });
  assert.deepEqual(sinceParts({ anchorMs: A, nowMs: A + 24 * H }), { days: 1, hours: 0 });
  assert.deepEqual(sinceParts({ anchorMs: A, nowMs: A + (30 * 24 + 8) * H + 25 * 60_000 }), { days: 30, hours: 8 });
  assert.deepEqual(sinceParts({ anchorMs: A, nowMs: A - 5 * H }), { days: 0, hours: 0 }, 'a clock before the anchor never gives negative numbers');
});
