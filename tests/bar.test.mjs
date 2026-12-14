import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  MONEY_WINDOW_DAYS, PRESET_DRINKS, WINDOWS, buildDrink, buildLogEntry, currencyOf, dailySeries,
  localTimestamp, moneyWindowRange, presetDrinks, totalsFor, windowRange,
} from '../src/domain/bar.js';
import { localDateFromTimestamp } from '../src/domain/streak.js';
import { createValidator } from '../src/data/schema-validator.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const validator = createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`)));
const valid = (kind, value) => validator(kind, value).ok;
let counter = 0;
const newId = () => `id-${(counter += 1)}`;
const TODAY = '2026-12-08'; // a Tuesday

test('preset drinks and built drinks are schema-valid', () => {
  for (const drink of presetDrinks(newId)) assert.ok(valid('bar_drink', drink), drink.name);
  assert.equal(PRESET_DRINKS.length, 4);
  const built = buildDrink({ name: ' Pivo ', type: 'beer', abv_percent: '4,8', volume_ml: '500', price: '32,5' }, { newId });
  assert.deepEqual(built, { id: built.id, name: 'Pivo', type: 'beer', abv_percent: 4.8, volume_ml: 500, price: 32.5 });
  assert.ok(valid('bar_drink', built));
  const edited = buildDrink({ ...built, name: 'Pivo 2' }, { existing: built, newId: () => assert.fail('keeps id') });
  assert.equal(edited.id, built.id);
});

test('buildDrink rejects values the schema would refuse', () => {
  const ok = { name: 'x', type: 'beer', abv_percent: 5, volume_ml: 500, price: 10 };
  for (const bad of [
    { name: '   ' }, { name: 'x'.repeat(61) }, { type: 'water' }, { abv_percent: -1 }, { abv_percent: 101 },
    { abv_percent: 'abc' }, { volume_ml: 0 }, { volume_ml: '' }, { price: -0.01 },
  ]) {
    assert.throws(() => buildDrink({ ...ok, ...bad }, { newId }), RangeError, JSON.stringify(bad));
  }
  assert.doesNotThrow(() => buildDrink({ ...ok, price: 0, abv_percent: 0 }, { newId }));
});

test('currency falls back to CZK unless a valid ISO code is stored', () => {
  assert.equal(currencyOf(null), 'CZK');
  assert.equal(currencyOf({ settings: {} }), 'CZK');
  assert.equal(currencyOf({ settings: { currency: 'EUR' } }), 'EUR');
  assert.equal(currencyOf({ settings: { currency: 'eur' } }), 'CZK');
});

test('log entry: derived values come from the core, schema-valid, timestamp keeps the local date', () => {
  const drink = { id: 'd1', name: 'Pivo', type: 'beer', abv_percent: 5, volume_ml: 500, price: 30 };
  const now = new Date(2026, 11, 8, 23, 59, 30);
  const entry = buildLogEntry({ drink, now, newId });
  assert.ok(valid('bar_consumption', entry));
  assert.equal(entry.drink_id, 'd1');
  assert.equal(entry.count, 1);
  assert.equal(entry.money_saved, 30);
  assert.ok(Math.abs(entry.grams_alcohol_virtual - (500 * 0.05 * 0.789)) < 1e-9);
  assert.equal(localDateFromTimestamp(entry.timestamp), '2026-12-08');
});

test('localTimestamp carries the device offset so the date does not move with the time zone', () => {
  const original = process.env.TZ;
  try {
    for (const tz of ['Europe/Prague', 'America/New_York', 'Asia/Kolkata', 'Pacific/Kiritimati']) {
      process.env.TZ = tz;
      const now = new Date(2026, 11, 8, 23, 30, 5);
      const stamp = localTimestamp(now);
      assert.match(stamp, /^2026-12-08T23:30:05[+-]\d{2}:\d{2}$/, tz);
      assert.equal(new Date(stamp).getTime(), now.getTime(), tz); // same instant
    }
    process.env.TZ = 'Asia/Kolkata';
    assert.ok(localTimestamp(new Date(2026, 5, 1, 12)).endsWith('+05:30'));
  } finally {
    process.env.TZ = original;
  }
  assert.throws(() => localTimestamp('now'), RangeError);
});

test('window ranges for a Tuesday: week starts on Monday', () => {
  assert.deepEqual(windowRange('today', TODAY), { from: '2026-12-08', to: '2026-12-08' });
  assert.deepEqual(windowRange('yesterday', TODAY), { from: '2026-12-07', to: '2026-12-07' });
  assert.deepEqual(windowRange('last7', TODAY), { from: '2026-12-02', to: '2026-12-08' });
  assert.deepEqual(windowRange('last30', TODAY), { from: '2026-11-09', to: '2026-12-08' });
  assert.deepEqual(windowRange('lastWeek', TODAY), { from: '2026-11-30', to: '2026-12-06' });
  assert.deepEqual(windowRange('lastMonth', TODAY), { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(windowRange('lastYear', TODAY), { from: '2025-01-01', to: '2025-12-31' });
  assert.deepEqual(windowRange('last3Months', TODAY), { from: '2026-09-09', to: '2026-12-08' });
  assert.deepEqual(windowRange('last365', TODAY), { from: '2025-12-09', to: '2026-12-08' });
  assert.equal(windowRange('total', TODAY), null);
  assert.throws(() => windowRange('decade', TODAY), RangeError);
  assert.equal(WINDOWS.length, 10);
  assert.deepEqual(MONEY_WINDOW_DAYS, [3, 7, 14, 30, 365]);
});

test('window edges: Monday today, January 1, leap day, month rollover', () => {
  assert.deepEqual(windowRange('lastWeek', '2026-12-07'), { from: '2026-11-30', to: '2026-12-06' }); // Monday
  assert.deepEqual(windowRange('lastWeek', '2026-12-13'), { from: '2026-11-30', to: '2026-12-06' }); // Sunday
  assert.deepEqual(windowRange('lastMonth', '2027-01-01'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(windowRange('lastMonth', '2028-03-15'), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(windowRange('lastYear', '2027-01-01'), { from: '2026-01-01', to: '2026-12-31' });
  assert.deepEqual(windowRange('last3Months', '2026-05-31'), { from: '2026-03-01', to: '2026-05-31' });
});

function entry(date, count = 1, grams = 10, money = 30) {
  return { id: newId(), timestamp: `${date}T20:00:00+01:00`, drink_id: 'd', count, grams_alcohol_virtual: grams, money_saved: money };
}

test('totals per window, boundaries inclusive, future entries ignored', () => {
  const log = [
    entry('2026-12-08', 2, 20, 60), entry('2026-12-07'), entry('2026-12-02'), entry('2026-12-01'),
    entry('2026-11-30'), entry('2025-06-01'), entry('2026-12-20'),
  ];
  assert.deepEqual(totalsFor(log, windowRange('today', TODAY), TODAY), { portions: 2, grams: 20, money: 60 });
  assert.equal(totalsFor(log, windowRange('yesterday', TODAY), TODAY).portions, 1);
  assert.equal(totalsFor(log, windowRange('last7', TODAY), TODAY).portions, 4); // 12-02 is the first day
  assert.equal(totalsFor(log, windowRange('lastWeek', TODAY), TODAY).portions, 3); // 11-30, 12-01, 12-02
  assert.equal(totalsFor(log, windowRange('lastYear', TODAY), TODAY).portions, 1);
  assert.equal(totalsFor(log, null, TODAY).portions, 7); // the 12-20 one is ignored
  assert.deepEqual(totalsFor([], null, TODAY), { portions: 0, grams: 0, money: 0 });
  assert.deepEqual(moneyWindowRange(3, TODAY), { from: '2026-12-06', to: '2026-12-08' });
  assert.throws(() => moneyWindowRange(0, TODAY), RangeError);
});

test('daily series is oldest first and includes empty days', () => {
  const series = dailySeries([entry('2026-12-08', 3), entry('2026-12-05')], TODAY, 7);
  assert.equal(series.length, 7);
  assert.equal(series[0].date, '2026-12-02');
  assert.equal(series.at(-1).date, '2026-12-08');
  assert.deepEqual(series.map((d) => d.portions), [0, 0, 0, 1, 0, 0, 3]);
});
