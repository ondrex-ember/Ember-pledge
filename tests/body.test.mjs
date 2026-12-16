import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AVATAR_TIERS, EVIDENCE_LEVELS, REFERENCES, STAGES, SYSTEM_IDS, avatarTierFor, bodyOverview, milestoneDaysOf, nextAvatarTier, stageFor,
} from '../src/domain/body.js';
import { cs } from '../src/i18n/cs.js';

test('every system starts at day 0 and stages are strictly ascending', () => {
  assert.deepEqual(Object.keys(STAGES), [...SYSTEM_IDS]);
  for (const id of SYSTEM_IDS) {
    const stages = STAGES[id];
    assert.equal(stages[0].from, 0, id);
    for (let i = 1; i < stages.length; i += 1) assert.ok(stages[i].from > stages[i - 1].from, `${id}[${i}]`);
    assert.equal(new Set(stages.map((s) => s.id)).size, stages.length, `${id} ids unique`);
  }
});

test('stageFor picks the last stage whose threshold has passed', () => {
  assert.equal(stageFor('liver', 0).id, 'start');
  assert.equal(stageFor('liver', 29).id, 'start');
  assert.equal(stageFor('liver', 30).id, 'month1');
  assert.equal(stageFor('liver', 364).id, 'months3');
  assert.equal(stageFor('liver', 365).id, 'year1');
  assert.equal(stageFor('gut', 18).id, 'start');
  assert.equal(stageFor('gut', 19).id, 'weeks3');
  assert.equal(stageFor('brain', 220).id, 'months7');
  assert.equal(stageFor('sleep', 4000).id, 'year1');
  assert.equal(stageFor('heart', -5).id, 'start');
  assert.equal(stageFor('heart', Number.NaN).id, 'start');
  assert.throws(() => stageFor('kidney', 1), RangeError);
});

test('evidence levels and references are well formed', () => {
  for (const [key, ref] of Object.entries(REFERENCES)) {
    assert.match(ref.doi, /^10\.\d{4,9}\/\S+$/, key);
    assert.equal(typeof ref.fullText, 'boolean', key);
    assert.ok(ref.citation.length > 5, key);
  }
  for (const id of SYSTEM_IDS) {
    for (const stage of STAGES[id]) {
      assert.ok(EVIDENCE_LEVELS.includes(stage.evidence), `${id}.${stage.id}`);
      for (const ref of stage.refs) assert.ok(REFERENCES[ref], `${id}.${stage.id} -> ${ref}`);
      // A stage that claims anything beyond common knowledge must cite something, or say it is unverified.
      if (stage.evidence === 'limited' || stage.evidence === 'mixed') assert.ok(stage.refs.length > 0, `${id}.${stage.id}`);
    }
  }
});

test('every stage has Czech text; texts carry no numeric claims about the body', () => {
  for (const id of SYSTEM_IDS) {
    const texts = cs.body.systems[id].stages;
    assert.deepEqual(Object.keys(texts).sort(), STAGES[id].map((s) => s.id).sort(), id);
    for (const stage of STAGES[id]) {
      const entry = texts[stage.id];
      assert.ok(entry.label && entry.text, `${id}.${stage.id}`);
      for (const value of [entry.label, entry.text, entry.caveat ?? '']) {
        assert.ok(!value.includes('%'), `${id}.${stage.id} contains a percentage`);
        assert.ok(!/\d+\s*(mmHg|kPa|‰)/.test(value), `${id}.${stage.id} contains a measured value`);
      }
    }
  }
  for (const paragraph of cs.body.disclaimer) assert.ok(paragraph.length > 20);
  assert.ok(cs.body.disclaimer.some((p) => p.includes('155')), 'safety paragraph names the emergency number');
});

test('milestoneDaysOf reads days-N and month-N ids and ignores everything else', () => {
  assert.equal(milestoneDaysOf([]), 0);
  assert.equal(milestoneDaysOf(undefined), 0);
  assert.equal(milestoneDaysOf(['days-1', 'days-7', 'days-14']), 14);
  assert.equal(milestoneDaysOf(['days-29', 'month-1']), 30);
  assert.equal(milestoneDaysOf(['month-12', 'days-100']), 360);
  assert.equal(milestoneDaysOf(['weird', 'days-x', 'month-']), 0);
});

test('avatar tiers follow the highest milestone and never go down when milestones are added', () => {
  assert.deepEqual(AVATAR_TIERS.map((t) => t.id), ['spark', 'ember', 'flame', 'steady', 'bright', 'beacon']);
  assert.equal(avatarTierFor(0).id, 'spark');
  assert.equal(avatarTierFor(1).id, 'ember');
  assert.equal(avatarTierFor(6).id, 'ember');
  assert.equal(avatarTierFor(7).id, 'flame');
  assert.equal(avatarTierFor(30).id, 'steady');
  assert.equal(avatarTierFor(90).id, 'bright');
  assert.equal(avatarTierFor(365).id, 'beacon');
  let previous = -1;
  for (let n = 0; n < 800; n += 1) {
    const index = AVATAR_TIERS.findIndex((t) => t.id === avatarTierFor(n).id);
    assert.ok(index >= previous);
    previous = index;
  }
  for (const tier of AVATAR_TIERS) assert.ok(cs.body.avatar.tiers[tier.id].name, tier.id);
});

test('the avatar depends on milestones, the body stages on the current streak', () => {
  // After a reset the streak is short, but the unlocked milestones (and the flame) are kept.
  const overview = bodyOverview({ streakDays: 3, unlockedIds: ['days-1', 'days-7', 'days-14', 'days-29', 'month-1'] });
  assert.equal(overview.avatar.id, 'steady');
  assert.ok(overview.systems.every((s) => s.stage.from === 0));
  assert.deepEqual(overview.systems.map((s) => s.id), [...SYSTEM_IDS]);
});

test('days since the anchor lift the flame in the daily phase, milestones keep it up', () => {
  assert.equal(bodyOverview({ streakDays: 2, unlockedIds: [], elapsedDays: 2 }).avatar.id, 'ember');
  assert.equal(bodyOverview({ streakDays: 7, unlockedIds: [], elapsedDays: 7 }).avatar.id, 'flame');
  assert.equal(bodyOverview({ streakDays: 3, unlockedIds: ['days-14'], elapsedDays: 3 }).avatar.id, 'flame');
  assert.equal(bodyOverview({ streakDays: 3, unlockedIds: [], elapsedDays: 0 }).avatar.id, 'spark');
  assert.equal(bodyOverview({ streakDays: 3, unlockedIds: [], elapsedDays: Number.NaN }).avatar.id, 'spark');
  const o = bodyOverview({ streakDays: 3, unlockedIds: ['days-7'], elapsedDays: 3 });
  assert.equal(o.effectiveDays, 7);
  assert.equal(o.milestoneDays, 7);
});

test('next upgrade counts the days still to go and ends at the top tier', () => {
  assert.deepEqual(nextAvatarTier(2), { id: 'flame', from: 7, inDays: 5 });
  assert.deepEqual(nextAvatarTier(7), { id: 'steady', from: 30, inDays: 23 });
  assert.deepEqual(nextAvatarTier(364), { id: 'beacon', from: 365, inDays: 1 });
  assert.equal(nextAvatarTier(365), null);
  assert.equal(nextAvatarTier(-3).id, 'ember');
});
