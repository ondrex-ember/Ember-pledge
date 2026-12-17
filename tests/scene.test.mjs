// The home of the first month (MRD 4.6e): catalogue, unlock rule, progress that survives a lapse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cs } from '../src/i18n/cs.js';
import { NEEDS } from '../src/domain/game.js';
import { MS_PER_HOUR } from '../src/domain/anchor.js';
import {
  DEFAULT_MODE, MODES, MODE_VARIANTS, SCENE_FIRST_DAY, SCENE_ITEMS, SCENE_LAST_DAY, SCENE_TOTAL, daysNeeded, sceneDays, sceneState,
} from '../src/domain/scene.js';

const DAY = 24 * MS_PER_HOUR;
const NOW = Date.UTC(2026, 11, 20, 12, 0, 0);

// The owner's plan (DESIGN_medieval_progression.md), day -> id. Guards against silent edits of the catalogue.
const PLAN = {
  2: 'wool_blanket', 3: 'pillow', 4: 'wall_shelf', 5: 'lantern', 6: 'herb_pot', 7: 'wooden_bed', 8: 'firewood_basket', 9: 'ceramic_jug',
  10: 'wooden_chest', 11: 'wool_vest', 12: 'dining_table', 13: 'dried_herbs', 14: 'woven_rug', 15: 'writing_desk',
  16: 'leather_journal', 17: 'iron_kettle', 18: 'second_stool_cup', 19: 'hourglass', 20: 'wool_cloak', 21: 'bookcase',
  22: 'wooden_shutters', 23: 'herb_mortar', 24: 'pottery_shelf', 25: 'fine_coat', 26: 'carved_figurine',
  27: 'wooden_armchair', 28: 'woven_hanging', 29: 'second_plant', 30: 'stone_hearth_platform', 31: 'iron_hearth',
};

test('the catalogue is the owner\'s plan: 30 objects, one per day from 2 to 31', () => {
  assert.equal(SCENE_TOTAL, 30);
  assert.equal(SCENE_FIRST_DAY, 2);
  assert.equal(SCENE_LAST_DAY, 31);
  assert.deepEqual(SCENE_ITEMS.map((entry) => entry.day), Object.keys(PLAN).map(Number));
  for (const entry of SCENE_ITEMS) assert.equal(entry.id, PLAN[entry.day], `day ${entry.day}`);
  assert.equal(new Set(SCENE_ITEMS.map((entry) => entry.id)).size, SCENE_TOTAL, 'ids are unique');
});

test('five objects are unique to the world, the rest are common', () => {
  const unique = SCENE_ITEMS.filter((entry) => entry.kind === 'unique').map((entry) => entry.day);
  assert.deepEqual(unique, [13, 19, 23, 26, 28]);
  assert.ok(SCENE_ITEMS.every((entry) => entry.kind === 'common' || entry.kind === 'unique'));
  // only common objects stand for a function that other worlds share
  assert.ok(SCENE_ITEMS.filter((entry) => entry.slot !== null).every((entry) => entry.kind === 'common'));
});

test('every Czech text exists for every object and no text is left over', () => {
  const ids = SCENE_ITEMS.map((entry) => entry.id).sort();
  assert.deepEqual(Object.keys(cs.scene.items).sort(), ids);
  for (const id of ids) {
    assert.ok(cs.scene.items[id].name.length > 0, id);
    assert.ok(cs.scene.items[id].effect.length > 0, id);
  }
});

test('the five needs, the feeling log and the fuel each have an object that shows them', () => {
  const supported = new Set(SCENE_ITEMS.flatMap((entry) => entry.supports));
  for (const need of NEEDS) assert.ok(supported.has(need), need);
  assert.ok(supported.has('feeling'));
  assert.ok(supported.has('fuel'));
  for (const value of supported) assert.ok([...NEEDS, 'feeling', 'fuel'].includes(value), value);
});

test('worlds: every function has a variant in every world and Medieval matches the catalogue', () => {
  assert.equal(DEFAULT_MODE, 'medieval');
  assert.deepEqual([...MODES], ['medieval', 'survivor', 'tea_house', 'cyberpunk']);
  const slots = new Set(SCENE_ITEMS.map((entry) => entry.slot).filter(Boolean));
  assert.deepEqual([...slots].sort(), Object.keys(MODE_VARIANTS).sort());
  for (const [slot, variants] of Object.entries(MODE_VARIANTS)) {
    assert.deepEqual(Object.keys(variants).sort(), [...MODES].sort(), slot);
    assert.equal(variants.medieval, SCENE_ITEMS.find((entry) => entry.slot === slot).id, slot);
    assert.equal(new Set(Object.values(variants)).size, MODES.length, `${slot}: the worlds differ`);
  }
});

test('day N is there after N-1 completed days: day 2 at 24 hours, day 3 at 48 hours, day 31 after 30 days', () => {
  assert.equal(daysNeeded(2), 1);
  assert.equal(daysNeeded(3), 2);
  assert.equal(daysNeeded(31), 30);
  for (const entry of SCENE_ITEMS) {
    assert.ok(!sceneState({ days: daysNeeded(entry.day) - 1 }).unlocked.includes(entry), `${entry.id} not a day early`);
    assert.ok(sceneState({ days: daysNeeded(entry.day) }).unlocked.includes(entry), `${entry.id} on its day`);
  }
});

test('nothing in the first 24 hours; then one object per day; complete at 30 days', () => {
  const first = sceneState({ days: 0 });
  assert.equal(first.count, 0);
  assert.equal(first.latest, null);
  assert.equal(first.next.id, 'wool_blanket');
  assert.equal(first.inDays, 1);
  assert.equal(first.arrived, false);
  let previous = 0;
  for (let days = 1; days <= 30; days += 1) {
    const state = sceneState({ days });
    assert.equal(state.count, days, `days ${days}`);
    assert.equal(state.count, previous + 1, 'exactly one object a day');
    assert.equal(state.latest.day, days + 1);
    assert.equal(state.arrived, true);
    previous = state.count;
  }
  const done = sceneState({ days: 30 });
  assert.equal(done.complete, true);
  assert.equal(done.next, null);
  assert.equal(done.inDays, null);
  assert.equal(sceneState({ days: 400 }).count, 30, 'later days add nothing more in this plan');
});

test('next object and the days still to go', () => {
  const state = sceneState({ days: 2 });
  assert.equal(state.latest.id, 'pillow');
  assert.equal(state.next.id, 'wall_shelf');
  assert.equal(state.inDays, 1);
  assert.equal(sceneState({ days: 10 }).inDays, 1);
  assert.equal(sceneState({ days: 0 }).inDays, 1);
  assert.equal(sceneState({ days: 1 }).next.id, 'pillow');
});

test('arrived is true only on the day of progress when the latest object came', () => {
  assert.equal(sceneState({ days: 5 }).arrived, true);
  // a jump of several days (e.g. after confirming several days) still shows the newest object as new
  assert.equal(sceneState({ days: 9 }).latest.id, 'wooden_chest');
});

test('bad input is read as zero', () => {
  for (const days of [undefined, null, NaN, -3, Infinity, 'x']) assert.equal(sceneState({ days }).count, 0, String(days));
  assert.equal(sceneState({ days: 2.9 }).count, 2, 'whole days only');
});

test('progress is the highest of the days since the anchor, the confirmed days and the best shown before', () => {
  assert.equal(sceneDays({ anchorMs: null, nowMs: NOW, confirmedDays: 0 }), 0);
  assert.equal(sceneDays({ anchorMs: NOW - 2 * DAY - 1, nowMs: NOW, confirmedDays: 0 }), 2);
  assert.equal(sceneDays({ anchorMs: NOW - 47 * MS_PER_HOUR, nowMs: NOW, confirmedDays: 0 }), 1);
  assert.equal(sceneDays({ anchorMs: NOW - 48 * MS_PER_HOUR, nowMs: NOW, confirmedDays: 0 }), 2, 'day 3 begins at exactly 48 hours');
  assert.equal(sceneDays({ anchorMs: NOW - 3 * DAY, nowMs: NOW, confirmedDays: 1 }), 3);
  assert.equal(sceneDays({ anchorMs: NOW - 1 * DAY, nowMs: NOW, confirmedDays: 7 }), 7);
  assert.equal(sceneDays({ anchorMs: null, nowMs: NOW, confirmedDays: 7 }), 7, 'confirmed days count without an anchor');
  assert.equal(sceneDays({ anchorMs: NOW - 1 * DAY, nowMs: NOW, confirmedDays: 7, bestDays: 12 }), 12, 'the best shown before wins');
  assert.equal(sceneDays({ anchorMs: NOW - 20 * DAY, nowMs: NOW, confirmedDays: 7, bestDays: 12 }), 20);
});

test('a clock set back or a future anchor never gives negative progress', () => {
  assert.equal(sceneDays({ anchorMs: NOW + 5 * DAY, nowMs: NOW, confirmedDays: 0 }), 0);
  assert.equal(sceneDays({ anchorMs: NaN, nowMs: NOW, confirmedDays: 0 }), 0);
  assert.equal(sceneDays({ anchorMs: null, nowMs: NOW, confirmedDays: -4 }), 0);
});

test('days that were never confirmed are not lost at a lapse either: the best shown before stays', () => {
  // 20 days since the anchor and no confirmed day (check-ins were skipped); the view shows 20 and remembers it
  const shown = sceneDays({ anchorMs: NOW - 20 * DAY, nowMs: NOW, confirmedDays: 0, bestDays: 0 });
  assert.equal(shown, 20);
  // a lapse moves the anchor to now: without the remembered value the home would shrink to nothing
  assert.equal(sceneDays({ anchorMs: NOW, nowMs: NOW, confirmedDays: 0, bestDays: 0 }), 0);
  assert.equal(sceneDays({ anchorMs: NOW, nowMs: NOW, confirmedDays: 0, bestDays: shown }), 20);
  assert.equal(sceneState({ days: 20 }).count, 20);
});

test('a lapse takes nothing away and the home keeps growing by one object per confirmed day', () => {
  // 10 confirmed days, then a lapse: the anchor moves to "now", the confirmed days stay
  const before = sceneDays({ anchorMs: NOW - 10 * DAY, nowMs: NOW, confirmedDays: 10 });
  assert.equal(before, 10);
  const lapseAt = NOW;
  const justAfter = sceneDays({ anchorMs: lapseAt, nowMs: lapseAt, confirmedDays: 10 });
  assert.equal(justAfter, 10, 'same home right after the lapse');
  assert.ok(sceneState({ days: justAfter }).count >= sceneState({ days: before }).count);
  // the next days are confirmed one by one in the morning cards
  let last = justAfter;
  for (let confirmed = 11; confirmed <= 14; confirmed += 1) {
    const days = sceneDays({ anchorMs: lapseAt, nowMs: lapseAt + (confirmed - 9) * DAY, confirmedDays: confirmed });
    assert.equal(days, confirmed);
    assert.equal(sceneState({ days }).count, sceneState({ days: last }).count + 1, `one more object at ${confirmed} confirmed days`);
    last = days;
  }
});

test('progress never goes down while days are only added', () => {
  let anchorMs = NOW - 20 * DAY;
  let confirmed = 0;
  let best = 0; // what the view keeps between visits
  for (let step = 0; step < 60; step += 1) {
    const nowMs = NOW + step * 12 * MS_PER_HOUR;
    if (step % 17 === 16) anchorMs = nowMs; // a lapse every now and then
    if (step % 2 === 1) confirmed += 1; // a confirmed day every other half-day step
    const days = sceneDays({ anchorMs, nowMs, confirmedDays: confirmed, bestDays: best });
    assert.ok(days >= best, `step ${step}`);
    best = days;
  }
  assert.ok(best >= 20);
});
