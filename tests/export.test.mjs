import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  EXPORT_SCHEMA_VERSION,
  ExportError,
  buildExportFromSnapshot,
  canonicalize,
  computeChecksum,
  parseExport,
  serializeExport,
  sha256Hex,
} from '../src/data/export.js';
import { createValidator } from '../src/data/schema-validator.js';
import { configureValidator } from '../src/data/validate.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const sampleText = read('sample_export.json');
const sample = JSON.parse(sampleText);
const clone = (value) => structuredClone(value);

configureValidator(
  createValidator(['profile', 'records', 'bar', 'export'].map((n) => JSON.parse(read(`${n}.schema.json`))))
);

async function signed(document) {
  const { checksum: _drop, ...rest } = document;
  return { ...rest, checksum: await computeChecksum(rest) };
}

async function rejects(text, code) {
  await assert.rejects(parseExport(text), (error) => {
    assert.ok(error instanceof ExportError, String(error));
    assert.equal(error.code, code, JSON.stringify(error.details));
    return true;
  });
}

// ---------------------------------------------------------------- JCS (RFC 8785)

test('canonicalize: RFC 8785 section 3.2.3 sorting example', () => {
  const input = {
    '€': 'Euro Sign',
    '\r': 'Carriage Return',
    'דּ': 'Hebrew Letter Dalet With Dagesh',
    '1': 'One',
    '😀': 'Emoji: Grinning Face',
    '\u0080': 'Control',
    'ö': 'Latin Small Letter O With Diaeresis',
  };
  // Compare text, not a parsed object: JS enumerates integer-like keys ("1") first.
  const rfcOrder = ['\r', '1', '\u0080', 'ö', '€', '😀', 'דּ'];
  const expected = `{${rfcOrder.map((k) => `${JSON.stringify(k)}:${JSON.stringify(input[k])}`).join(',')}}`;
  assert.equal(canonicalize(input), expected);
});

test('canonicalize: RFC 8785 appendix B number serialization', () => {
  const cases = [
    [9007199254740992, '9007199254740992'],
    [-0, '0'],
    [4.5, '4.5'],
    [0.000001, '0.000001'],
    [1e-7, '1e-7'],
    [1e21, '1e+21'],
    [333333333.33333329, '333333333.3333333'],
    [1.7976931348623157e308, '1.7976931348623157e+308'],
  ];
  for (const [input, expected] of cases) assert.equal(canonicalize(input), expected);
});

test('canonicalize: structure, whitespace, nesting', () => {
  assert.equal(
    canonicalize({ b: [1, { z: null, a: true }], a: 'x\n"y"' }),
    '{"a":"x\\n\\"y\\"","b":[1,{"a":true,"z":null}]}'
  );
  assert.equal(canonicalize([]), '[]');
  assert.equal(canonicalize({}), '{}');
});

test('canonicalize rejects what JSON cannot carry', () => {
  assert.throws(() => canonicalize(NaN), TypeError);
  assert.throws(() => canonicalize(Infinity), TypeError);
  assert.throws(() => canonicalize({ a: undefined }), TypeError);
  assert.throws(() => canonicalize([() => 1]), TypeError);
  assert.throws(() => canonicalize({ d: new Date() }), TypeError);
  assert.throws(() => canonicalize(10n), TypeError);
});

test('sha256Hex known vector', async () => {
  assert.equal(
    await sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

// ---------------------------------------------------------------- parse

test('sample_export.json: checksum is reproduced and the file parses', async () => {
  assert.equal((await computeChecksum(sample)).value, sample.checksum.value);
  const parsed = await parseExport(sampleText);
  assert.equal(parsed.schema_version, '1.0.0');
});

test('formatting and key order do not change the checksum', async () => {
  const compact = JSON.stringify(sample);
  const reversed = JSON.stringify(
    Object.fromEntries(Object.entries(sample).reverse()),
    null,
    4
  );
  await parseExport(compact);
  await parseExport(reversed);
});

test('invalid JSON', async () => {
  await rejects('', 'invalid_json');
  await rejects('{"a":', 'invalid_json');
  await rejects('not json', 'invalid_json');
});

test('unsupported versions are refused before anything else', async () => {
  for (const version of ['2.0.0', '0.9.0', '1.5.1', '1.6.0']) {
    await rejects(JSON.stringify({ ...clone(sample), schema_version: version }), 'unsupported_version');
  }
});

test('schema violations carry paths but no values', async () => {
  const broken = clone(sample);
  broken.records.daily_checkins[0].mood = 99;
  await assert.rejects(parseExport(JSON.stringify(broken)), (error) => {
    assert.equal(error.code, 'schema_invalid');
    assert.ok(error.details.some((d) => d.path === '/records/daily_checkins/0/mood'));
    assert.ok(!JSON.stringify(error.details).includes('99'));
    return true;
  });
  for (const garbage of ['[]', '"x"', '42', 'null', '{}']) await rejects(garbage, 'schema_invalid');
});

test('tampered content is caught by the checksum', async () => {
  const tampered = clone(sample);
  tampered.records.daily_checkins[0].notes = 'edited by hand';
  await rejects(JSON.stringify(tampered), 'checksum_mismatch');

  const wrongChecksum = clone(sample);
  wrongChecksum.checksum.value = '0'.repeat(64);
  await rejects(JSON.stringify(wrongChecksum), 'checksum_mismatch');

  const wrongFormat = clone(sample);
  wrongFormat.checksum.value = 'abc';
  await rejects(JSON.stringify(wrongFormat), 'schema_invalid');
});

test('referential integrity is enforced even when the checksum is valid', async () => {
  const withDuplicateId = clone(sample);
  withDuplicateId.records.daily_checkins.push({
    ...withDuplicateId.records.daily_checkins[0],
    date: '2026-12-06',
  });
  await assert.rejects(parseExport(JSON.stringify(await signed(withDuplicateId))), (error) => {
    assert.equal(error.code, 'integrity');
    assert.deepEqual(error.details.map((d) => d.code), ['duplicate_id']);
    return true;
  });

  const withDuplicateDate = clone(sample);
  withDuplicateDate.records.daily_checkins.push({
    ...withDuplicateDate.records.daily_checkins[0],
    id: 'another-id',
  });
  await assert.rejects(parseExport(JSON.stringify(await signed(withDuplicateDate))), (error) => {
    assert.equal(error.code, 'integrity');
    assert.deepEqual(error.details.map((d) => d.code), ['duplicate_date']);
    return true;
  });

  const orphan = clone(sample);
  orphan.bar.consumption_log[0].drink_id = 'no-such-drink';
  await assert.rejects(parseExport(JSON.stringify(await signed(orphan))), (error) => {
    assert.equal(error.code, 'integrity');
    assert.deepEqual(error.details.map((d) => d.code), ['unknown_drink_id']);
    return true;
  });
});

// ---------------------------------------------------------------- build

test('build -> serialize -> parse round trip', async () => {
  const snapshot = {
    profile: sample.profile,
    records: { ...sample.records, body_moments: [], care_actions: [], craving_episodes: [] },
    bar: sample.bar,
  };
  const built = await buildExportFromSnapshot(snapshot, {
    appVersion: 'test',
    now: new Date('2026-12-08T12:00:00Z'),
  });
  assert.equal(built.schema_version, EXPORT_SCHEMA_VERSION);
  assert.equal(built.exported_at, '2026-12-08T12:00:00.000Z');
  assert.equal(built.app_version, 'test');

  const parsed = await parseExport(serializeExport(built));
  assert.deepEqual(parsed, built);
  assert.deepEqual(
    { profile: parsed.profile, records: parsed.records, bar: parsed.bar },
    snapshot
  );
});

test('an absent profile is exported as an empty object', async () => {
  const empty = {
    profile: null,
    records: {
      daily_checkins: [],
      risk_day_questionnaires: [],
      relapse_events: [],
      achievements_unlocked: [],
    },
    bar: { drinks: [], consumption_log: [] },
  };
  const built = await buildExportFromSnapshot(empty);
  assert.deepEqual(built.profile, {});
  await parseExport(serializeExport(built));
});

test('build refuses data that violates the schema', async () => {
  const snapshot = clone({ profile: sample.profile, records: sample.records, bar: sample.bar });
  snapshot.records.daily_checkins[0].mood = 7;
  await assert.rejects(buildExportFromSnapshot(snapshot), { name: 'ValidationError' });
});

test('an export from the previous minor version (1.0.0) is still accepted', async () => {
  const text = read('sample_export.json');
  assert.equal(JSON.parse(text).schema_version, '1.0.0');
  await parseExport(text);
});

test('an export from the previous minor version (1.1.0) is still accepted', async () => {
  const document = clone(sample);
  document.schema_version = '1.1.0';
  await parseExport(JSON.stringify(await signed(document)));
});

test('a newer minor version than supported is refused', async () => {
  const document = clone(sample);
  document.schema_version = '1.6.0';
  await assert.rejects(parseExport(JSON.stringify(await signed(document))), { code: 'unsupported_version' });
});

test('newly built exports carry the current schema version', async () => {
  const built = await buildExportFromSnapshot({
    profile: null,
    records: { daily_checkins: [], risk_day_questionnaires: [], relapse_events: [], achievements_unlocked: [] },
    bar: { drinks: [], consumption_log: [] },
  });
  assert.equal(built.schema_version, '1.5.0');
  assert.deepEqual(built.records.body_moments, []);
  assert.deepEqual(built.records.care_actions, []);
  assert.deepEqual(built.records.craving_episodes, []);
  await parseExport(serializeExport(built));
});

test('an export from 1.2.0 (no body_moments) is still accepted', async () => {
  const document = clone(sample);
  document.schema_version = '1.2.0';
  assert.equal(document.records.body_moments, undefined);
  await parseExport(JSON.stringify(await signed(document)));
});

test('body_moments and the profile anchor survive build and parse (1.3.0)', async () => {
  const snapshot = clone({ profile: sample.profile, records: sample.records, bar: sample.bar });
  snapshot.profile.abstinence_started_at = '2026-12-08T22:30:00.000+01:00';
  snapshot.records.body_moments = [
    { id: 'm1', occurred_at: '2026-12-09T03:10:00.000+01:00', mood: 2, symptoms: [{ name: 'třes', severity: 3 }], notes: 'noc' },
    { id: 'm2', occurred_at: '2026-12-09T07:00:00.000+01:00' },
  ];
  const built = await buildExportFromSnapshot(snapshot);
  const parsed = await parseExport(serializeExport(built));
  assert.equal(parsed.profile.abstinence_started_at, '2026-12-08T22:30:00.000+01:00');
  assert.equal(parsed.records.body_moments.length, 2);
});

test('body_moments reject unknown fields, a bad mood and duplicate ids', async () => {
  const base = clone(sample);
  base.schema_version = '1.3.0';
  const withMoments = (moments) => ({ ...base, records: { ...base.records, body_moments: moments } });

  await rejects(
    JSON.stringify(await signed(withMoments([{ id: 'a', occurred_at: '2026-12-09T03:10:00Z', extra: 1 }]))),
    'schema_invalid'
  );
  await rejects(
    JSON.stringify(await signed(withMoments([{ id: 'a', occurred_at: '2026-12-09T03:10:00Z', mood: 9 }]))),
    'schema_invalid'
  );
  await rejects(
    JSON.stringify(await signed(withMoments([
      { id: 'a', occurred_at: '2026-12-09T03:10:00Z' },
      { id: 'a', occurred_at: '2026-12-09T04:10:00Z' },
    ]))),
    'integrity'
  );
});

test('abstinence_started_at must be an RFC 3339 date-time', async () => {
  const document = clone(sample);
  document.schema_version = '1.3.0';
  document.profile.abstinence_started_at = '2026-12-08';
  await rejects(JSON.stringify(await signed(document)), 'schema_invalid');
});

test('an export from 1.3.0 (no care_actions) is still accepted', async () => {
  const document = clone(sample);
  document.schema_version = '1.3.0';
  document.records.body_moments = [];
  assert.equal(document.records.care_actions, undefined);
  await parseExport(JSON.stringify(await signed(document)));
});

test('care_actions survive build and parse (1.4.0)', async () => {
  const snapshot = clone({ profile: sample.profile, records: sample.records, bar: sample.bar });
  snapshot.records.care_actions = [
    { id: 'c1', need: 'water', occurred_at: '2026-12-09T03:10:00.000+01:00' },
    { id: 'c2', need: 'connection', occurred_at: '2026-12-09T07:00:00.000+01:00' },
  ];
  const parsed = await parseExport(serializeExport(await buildExportFromSnapshot(snapshot)));
  assert.equal(parsed.schema_version, '1.5.0');
  assert.deepEqual(parsed.records.care_actions.map((a) => a.need), ['water', 'connection']);
});

test('care_actions reject an unknown need, a missing need, extra fields and duplicate ids', async () => {
  const base = clone(sample);
  base.schema_version = '1.4.0';
  const withActions = (actions) => ({ ...base, records: { ...base.records, care_actions: actions } });
  const at = '2026-12-09T03:10:00Z';

  await rejects(JSON.stringify(await signed(withActions([{ id: 'a', need: 'sleep', occurred_at: at }]))), 'schema_invalid');
  await rejects(JSON.stringify(await signed(withActions([{ id: 'a', occurred_at: at }]))), 'schema_invalid');
  await rejects(JSON.stringify(await signed(withActions([{ id: 'a', need: 'water', occurred_at: at, points: 5 }]))), 'schema_invalid');
  await rejects(JSON.stringify(await signed(withActions([{ id: 'a', need: 'water', occurred_at: '2026-12-09' }]))), 'schema_invalid');
  await rejects(
    JSON.stringify(await signed(withActions([
      { id: 'a', need: 'water', occurred_at: at },
      { id: 'a', need: 'food', occurred_at: at },
    ]))),
    'integrity'
  );
});

test('relapse_events[].drinks survive build and parse (1.4.0)', async () => {
  const snapshot = clone({ profile: sample.profile, records: sample.records, bar: sample.bar });
  snapshot.records.relapse_events = [
    {
      id: 'r1',
      occurred_at: '2026-12-08T22:30:00.000+01:00',
      drinks: [{ name: 'Pivo 12°', count: 2, volume_ml: 500, abv_percent: 5 }],
    },
  ];
  const parsed = await parseExport(serializeExport(await buildExportFromSnapshot(snapshot)));
  assert.deepEqual(parsed.records.relapse_events[0].drinks, [{ name: 'Pivo 12°', count: 2, volume_ml: 500, abv_percent: 5 }]);
});

// ---------------------------------------------------------------- craving_episodes (1.5.0)

const LIVE = { id: 'c1', started_at: '2026-12-09T20:10:00.000+01:00', ended_at: '2026-12-09T20:24:30.000+01:00', outcome: 'passed', source: 'live' };

test('an export from 1.4.0 (no craving_episodes) is still accepted and imports as empty', async () => {
  const document = clone(sample);
  document.schema_version = '1.4.0';
  assert.equal(document.records.craving_episodes, undefined);
  await parseExport(JSON.stringify(await signed(document)));
});

test('craving_episodes survive build and parse (1.5.0)', async () => {
  const snapshot = clone({ profile: sample.profile, records: sample.records, bar: sample.bar });
  snapshot.records.craving_episodes = [
    { ...LIVE, peak_intensity: 4, triggers: ['stress', 'tiredness'], coping: ['water', 'distract'], note: 'Po práci.' },
    { id: 'c2', started_at: '2026-12-09T21:00:00.000+01:00', source: 'live' },
    { id: 'c3', started_at: '2026-12-08T22:00:00.000+01:00', source: 'retro', outcome: 'passed', duration_bucket: '15to30' },
    { id: 'c4', started_at: '2026-12-07T22:00:00.000+01:00', source: 'live', outcome: 'unknown' },
    { id: 'c5', started_at: '2026-12-06T22:00:00.000+01:00', ended_at: '2026-12-06T22:30:00.000+01:00', source: 'live', outcome: 'drank', relapse_event_id: 'r9' },
  ];
  const parsed = await parseExport(serializeExport(await buildExportFromSnapshot(snapshot)));
  assert.deepEqual(parsed.records.craving_episodes, snapshot.records.craving_episodes);
});

test('craving_episodes reject unknown values, extra fields, a stored duration and duplicate ids', async () => {
  const base = clone(sample);
  base.schema_version = '1.5.0';
  const withEpisodes = (episodes) => ({ ...base, records: { ...base.records, craving_episodes: episodes } });
  const bad = async (episode, code = 'schema_invalid') => rejects(JSON.stringify(await signed(withEpisodes([episode]))), code);

  await bad({ ...LIVE, outcome: 'won' });
  await bad({ ...LIVE, source: 'guess' });
  await bad({ ...LIVE, peak_intensity: 6 });
  await bad({ ...LIVE, peak_intensity: 0 });
  await bad({ ...LIVE, peak_intensity: 2.5 });
  await bad({ ...LIVE, triggers: ['stress', 'stress'] });
  await bad({ ...LIVE, triggers: ['money'] });
  await bad({ ...LIVE, coping: ['pray'] });
  await bad({ ...LIVE, duration_minutes: 14 });
  await bad({ ...LIVE, note: '' });
  await bad({ ...LIVE, note: 'x'.repeat(501) });
  await bad({ ...LIVE, started_at: '2026-12-09' });
  await bad({ id: 'c1', source: 'live' });
  await rejects(JSON.stringify(await signed(withEpisodes([LIVE, { ...LIVE, started_at: '2026-12-10T10:00:00.000+01:00', ended_at: '2026-12-10T10:10:00.000+01:00' }]))), 'integrity');
});

test('craving_episodes: the rules a schema cannot express are checked as integrity', async () => {
  const base = clone(sample);
  base.schema_version = '1.5.0';
  const bad = async (episode, expectedCode) => {
    const document = await signed({ ...base, records: { ...base.records, craving_episodes: [episode] } });
    await assert.rejects(parseExport(JSON.stringify(document)), (error) => {
      assert.equal(error.code, 'integrity');
      assert.ok(error.details.some((detail) => detail.code === expectedCode), JSON.stringify(error.details));
      return true;
    });
  };
  await bad({ ...LIVE, ended_at: '2026-12-09T20:00:00.000+01:00' }, 'craving_ends_before_start');
  await bad({ ...LIVE, duration_bucket: 'le5' }, 'craving_live_bucket');
  await bad({ id: 'c2', started_at: LIVE.started_at, source: 'retro', outcome: 'passed' }, 'craving_retro_shape');
  await bad({ id: 'c2', started_at: LIVE.started_at, source: 'retro', outcome: 'passed', duration_bucket: 'le5', ended_at: LIVE.ended_at }, 'craving_retro_shape');
  await bad({ id: 'c2', started_at: LIVE.started_at, source: 'live', outcome: 'passed' }, 'craving_outcome_without_end');
  await bad({ id: 'c2', started_at: LIVE.started_at, ended_at: LIVE.ended_at, source: 'live' }, 'craving_end_without_outcome');
  await bad({ ...LIVE, relapse_event_id: 'r1' }, 'craving_relapse_link');
});
