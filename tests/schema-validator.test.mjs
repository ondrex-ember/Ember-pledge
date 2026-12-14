import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createValidator } from '../src/data/schema-validator.js';
import { KINDS } from '../src/data/validate.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const clone = (value) => structuredClone(value);

const schemas = ['profile', 'records', 'bar', 'export'].map((name) => read(`${name}.schema.json`));
const validate = createValidator(schemas);
const sample = read('sample_export.json');

function ok(kind, value) {
  const result = validate(kind, value);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
}
function bad(kind, value, keyword, path) {
  const result = validate(kind, value);
  assert.equal(result.ok, false, `expected ${kind} to be invalid`);
  assert.ok(
    result.errors.some((e) => e.keyword === keyword && (path === undefined || e.path === path)),
    `expected ${keyword} at ${path}, got ${JSON.stringify(result.errors)}`
  );
}

test('sample_export.json is valid as a whole export', () => ok('export', sample));

test('every record of the sample is valid under its own kind', () => {
  ok('profile', sample.profile);
  sample.records.daily_checkins.forEach((v) => ok('daily_checkin', v));
  sample.records.risk_day_questionnaires.forEach((v) => ok('risk_day_questionnaire', v));
  sample.records.relapse_events.forEach((v) => ok('relapse_event', v));
  sample.records.achievements_unlocked.forEach((v) => ok('achievement_unlocked', v));
  sample.bar.drinks.forEach((v) => ok('bar_drink', v));
  sample.bar.consumption_log.forEach((v) => ok('bar_consumption', v));
});

test('every kind in validate.js resolves to a schema', () => {
  for (const kind of KINDS) assert.doesNotThrow(() => validate(kind, {}));
});

test('daily check-in rules', () => {
  const base = sample.records.daily_checkins[0];
  ok('daily_checkin', { ...base, mood: null });

  bad('daily_checkin', { ...base, mood: 6 }, 'maximum', '/mood');
  bad('daily_checkin', { ...base, mood: 0 }, 'minimum', '/mood');
  bad('daily_checkin', { ...base, mood: 2.5 }, 'type', '/mood');
  bad('daily_checkin', { ...base, abstinent: 'yes' }, 'type', '/abstinent');
  bad('daily_checkin', { ...base, date: '2026-02-30' }, 'format', '/date');
  bad('daily_checkin', { ...base, date: '2026-12-8' }, 'format', '/date');
  bad('daily_checkin', { ...base, id: '' }, 'minLength', '/id');
  bad('daily_checkin', { ...base, extra: 1 }, 'false schema', '/extra');
  bad('daily_checkin', { ...base, symptoms: [{ name: 'x', severity: 9 }] }, 'maximum', '/symptoms/0/severity');
  bad('daily_checkin', { ...base, symptoms: [{ name: 'x' }] }, 'required', '/symptoms/0/severity');

  const missing = clone(base);
  delete missing.date;
  bad('daily_checkin', missing, 'required', '/date');
});

test('date-time format', () => {
  const base = { id: 'relapse-1', occurred_at: '2026-12-01T10:00:00Z' }; // sample has no relapses
  ok('relapse_event', base);
  ok('relapse_event', { ...base, occurred_at: '2026-12-01T10:00:00+01:00' });
  ok('relapse_event', { ...base, occurred_at: '2026-12-01T10:00:00.123Z' });
  bad('relapse_event', { ...base, occurred_at: '2026-12-01 10:00:00Z' }, 'format', '/occurred_at');
  bad('relapse_event', { ...base, occurred_at: '2026-12-01T10:00:00' }, 'format', '/occurred_at');
  bad('relapse_event', { ...base, occurred_at: '2026-13-01T10:00:00Z' }, 'format', '/occurred_at');
  bad('relapse_event', { ...base, occurred_at: '2026-12-01T25:00:00Z' }, 'format', '/occurred_at');
});

test('profile: ranges, enums, nullability', () => {
  const profile = sample.profile;
  ok('profile', {});
  bad('profile', { ...profile, age: -1 }, 'minimum', '/age');
  bad('profile', { ...profile, weight_kg: 0 }, 'exclusiveMinimum', '/weight_kg');
  bad('profile', { ...profile, sex: 'robot' }, 'enum', '/sex');
  bad('profile', { ...profile, unknown_field: true }, 'false schema', '/unknown_field');

  const settings = clone(profile);
  settings.settings.relapse_mode = 'forgive';
  bad('profile', settings, 'enum', '/settings/relapse_mode');

  const dup = clone(profile);
  dup.settings.warnings.threshold_days = [7, 7];
  bad('profile', dup, 'uniqueItems', '/settings/warnings/threshold_days');

  const sleep = clone(profile);
  sleep.health_factors.sleep = null;
  bad('profile', sleep, 'type', '/health_factors/sleep'); // MRD 12.19: sleep is not nullable
});

test('bar: unique drinks and virtual totals', () => {
  const drink = sample.bar.drinks[0];
  bad('bar_drink', { ...drink, abv_percent: 120 }, 'maximum', '/abv_percent');
  bad('bar_drink', { ...drink, volume_ml: 0 }, 'exclusiveMinimum', '/volume_ml');
  const document = { drinks: [drink, clone(drink)], consumption_log: [] };
  // the whole bar document is only reachable through an export
  const exported = { ...clone(sample), bar: document };
  bad('export', exported, 'uniqueItems', '/bar/drinks');
});

test('export envelope', () => {
  bad('export', { ...clone(sample), schema_version: '1.0' }, 'pattern', '/schema_version');
  bad('export', { ...clone(sample), checksum: { algorithm: 'md5', value: 'a'.repeat(64) } }, 'const', '/checksum/algorithm');
  bad('export', { ...clone(sample), checksum: { algorithm: 'sha256', value: 'ABC' } }, 'pattern', '/checksum/value');

  const noProfile = clone(sample);
  delete noProfile.profile;
  bad('export', noProfile, 'required', '/profile');

  // $ref into a sibling file is really followed
  const nested = clone(sample);
  nested.records.daily_checkins[0].mood = 99;
  bad('export', nested, 'maximum', '/records/daily_checkins/0/mood');
});

test('errors never contain instance values', () => {
  const secret = 'T0PS3CRET-note';
  const result = validate('daily_checkin', {
    ...sample.records.daily_checkins[0],
    mood: 99,
    notes: 12345,
    [secret]: secret,
  });
  assert.equal(result.ok, false);
  assert.ok(!JSON.stringify(result.errors).includes('12345'));
  assert.ok(!JSON.stringify(result.errors).includes('99'));
});

test('unknown kind throws', () => {
  assert.throws(() => validate('nope', {}), RangeError);
});

test('a schema with an unsupported keyword is rejected at start-up', () => {
  const tampered = clone(schemas);
  tampered[1].properties.daily_checkins.items.properties.mood.multipleOf = 1;
  assert.throws(() => createValidator(tampered), /Unsupported JSON Schema keyword "multipleOf"/);

  const tamperedFormat = clone(schemas);
  tamperedFormat[1].properties.daily_checkins.items.properties.date.format = 'email';
  assert.throws(() => createValidator(tamperedFormat), /Unsupported format/);
});
