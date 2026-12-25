import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { MS_PER_HOUR, toLocalRfc3339 } from '../src/domain/anchor.js';
import { avatarTierFor } from '../src/domain/body.js';
import { HOME_META_KEY, buildRunSnapshot } from '../src/ui/run-snapshot.js';

// Build 28 (MRD 12.35): Svět and Pokrok > Tělo read the run through one function. buildRunSnapshot is its pure part.

const root = new URL('..', import.meta.url).pathname;
const NOW = Date.parse('2026-12-18T12:00:00+01:00');
const empty = { checkins: [], relapses: [], unlocked: [], profile: null, moments: [], careActions: [], cravings: [] };
const profileSince = (hoursAgo) => ({ abstinence_started_at: toLocalRfc3339(NOW - hoursAgo * MS_PER_HOUR) });

test('no start time: mode none, no anchor, no systems stage beyond the first, a home of 0 days', () => {
  const snapshot = buildRunSnapshot(empty, { nowMs: NOW });
  assert.equal(snapshot.state.mode, 'none');
  assert.equal(snapshot.anchor, null);
  assert.equal(snapshot.mood, null);
  assert.equal(snapshot.homeDays, 0);
  assert.equal(snapshot.running, null);
  assert.ok(snapshot.overview.systems.length === 5, 'five systems');
  assert.equal(snapshot.tier.id, 'spark');
});

test('under 48 hours: hours mode with a chapter and the safety strip', () => {
  const snapshot = buildRunSnapshot({ ...empty, profile: profileSince(30) }, { nowMs: NOW });
  assert.equal(snapshot.state.mode, 'hours');
  assert.ok(snapshot.state.chapter.id.length > 0);
  assert.equal(snapshot.state.safetyStrip, true);
  assert.equal(snapshot.anchor.source, 'profile');
});

test('48 to 72 hours: days mode, still with the safety strip; later without it', () => {
  const early = buildRunSnapshot({ ...empty, profile: profileSince(60) }, { nowMs: NOW });
  assert.equal(early.state.mode, 'days');
  assert.equal(early.state.safetyStrip, true);
  const later = buildRunSnapshot({ ...empty, profile: profileSince(24 * 10) }, { nowMs: NOW });
  assert.equal(later.state.mode, 'days');
  assert.equal(later.state.days, 10);
  assert.equal(later.state.safetyStrip, false);
  assert.equal(later.homeDays, 10);
});

test('the home never shrinks: the stored best mark wins over a lapse that moved the anchor', () => {
  const snapshot = buildRunSnapshot({ ...empty, profile: profileSince(24 * 2) }, { nowMs: NOW, bestDays: 12 });
  assert.equal(snapshot.state.days, 2);
  assert.equal(snapshot.homeDays, 12);
});

test('the snapshot hands the views the records they redraw from', () => {
  const moments = [{ id: 'm1' }];
  const careActions = [{ id: 'c1' }];
  const snapshot = buildRunSnapshot({ ...empty, moments, careActions }, { nowMs: NOW });
  assert.equal(snapshot.moments, moments);
  assert.equal(snapshot.careActions, careActions);
  assert.equal(snapshot.nowMs, NOW);
});

test('the module reads no DOM and the metadata key of the home mark is unchanged since build 27', () => {
  const source = readFileSync(join(root, 'src/ui/run-snapshot.js'), 'utf8');
  assert.ok(!/\b(document|window|el\()/.test(source.replace(/\/\/.*$/gm, '')), 'no DOM access');
  assert.equal(HOME_META_KEY, 'scene_best_days');
});

test('a relapse always ends the streak, whatever an older profile says; the flame keeps the milestone, the days follow reality (MRD 12.43)', () => {
  // 10 confirmed days (8.-17. 12.), the milestone of day 10 unlocked, then a drink four hours ago
  const checkins = [];
  for (let day = 8; day <= 17; day += 1) {
    checkins.push({ id: `c${day}`, date: `2026-12-${String(day).padStart(2, '0')}`, abstinent: true, mood: null, symptoms: [] });
  }
  const relapses = [{ id: 'r1', occurred_at: toLocalRfc3339(NOW - 4 * MS_PER_HOUR) }];
  const unlocked = [{ id: 'days-10' }];
  const settings = (mode) => ({ relapse_mode: mode, unit_preference: 'metric', warnings: { enabled: false, streak_enabled: false, risk_day_enabled: false, threshold_days: [] } });
  const records = (mode) => ({ ...empty, checkins, relapses, unlocked, profile: { abstinence_started_at: toLocalRfc3339(NOW - 24 * 10 * MS_PER_HOUR), settings: settings(mode) } });

  const legacy = buildRunSnapshot(records('log_lapse'), { nowMs: NOW });
  const current = buildRunSnapshot(records('reset_streak'), { nowMs: NOW });
  assert.deepEqual(legacy.summary, current.summary, 'the stored value changes nothing');
  assert.equal(legacy.summary.streak.days, 0, 'the streak is over');
  assert.equal(legacy.summary.confirmedDays, 10, 'confirmed days are kept');
  assert.equal(legacy.state.mode, 'hours', 'the clock starts again from the drink');
  assert.equal(legacy.anchor.source, 'relapse');
  assert.equal(legacy.tier.id, avatarTierFor(10).id, 'the flame follows the highest milestone');
  assert.notEqual(legacy.tier.id, 'spark');
  assert.deepEqual(legacy.overview.systems, current.overview.systems, 'body stages follow the real streak, not the stored value');
});
