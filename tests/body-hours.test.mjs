import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HOURLY_PHASE_HOURS,
  HOUR_CHAPTERS,
  SAFETY_STRIP_UNTIL_HOURS,
  chapterAt,
  hourlyState,
  missionsDone,
  reachedChapters,
  safetyStripActive,
  splitDuration,
  toggleMission,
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

test('every chapter has texts, evidence, existing references and valid missions', () => {
  for (const chapter of HOUR_CHAPTERS) {
    const text = cs.body.hours.chapters[chapter.id];
    assert.ok(text?.name && text.lead && text.text, chapter.id);
    for (const ref of chapter.refs) assert.ok(REFERENCES[ref], `${chapter.id}: ${ref}`);
    for (const mission of chapter.missions) assert.ok(cs.body.hours.missions[mission], mission);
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

test('missions are kept per run and reset when the anchor moves', () => {
  let stored = toggleMission(null, A, 'embers:water');
  stored = toggleMission(stored, A, 'storm:tell');
  assert.deepEqual([...missionsDone(stored, A)].sort(), ['embers:water', 'storm:tell']);
  stored = toggleMission(stored, A, 'embers:water');
  assert.deepEqual([...missionsDone(stored, A)], ['storm:tell']);
  assert.equal(missionsDone(stored, A + H).size, 0);
  assert.deepEqual(toggleMission(stored, A + H, 'embers:eat').done, ['embers:eat']);
});
