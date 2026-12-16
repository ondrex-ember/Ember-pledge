import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  FUEL_MAX,
  NEEDS,
  NEED_WINDOW_HOURS,
  POSES,
  buildCareAction,
  gameState,
  needWindow,
} from '../src/domain/game.js';
import { FLAME_SCALE_START, flameScale } from '../src/domain/body-hours.js';
import { MS_PER_HOUR as H, toLocalRfc3339 } from '../src/domain/anchor.js';
import { createValidator } from '../src/data/schema-validator.js';
import { assertValid, configureValidator } from '../src/data/validate.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
configureValidator(createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`))));

const ANCHOR = Date.UTC(2026, 11, 8, 20, 0, 0);
const at = (hoursAfterAnchor) => ANCHOR + hoursAfterAnchor * H;
const action = (id, need, hours) => ({ id, need, occurred_at: toLocalRfc3339(at(hours)) });
const moment = (id, hours) => ({ id, occurred_at: toLocalRfc3339(at(hours)) });
const stateAt = (hours, careActions = [], moments = []) =>
  gameState({ anchorMs: ANCHOR, nowMs: at(hours), careActions, moments });
const byId = (state) => Object.fromEntries(state.needs.map((need) => [need.id, need]));

test('the five needs, a 6 h window and six units of fuel', () => {
  assert.deepEqual([...NEEDS], ['water', 'food', 'breath', 'rest', 'connection']);
  assert.equal(NEED_WINDOW_HOURS, 6);
  assert.equal(FUEL_MAX, 6);
  assert.deepEqual([...POSES], ['sit', 'refresh', 'rest']);
});

test('without an anchor there is no game yet', () => {
  const state = gameState({ anchorMs: null, nowMs: at(5), careActions: [action('a', 'water', 1)] });
  assert.equal(state.mode, 'none');
  assert.equal(state.window, null);
  assert.deepEqual(state.needs, []);
  assert.equal(state.fuel, 0);
  assert.equal(state.pose, 'sit');
  assert.equal(state.scale, null);
});

test('hourly windows are 6 h slices from the anchor, the last one ends at 48 h', () => {
  const win = (hours) => needWindow({ mode: 'hours', anchorMs: ANCHOR, nowMs: at(hours) });
  assert.deepEqual([win(0).startMs, win(0).endMs], [at(0), at(6)]);
  assert.deepEqual([win(5.99).startMs, win(5.99).endMs], [at(0), at(6)]);
  assert.deepEqual([win(6).startMs, win(6).endMs], [at(6), at(12)]);
  assert.deepEqual([win(37.2).startMs, win(37.2).endMs], [at(36), at(42)]);
  assert.deepEqual([win(47.9).startMs, win(47.9).endMs], [at(42), at(48)]);
  assert.equal(win(10).kind, 'hours');
});

test('the daily window is the local calendar day', () => {
  const now = new Date(2026, 11, 10, 15, 30).getTime();
  const win = needWindow({ mode: 'days', anchorMs: ANCHOR, nowMs: now });
  assert.equal(win.kind, 'day');
  assert.equal(win.startMs, new Date(2026, 11, 10).getTime());
  assert.equal(win.endMs, new Date(2026, 11, 11).getTime());
  const edge = needWindow({ mode: 'days', anchorMs: ANCHOR, nowMs: new Date(2026, 11, 10, 0, 0, 0).getTime() });
  assert.equal(edge.startMs, new Date(2026, 11, 10).getTime());
});

test('a fresh hourly state: five open needs, no fuel, sitting, base flame', () => {
  const state = stateAt(1);
  assert.equal(state.mode, 'hours');
  assert.equal(state.needs.length, 5);
  assert.ok(state.needs.every((need) => need.state === 'open' && need.atMs === null && need.actionIds.length === 0));
  assert.equal(state.feeling.state, 'open');
  assert.equal(state.fuel, 0);
  assert.equal(state.pose, 'sit');
  assert.equal(state.scale, flameScale(1, 0));
  assert.equal(state.chapterId, 'embers');
  assert.equal(state.msToRenewal, 5 * H);
});

test('a need done in this window is done, one from an earlier window is open again', () => {
  const actions = [action('a', 'water', 1), action('b', 'food', 7)];
  const early = byId(stateAt(5, actions));
  assert.equal(early.water.state, 'done');
  assert.equal(early.food.state, 'open');
  const later = byId(stateAt(8, actions));
  assert.equal(later.water.state, 'open'); // renewed, never "failed"
  assert.equal(later.food.state, 'done');
});

test('needs only fill: nothing in the state can be negative or failed', () => {
  for (const hours of [0, 3, 6, 20, 47.9, 60, 500]) {
    const state = stateAt(hours);
    assert.ok(state.needs.every((need) => need.state === 'open' || need.state === 'done'));
    assert.ok(state.fuel >= 0);
  }
});

test('fuel counts done needs and a logged feeling, capped at six', () => {
  const four = [action('a', 'water', 1), action('b', 'food', 1.1), action('c', 'breath', 1.2), action('d', 'rest', 1.3)];
  assert.equal(stateAt(2, four).fuel, 4);
  const five = [...four, action('e', 'connection', 1.4)];
  assert.equal(stateAt(2, five).fuel, 5);
  const state = stateAt(2, five, [moment('m1', 1.5)]);
  assert.equal(state.feeling.state, 'done');
  assert.equal(state.fuel, 6);
  assert.equal(stateAt(2, five, [moment('m1', 1.5), moment('m2', 1.6)]).fuel, FUEL_MAX);
});

test('doing the same need twice does not add fuel', () => {
  const state = stateAt(2, [action('a', 'water', 1), action('b', 'water', 1.5)]);
  assert.equal(state.fuel, 1);
  assert.deepEqual(byId(state).water.actionIds, ['a', 'b']);
});

test('a feeling logged in an earlier window does not light this one', () => {
  assert.equal(stateAt(8, [], [moment('m', 2)]).feeling.state, 'open');
  assert.equal(stateAt(5, [], [moment('m', 2)]).feeling.state, 'done');
});

test('records before the anchor, in the future or malformed are ignored', () => {
  const actions = [
    { id: 'old', need: 'water', occurred_at: toLocalRfc3339(ANCHOR - 3 * H) },
    { id: 'future', need: 'food', occurred_at: toLocalRfc3339(at(4)) },
    { id: 'bad', need: 'rest', occurred_at: 'yesterday' },
    { id: 'unknown', need: 'sleep', occurred_at: toLocalRfc3339(at(1)) },
    null,
  ];
  const state = stateAt(2, actions);
  assert.equal(state.fuel, 0);
  assert.ok(state.needs.every((need) => need.state === 'open'));
});

test('a new run (later anchor) starts with open needs', () => {
  const actions = [action('a', 'water', 1)];
  const state = gameState({ anchorMs: at(3), nowMs: at(4), careActions: actions });
  assert.equal(state.fuel, 0);
});

test('pose follows the newest done need', () => {
  assert.equal(stateAt(3, [action('a', 'water', 1)]).pose, 'refresh');
  assert.equal(stateAt(3, [action('a', 'water', 1), action('b', 'rest', 2)]).pose, 'rest');
  assert.equal(stateAt(3, [action('a', 'rest', 1), action('b', 'connection', 2)]).pose, 'sit');
  assert.equal(stateAt(3, [action('a', 'breath', 1), action('b', 'food', 2)]).pose, 'refresh');
});

test('flame scale is flameScale(hours, fuel) in the hourly mode and absent in days', () => {
  const state = stateAt(33, [action('a', 'water', 31), action('b', 'food', 32)]);
  assert.equal(state.scale, flameScale(33, 2));
  assert.ok(stateAt(0).scale >= FLAME_SCALE_START);
  const days = stateAt(60, [action('a', 'water', 59)]);
  assert.equal(days.mode, 'days');
  assert.equal(days.scale, null);
  assert.equal(days.chapterId, null);
});

test('daily mode: needs count for the local day', () => {
  const anchor = new Date(2026, 11, 1, 18, 0).getTime();
  const now = new Date(2026, 11, 8, 15, 0).getTime();
  const todayMorning = new Date(2026, 11, 8, 8, 0).getTime();
  const yesterday = new Date(2026, 11, 7, 22, 0).getTime();
  const actions = [
    { id: 't', need: 'water', occurred_at: toLocalRfc3339(todayMorning) },
    { id: 'y', need: 'food', occurred_at: toLocalRfc3339(yesterday) },
  ];
  const state = gameState({ anchorMs: anchor, nowMs: now, careActions: actions });
  assert.equal(state.mode, 'days');
  assert.equal(state.window.kind, 'day');
  assert.equal(byId(state).water.state, 'done');
  assert.equal(byId(state).food.state, 'open');
  assert.equal(state.fuel, 1);
  assert.equal(state.msToRenewal, new Date(2026, 11, 9).getTime() - now);
});

test('buildCareAction makes a record the export schema accepts', () => {
  const record = buildCareAction({ need: 'breath', atMs: at(2), nowMs: at(2) }, { newId: () => 'x1' });
  assert.deepEqual(record, { id: 'x1', need: 'breath', occurred_at: toLocalRfc3339(at(2), { millis: true }) });
  assert.match(record.occurred_at, /T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{2}:\d{2}$/);
  assertValid('care_action', record);
});

test('buildCareAction rejects an unknown need, a future time and an invalid time', () => {
  const make = (input) => () => buildCareAction({ nowMs: at(2), ...input }, { newId: () => 'x' });
  assert.throws(make({ need: 'sleep', atMs: at(2) }), { code: 'need' });
  assert.throws(make({ need: 'water', atMs: at(3) }), { code: 'future' });
  assert.throws(make({ need: 'water', atMs: NaN }), { code: 'invalid' });
});

test('pose: the same instant is settled by the order of the needs, and millisecond records keep their order', () => {
  const same = [action('a', 'water', 1), action('b', 'rest', 1)];
  assert.equal(stateAt(3, same).pose, 'rest');
  const water = { id: 'w', need: 'water', occurred_at: toLocalRfc3339(at(1) + 120, { millis: true }) };
  const rest = { id: 'r', need: 'rest', occurred_at: toLocalRfc3339(at(1) + 40, { millis: true }) };
  assert.equal(stateAt(3, [water, rest]).pose, 'refresh');
});
