import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  BUCKET_IDS,
  COPING,
  MIN_N,
  SOFT_CARD_AFTER_MS,
  STALE_AFTER_MS,
  TRIGGERS,
  bucketOfMs,
  buildRetroEpisode,
  closeEpisode,
  copingFromActions,
  cravingStats,
  durationMs,
  elapsedMs,
  episodeProblems,
  expireEpisode,
  isRunning,
  minutesOf,
  runningEpisode,
  staleEpisodes,
  startEpisode,
  withCoping,
  withIntensity,
} from '../src/domain/craving.js';
import { FUEL_MAX, gameState } from '../src/domain/game.js';
import { MS_PER_HOUR as H, toLocalRfc3339 } from '../src/domain/anchor.js';
import { createValidator } from '../src/data/schema-validator.js';
import { assertValid, configureValidator } from '../src/data/validate.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
configureValidator(createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`))));

const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 10, 18, 0, 0);
let counter = 0;
const newId = () => `e${(counter += 1)}`;
const code = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
};
/** A closed live craving that lasted `minutes`, started `agoMin` minutes before NOW. */
function passed(minutes, agoMin, extra = {}) {
  const started = startEpisode({ nowMs: NOW - agoMin * MIN }, { newId });
  return closeEpisode(started, { atMs: NOW - (agoMin - minutes) * MIN, nowMs: NOW, ...extra });
}

// ---------------------------------------------------------------- building

test('startEpisode: one tap makes a running live craving the schema accepts', () => {
  const episode = startEpisode({ nowMs: NOW }, { newId });
  assertValid('craving_episode', episode);
  assert.equal(episode.source, 'live');
  assert.equal(episode.outcome, undefined);
  assert.equal(episode.ended_at, undefined);
  assert.equal(isRunning(episode), true);
  assert.equal(elapsedMs(episode, NOW + 90_000), 90_000);
  assert.equal(elapsedMs(episode, NOW - 5_000), 0, 'never negative');
});

test('startEpisode rejects an invalid or future instant', () => {
  assert.equal(code(() => startEpisode({ nowMs: Number.NaN }, { newId })), 'invalid');
  assert.equal(code(() => startEpisode({ nowMs: 5 }, { newId })), 'invalid');
});

test('the duration is derived, never stored', () => {
  const episode = passed(14, 20);
  assertValid('craving_episode', episode);
  assert.equal(episode.outcome, 'passed');
  assert.equal(durationMs(episode), 14 * MIN);
  assert.equal(Object.keys(episode).some((key) => /duration_(min|ms|s)/.test(key)), false);
  assert.equal(minutesOf(14 * MIN), 14);
  assert.equal(minutesOf(10_000), 1, 'a craving that lasted is at least one minute');
});

test('closeEpisode: end not before the start, not in the future, only running cravings', () => {
  const started = startEpisode({ nowMs: NOW - 10 * MIN }, { newId });
  assert.equal(code(() => closeEpisode(started, { atMs: NOW - 11 * MIN, nowMs: NOW })), 'before_start');
  assert.equal(code(() => closeEpisode(started, { atMs: NOW + 5 * MIN, nowMs: NOW })), 'future');
  assert.equal(code(() => closeEpisode(started, { atMs: Number.NaN, nowMs: NOW })), 'invalid');
  assert.equal(code(() => closeEpisode(started, { atMs: NOW, nowMs: NOW, outcome: 'unknown' })), 'outcome');
  const closed = closeEpisode(started, { atMs: NOW, nowMs: NOW });
  assert.equal(code(() => closeEpisode(closed, { atMs: NOW, nowMs: NOW })), 'not_running');
});

test('closeEpisode "drank" needs the relapse event it points to', () => {
  const started = startEpisode({ nowMs: NOW - 10 * MIN }, { newId });
  assert.equal(code(() => closeEpisode(started, { atMs: NOW, nowMs: NOW, outcome: 'drank' })), 'relapse');
  const drank = closeEpisode(started, { atMs: NOW, nowMs: NOW, outcome: 'drank', relapseEventId: 'r1' });
  assertValid('craving_episode', drank);
  assert.equal(drank.outcome, 'drank');
  assert.equal(drank.relapse_event_id, 'r1');
  assert.equal(durationMs(drank), null, 'only cravings that passed have a duration');
  assert.deepEqual(episodeProblems(drank), []);
});

test('intensity: the highest entered value counts, wrong values are refused', () => {
  let episode = startEpisode({ nowMs: NOW - 5 * MIN }, { newId });
  episode = withIntensity(episode, 3);
  episode = withIntensity(episode, 2);
  assert.equal(episode.peak_intensity, 3);
  assert.equal(withIntensity(episode, null), episode, 'no value, no change');
  const closed = closeEpisode(episode, { atMs: NOW, nowMs: NOW, intensity: 4 });
  assert.equal(closed.peak_intensity, 4);
  for (const bad of [0, 6, 2.5, '3']) assert.equal(code(() => withIntensity(episode, bad)), 'intensity');
});

test('triggers, coping and note: fixed lists, fixed order, no duplicates, 500 characters', () => {
  const started = startEpisode({ nowMs: NOW - 5 * MIN }, { newId });
  const closed = closeEpisode(started, {
    atMs: NOW,
    nowMs: NOW,
    triggers: ['tiredness', 'stress', 'stress'],
    coping: ['distract', 'water'],
    note: '  po práci  ',
  });
  assertValid('craving_episode', closed);
  assert.deepEqual(closed.triggers, ['stress', 'tiredness']);
  assert.deepEqual(closed.coping, ['water', 'distract']);
  assert.equal(closed.note, 'po práci');
  assert.equal(code(() => closeEpisode(started, { atMs: NOW, nowMs: NOW, triggers: ['money'] })), 'triggers');
  assert.equal(code(() => closeEpisode(started, { atMs: NOW, nowMs: NOW, coping: ['pray'] })), 'coping');
  assert.equal(code(() => closeEpisode(started, { atMs: NOW, nowMs: NOW, note: 'x'.repeat(501) })), 'note');
  const empty = closeEpisode(started, { atMs: NOW, nowMs: NOW, triggers: [], coping: [], note: '   ' });
  assert.equal('triggers' in empty || 'coping' in empty || 'note' in empty, false, 'empty extras are not stored');
  assert.ok(TRIGGERS.includes('other') && COPING.includes('move'));
});

test('withCoping switches the extras of the craving screen on and off while it runs', () => {
  let episode = startEpisode({ nowMs: NOW - 5 * MIN }, { newId });
  episode = withCoping(episode, ['move']);
  assert.deepEqual(episode.coping, ['move']);
  episode = withCoping(episode, []);
  assert.equal('coping' in episode, false);
  assertValid('craving_episode', episode);
});

test('copingFromActions: the needs ticked while the craving lasted, in the fixed order', () => {
  const at = (minutes) => toLocalRfc3339(NOW - minutes * MIN, { millis: true });
  const actions = [
    { id: 'a', need: 'rest', occurred_at: at(9) },
    { id: 'b', need: 'water', occurred_at: at(8) },
    { id: 'c', need: 'food', occurred_at: at(40) },
    { id: 'd', need: 'water', occurred_at: at(2) },
  ];
  assert.deepEqual(copingFromActions(actions, NOW - 10 * MIN, NOW), ['water', 'rest']);
  assert.deepEqual(copingFromActions(actions, NOW - 5 * MIN, NOW), ['water']);
  assert.deepEqual(copingFromActions([], NOW - 5 * MIN, NOW), []);
});

// ---------------------------------------------------------------- running, stale

test('runningEpisode finds the newest running live craving only', () => {
  const older = startEpisode({ nowMs: NOW - 30 * MIN }, { newId });
  const newer = startEpisode({ nowMs: NOW - 5 * MIN }, { newId });
  const done = passed(5, 90);
  const retro = buildRetroEpisode({ startedAtMs: NOW - 60 * MIN, bucket: 'le5', nowMs: NOW }, { newId });
  assert.equal(runningEpisode([done, retro]), null);
  assert.equal(runningEpisode([older, done, newer, retro]), newer);
});

test('a craving with no answer for 12 hours becomes "unknown": counted, never passed, no duration', () => {
  const stale = startEpisode({ nowMs: NOW - STALE_AFTER_MS - MIN }, { newId });
  const fresh = startEpisode({ nowMs: NOW - STALE_AFTER_MS + MIN }, { newId });
  assert.deepEqual(staleEpisodes([stale, fresh, passed(5, 30)], NOW), [stale]);
  const unknown = expireEpisode(stale);
  assertValid('craving_episode', unknown);
  assert.equal(unknown.outcome, 'unknown');
  assert.equal(durationMs(unknown), null);
  assert.equal(isRunning(unknown), false);
  assert.deepEqual(episodeProblems(unknown), []);
  assert.equal(SOFT_CARD_AFTER_MS, 60 * MIN);
});

// ---------------------------------------------------------------- retro

test('retro craving: counted, but it has a bucket and no measured duration', () => {
  const retro = buildRetroEpisode({ startedAtMs: NOW - 3 * H, bucket: '15to30', nowMs: NOW, intensity: 2, triggers: ['boredom'] }, { newId });
  assertValid('craving_episode', retro);
  assert.equal(retro.source, 'retro');
  assert.equal(retro.outcome, 'passed');
  assert.equal(retro.duration_bucket, '15to30');
  assert.equal(durationMs(retro), null);
  assert.deepEqual(episodeProblems(retro), []);
  assert.equal(code(() => buildRetroEpisode({ startedAtMs: NOW - H, bucket: '20min', nowMs: NOW }, { newId })), 'bucket');
  assert.equal(code(() => buildRetroEpisode({ startedAtMs: NOW + 10 * MIN, bucket: 'le5', nowMs: NOW }, { newId })), 'future');
  assert.equal(code(() => buildRetroEpisode({ startedAtMs: Number.NaN, bucket: 'le5', nowMs: NOW }, { newId })), 'invalid');
});

test('bucketOfMs puts a measured length into the same buckets as a remembered one', () => {
  assert.equal(bucketOfMs(3 * MIN), 'le5');
  assert.equal(bucketOfMs(5 * MIN), 'le5');
  assert.equal(bucketOfMs(14 * MIN), '5to15');
  assert.equal(bucketOfMs(15 * MIN), '5to15');
  assert.equal(bucketOfMs(16 * MIN), '15to30');
  assert.equal(bucketOfMs(45 * MIN), '30to60');
  assert.equal(bucketOfMs(61 * MIN), 'gt60');
  assert.equal(BUCKET_IDS.length, 5);
});

// ---------------------------------------------------------------- statistics

test('statistics: nothing is shown below its minimum count', () => {
  const few = [passed(10, 100), passed(12, 200), passed(8, 300), passed(20, 400)];
  const stats = cravingStats(few, { nowMs: NOW });
  assert.equal(stats.durations.enough, false);
  assert.equal(stats.durations.n, 4);
  assert.equal('medianMin' in stats.durations, false);
  assert.equal(stats.timeOfDay.enough, false);
  assert.equal(stats.coping.enough, false);
  assert.equal(stats.passedTotal, 4);
});

test('statistics: median, range and histogram of the live cravings that passed', () => {
  const lengths = [3, 9, 14, 22, 40, 75];
  const episodes = lengths.map((length, i) => passed(length, 100 + i * 200));
  const stats = cravingStats(episodes, { nowMs: NOW });
  assert.equal(stats.durations.enough, true);
  assert.equal(stats.durations.n, 6);
  assert.equal(stats.durations.medianMin, Math.round((14 + 22) / 2));
  assert.equal(stats.durations.minMin, 3);
  assert.equal(stats.durations.maxMin, 75);
  assert.deepEqual(Object.fromEntries(stats.durations.histogram.map((b) => [b.id, b.count])), { le5: 1, '5to15': 2, '15to30': 1, '30to60': 1, gt60: 1 });
});

test('statistics: retro, drank, unknown and running cravings never enter the duration numbers', () => {
  const live = [3, 9, 14, 22, 40].map((length, i) => passed(length, 100 + i * 200));
  const retro = buildRetroEpisode({ startedAtMs: NOW - 5 * H, bucket: 'gt60', nowMs: NOW }, { newId });
  const drank = closeEpisode(startEpisode({ nowMs: NOW - 3000 * MIN }, { newId }), { atMs: NOW - 2900 * MIN, nowMs: NOW, outcome: 'drank', relapseEventId: 'r1' });
  const unknown = expireEpisode(startEpisode({ nowMs: NOW - 4000 * MIN }, { newId }));
  const running = startEpisode({ nowMs: NOW - 5 * MIN }, { newId });
  const stats = cravingStats([...live, retro, drank, unknown, running], { nowMs: NOW });
  assert.equal(stats.durations.n, 5);
  assert.equal(stats.durations.maxMin, 40);
  assert.equal(stats.passedTotal, 6, 'retro counts as a craving that passed');
  assert.equal(stats.total, 8, 'a running craving is not counted yet');
});

test('statistics: last 7 and 30 days count every outcome and show no percentages or judgement', () => {
  const day = 24 * 60;
  const episodes = [
    passed(5, 2 * day),
    passed(5, 6 * day),
    passed(5, 20 * day),
    closeEpisode(startEpisode({ nowMs: NOW - 3 * day * MIN }, { newId }), { atMs: NOW - 3 * day * MIN + 20 * MIN, nowMs: NOW, outcome: 'drank', relapseEventId: 'r1' }),
    passed(5, 45 * day),
  ];
  const { recent, weekly } = cravingStats(episodes, { nowMs: NOW });
  assert.deepEqual(recent[0], { days: 7, total: 3, passed: 2, drank: 1, unknown: 0 });
  assert.deepEqual(recent[1], { days: 30, total: 4, passed: 3, drank: 1, unknown: 0 });
  assert.deepEqual(weekly.map((w) => w.count), [0, 1, 0, 3], 'oldest week first; counts only, no better or worse');
  const json = JSON.stringify(cravingStats(episodes, { nowMs: NOW }));
  assert.equal(/percent|rate|better|worse|score|risk|predict/i.test(json), false);
});

test('statistics: triggers are counted most frequent first, coping needs 3 cravings and is not a verdict', () => {
  const withExtras = (triggers, coping, i) => passed(5, 100 + i * 100, { triggers, coping });
  const episodes = [
    withExtras(['stress'], ['water'], 0),
    withExtras(['stress', 'boredom'], ['water', 'distract'], 1),
    withExtras(['boredom', 'stress'], ['water'], 2),
    withExtras([], [], 3),
  ];
  const stats = cravingStats(episodes, { nowMs: NOW });
  assert.deepEqual(stats.triggers.counts, [{ id: 'stress', count: 3 }, { id: 'boredom', count: 2 }]);
  assert.equal(stats.triggers.n, 3);
  assert.equal(stats.coping.enough, true);
  assert.deepEqual(stats.coping.counts[0], { id: 'water', count: 3 });
  assert.equal(MIN_N.coping, 3);
  assert.equal(cravingStats(episodes.slice(0, 2), { nowMs: NOW }).coping.enough, false);
});

test('statistics: time of day needs 10 live cravings', () => {
  const at = (hour, day) => new Date(2026, 11, day, hour, 5).getTime();
  const episodes = [];
  for (let i = 0; i < 10; i += 1) {
    const startMs = at(i < 6 ? 21 : 3, i + 1);
    episodes.push(closeEpisode(startEpisode({ nowMs: startMs }, { newId }), { atMs: startMs + 5 * MIN, nowMs: NOW }));
  }
  const stats = cravingStats(episodes, { nowMs: NOW });
  assert.equal(stats.timeOfDay.enough, true);
  assert.deepEqual(Object.fromEntries(stats.timeOfDay.bands.map((b) => [b.id, b.count])), { night: 4, morning: 0, afternoon: 0, evening: 6 });
  assert.equal(cravingStats(episodes.slice(0, 9), { nowMs: NOW }).timeOfDay.enough, false);
});

// ---------------------------------------------------------------- game link

const ANCHOR = Date.UTC(2026, 11, 9, 20, 0, 0); // 22 h before NOW: hourly mode, window 18-24 h
const gameAt = (cravings, extra = {}) => gameState({ anchorMs: ANCHOR, nowMs: NOW, cravings, ...extra });

test('game: a running craving is reported and changes nothing else', () => {
  const none = gameAt([]);
  const active = gameAt([startEpisode({ nowMs: NOW - 12 * MIN }, { newId })]);
  assert.equal(active.craving.state, 'active');
  assert.equal(active.craving.elapsedMs, 12 * MIN);
  assert.equal(active.fuel, none.fuel);
  assert.equal(active.scale, none.scale);
  assert.equal(none.craving.state, 'none');
});

test('game: a craving that passed fills the SIXTH slot, together with the feeling, never beyond FUEL_MAX', () => {
  const needs = ['water', 'food', 'breath', 'rest', 'connection'].map((need, i) => ({ id: `a${i}`, need, occurred_at: toLocalRfc3339(NOW - (10 - i) * MIN) }));
  const moment = { id: 'm1', occurred_at: toLocalRfc3339(NOW - 5 * MIN) };
  const craving = passed(9, 30);

  assert.equal(gameAt([], { careActions: [] }).fuel, 0);
  assert.equal(gameAt([craving]).fuel, 1, 'a passed craving is one unit');
  assert.equal(gameAt([craving, passed(4, 60)]).fuel, 1, 'two cravings are still one unit in a window');
  assert.equal(gameAt([], { moments: [moment] }).fuel, 1);
  assert.equal(gameAt([craving], { moments: [moment] }).fuel, 1, 'feeling and craving share one slot');
  assert.equal(gameAt([craving], { careActions: needs }).fuel, FUEL_MAX);
  assert.equal(gameAt([craving], { careActions: needs, moments: [moment] }).fuel, FUEL_MAX);
  assert.equal(gameAt([], { careActions: needs }).fuel, 5);
});

test('game: only a craving of the current window fills the slot; counters never reset', () => {
  const oldOne = passed(9, 20 * 60); // 20 h ago, before the current 18-24 h window
  const state = gameAt([oldOne]);
  assert.equal(state.craving.passedInWindow, false);
  assert.equal(state.fuel, 0);
  assert.equal(state.passedTotal, 1);
  assert.equal(state.passedInRun, 1);
  assert.deepEqual(state.lastPassed, { endedAtMs: NOW - (20 * 60 - 9) * MIN, durationMs: 9 * MIN });
});

test('game: counters, retro cravings, drank and unknown', () => {
  const before = passed(9, 30 * 60); // 30 h ago, before the anchor: still counted in total, not in this run
  const early = passed(9, 50 * 60);
  const retro = buildRetroEpisode({ startedAtMs: NOW - 2 * H, bucket: '5to15', nowMs: NOW }, { newId });
  const drank = closeEpisode(startEpisode({ nowMs: NOW - 40 * MIN }, { newId }), { atMs: NOW - 30 * MIN, nowMs: NOW, outcome: 'drank', relapseEventId: 'r1' });
  const unknown = expireEpisode(startEpisode({ nowMs: NOW - 15 * H }, { newId }));
  const state = gameAt([before, early, retro, drank, unknown]);
  assert.equal(state.passedTotal, 3, 'drank and unknown are not "passed"');
  assert.equal(state.passedInRun, 1, 'only the remembered one started after the anchor');
  assert.equal(state.craving.passedInWindow, true, 'the remembered craving started in the window');
  assert.equal(state.lastPassed.durationMs, 9 * MIN, 'a remembered craving has no measured length');
  assert.equal(state.lastPassed.endedAtMs, NOW - (30 * 60 - 9) * MIN);
});

test('game: without an anchor there is no game, but the counter still exists', () => {
  const state = gameState({ anchorMs: null, nowMs: NOW, cravings: [passed(9, 30)] });
  assert.equal(state.mode, 'none');
  assert.equal(state.fuel, 0);
  assert.equal(state.passedTotal, 1);
  assert.equal(state.passedInRun, 0);
});

test('game: the craving fields hold no score, streak, risk or prediction', () => {
  const state = gameAt([passed(9, 30), startEpisode({ nowMs: NOW - MIN }, { newId })]);
  const keys = JSON.stringify(Object.keys(state.craving).concat(['passedTotal', 'passedInRun', 'lastPassed']));
  assert.equal(/streak|score|risk|predict|points|level/i.test(keys), false);
});
