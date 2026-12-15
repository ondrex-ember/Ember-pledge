import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildDrinks, totalPortions } from '../src/domain/drinks.js';
import { buildDayRelapseEvent, buildRelapseEvent } from '../src/domain/today.js';
import { createValidator } from '../src/data/schema-validator.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const validator = createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`)));
const valid = (kind, value) => validator(kind, value).ok;
const ids = () => ({ newId: () => 'ev-1' });

const catalog = [
  { id: 'd1', name: 'Ležáček', type: 'beer', abv_percent: 4.8, volume_ml: 500, price: 30 },
  { id: 'd2', name: 'Víno', type: 'wine', abv_percent: 12, volume_ml: 200, price: 60 },
];

test('catalogue drink: name, volume and strength are stored as a copy', () => {
  const [drink] = buildDrinks([{ drink_id: 'd1', count: '3' }], { catalog });
  assert.deepEqual(drink, { drink_id: 'd1', name: 'Ležáček', count: 3, volume_ml: 500, abv_percent: 4.8 });
  // a later edit of the catalogue does not touch the stored copy
  catalog[0] = { ...catalog[0], name: 'Jiné jméno' };
  assert.equal(drink.name, 'Ležáček');
  catalog[0] = { ...catalog[0], name: 'Ležáček' };
});

test('custom drink: free text, optional volume and strength, decimal comma accepted', () => {
  const drinks = buildDrinks(
    [
      { name: '  Slivovice doma ', count: '0,5', volume_ml: '50', abv_percent: '52,5' },
      { name: 'Něco na oslavě', count: 2 },
    ],
    { catalog }
  );
  assert.deepEqual(drinks, [
    { name: 'Slivovice doma', count: 0.5, volume_ml: 50, abv_percent: 52.5 },
    { name: 'Něco na oslavě', count: 2 },
  ]);
  assert.equal(totalPortions(drinks), 2.5);
});

test('empty rows are skipped, nothing is invented for them', () => {
  assert.deepEqual(buildDrinks([{ drink_id: '', name: '', count: '' }, {}], { catalog }), []);
  assert.deepEqual(buildDrinks(undefined), []);
  assert.equal(totalPortions([]), 0);
  assert.equal(totalPortions(undefined), 0);
});

test('invalid rows are rejected with a code', () => {
  const code = (row) => { try { buildDrinks([row], { catalog }); } catch (e) { return e.code; } return 'none'; };
  assert.equal(code({ drink_id: 'd1' }), 'count'); // a drink without a count
  assert.equal(code({ drink_id: 'd1', count: 0 }), 'count');
  assert.equal(code({ drink_id: 'd1', count: -1 }), 'count');
  assert.equal(code({ drink_id: 'd1', count: 'abc' }), 'count');
  assert.equal(code({ drink_id: 'd1', count: 1001 }), 'count');
  assert.equal(code({ drink_id: 'gone', count: 1 }), 'unknown_drink');
  assert.equal(code({ name: '   ', count: 1, volume_ml: 100 }), 'name');
  assert.equal(code({ name: 'x'.repeat(61), count: 1 }), 'name');
  assert.equal(code({ name: 'x', count: 1, volume_ml: 0 }), 'volume');
  assert.equal(code({ name: 'x', count: 1, volume_ml: 'q' }), 'volume');
  assert.equal(code({ name: 'x', count: 1, abv_percent: 101 }), 'abv');
  assert.equal(code({ name: 'x', count: 1, abv_percent: -1 }), 'abv');
});

test('relapse event with drinks validates against the schema; without drinks it is unchanged', () => {
  const nowMs = Date.parse('2026-12-09T08:00:00+01:00');
  const drinks = buildDrinks([{ drink_id: 'd2', count: 2 }, { name: 'Shot', count: 1 }], { catalog });
  const { event } = buildRelapseEvent({ atMs: nowMs - 3_600_000, nowMs, drinks, note: 'párty' }, ids());
  assert.equal(event.drinks.length, 2);
  assert.ok(valid('relapse_event', event));

  const plain = buildRelapseEvent({ atMs: nowMs - 3_600_000, nowMs }, ids()).event;
  assert.equal('drinks' in plain, false);
  assert.ok(valid('relapse_event', plain));
});

test('schema: drinks need a name and a positive count, nothing else is allowed', () => {
  const base = { id: 'e', occurred_at: '2026-12-08T22:00:00+01:00' };
  assert.ok(valid('relapse_event', { ...base, drinks: [] }));
  assert.ok(valid('relapse_event', { ...base, drinks: [{ name: 'Pivo', count: 0.5 }] }));
  assert.ok(!valid('relapse_event', { ...base, drinks: [{ name: 'Pivo' }] }));
  assert.ok(!valid('relapse_event', { ...base, drinks: [{ count: 1 }] }));
  assert.ok(!valid('relapse_event', { ...base, drinks: [{ name: 'Pivo', count: 0 }] }));
  assert.ok(!valid('relapse_event', { ...base, drinks: [{ name: '', count: 1 }] }));
  assert.ok(!valid('relapse_event', { ...base, drinks: [{ name: 'Pivo', count: 1, abv_percent: 120 }] }));
  assert.ok(!valid('relapse_event', { ...base, drinks: [{ name: 'Pivo', count: 1, price: 30 }] }));
});

test('buildDayRelapseEvent: a drink last night, reported this morning', () => {
  const date = '2026-12-08'; // yesterday
  const nowMs = new Date(2026, 11, 9, 8, 0).getTime();
  const { event } = buildDayRelapseEvent({ date, time: '23:10', nowMs, drinks: [{ name: 'Pivo', count: 3 }] }, ids());
  assert.match(event.occurred_at, /^2026-12-08T23:10:00[+-]\d{2}:\d{2}$/); // lands on yesterday's local date
  assert.ok(valid('relapse_event', event));

  for (const time of ['', '9:10', '24:00', '12:60', 'ráno', undefined]) {
    assert.throws(() => buildDayRelapseEvent({ date, time, nowMs }, ids()), { code: 'invalid' }, String(time));
  }
  // an earlier time than the running series start warns first, as the slip form does
  const anchorMs = new Date(2026, 11, 9, 7, 0).getTime();
  assert.deepEqual(buildDayRelapseEvent({ date, time: '21:00', nowMs, anchorMs }, ids()), { warning: 'before_anchor' });
  assert.ok(buildDayRelapseEvent({ date, time: '21:00', nowMs, anchorMs, confirmedBeforeAnchor: true }, ids()).event);
});
