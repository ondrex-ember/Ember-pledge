import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { localDate } from '../src/domain/streak.js';
import { buildCheckin, dayProgress, profileWithCurrency, profileWithRelapseMode, relapseModeOf } from '../src/domain/today.js';
import { createValidator } from '../src/data/schema-validator.js';
import { pluralDays } from '../src/i18n/cs.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const validator = createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`)));
const valid = (kind, value) => validator(kind, value).ok;
const newId = () => 'id-1';

test('localDate uses the device wall clock, including around midnight', () => {
  assert.equal(localDate(new Date(2026, 11, 8, 23, 59, 59)), '2026-12-08');
  assert.equal(localDate(new Date(2026, 11, 9, 0, 0, 0)), '2026-12-09');
  assert.equal(localDate(new Date(2028, 1, 29, 12)), '2028-02-29');
  assert.throws(() => localDate('2026-12-08'), RangeError);
  assert.throws(() => localDate(new Date('x')), RangeError);
});

test('Czech plural of days', () => {
  const words = [0, 1, 2, 4, 5, 11, 21, 100].map(pluralDays);
  assert.deepEqual(words, ['0 dní', '1 den', '2 dny', '4 dny', '5 dní', '11 dní', '21 dní', '100 dní']);
});

test('buildCheckin: minimal and full records validate against the schema', () => {
  const minimal = buildCheckin(
    { date: '2026-12-07', abstinent: true, mood: null, symptoms: [], notes: '   ' },
    { existing: null, newId, today: '2026-12-08' }
  );
  assert.deepEqual(minimal, { id: 'id-1', date: '2026-12-07', abstinent: true, mood: null, symptoms: [] });
  assert.ok(valid('daily_checkin', minimal));

  const full = buildCheckin(
    {
      date: '2026-12-08',
      abstinent: false,
      mood: 2,
      symptoms: [{ name: '  neklid ', severity: '3' }, { name: '   ', severity: 1 }],
      notes: ' těžký den ',
    },
    { existing: null, newId, today: '2026-12-08' }
  );
  assert.deepEqual(full.symptoms, [{ name: 'neklid', severity: 3 }]);
  assert.equal(full.notes, 'těžký den');
  assert.ok(valid('daily_checkin', full));
});

test('buildCheckin: editing keeps the id; cleared notes are dropped', () => {
  const edited = buildCheckin(
    { date: '2026-12-07', abstinent: true, mood: 4, symptoms: [], notes: '' },
    { existing: { id: 'keep-me', notes: 'old' }, newId: () => assert.fail('must not create an id'), today: '2026-12-08' }
  );
  assert.equal(edited.id, 'keep-me');
  assert.equal('notes' in edited, false);
});

test('buildCheckin: rejects impossible values and an unanswered question', () => {
  const base = { date: '2026-12-07', abstinent: true, mood: null, symptoms: [], notes: '' };
  const ctx = { existing: null, newId, today: '2026-12-08' };
  assert.throws(() => buildCheckin({ ...base, abstinent: undefined }, ctx), RangeError);
  assert.throws(() => buildCheckin({ ...base, mood: 0 }, ctx), RangeError);
  assert.throws(() => buildCheckin({ ...base, mood: 6 }, ctx), RangeError);
  assert.throws(() => buildCheckin({ ...base, mood: 2.5 }, ctx), RangeError);
  assert.throws(() => buildCheckin({ ...base, symptoms: [{ name: 'x', severity: 9 }] }, ctx), RangeError);
});

test('buildCheckin: abstinence can be confirmed only for a closed day (MRD 4.2a)', () => {
  const ctx = { existing: null, newId, today: '2026-12-08' };
  const base = { abstinent: true, mood: null, symptoms: [], notes: '' };
  // yesterday: fine; today: not yet; tomorrow: never
  assert.ok(buildCheckin({ ...base, date: '2026-12-07' }, ctx));
  assert.throws(() => buildCheckin({ ...base, date: '2026-12-08' }, ctx), { code: 'not_closed' });
  assert.throws(() => buildCheckin({ ...base, date: '2026-12-09' }, ctx), { code: 'future' });
  // a lapse may be saved for today at once, but not for the future
  assert.equal(buildCheckin({ ...base, abstinent: false, date: '2026-12-08' }, ctx).abstinent, false);
  assert.throws(() => buildCheckin({ ...base, abstinent: false, date: '2026-12-09' }, ctx), { code: 'future' });
  // the rule needs a clock value; it is never guessed
  assert.throws(() => buildCheckin({ ...base, date: '2026-12-07' }, { existing: null, newId }), RangeError);
  assert.throws(() => buildCheckin({ ...base, date: 'nonsense' }, ctx), RangeError);
});

test('relapse mode: default, read-back and a profile that stays schema-valid', () => {
  assert.equal(relapseModeOf(null), 'reset_streak');
  assert.equal(relapseModeOf({}), 'reset_streak');
  assert.equal(relapseModeOf({ settings: { relapse_mode: 'nonsense' } }), 'reset_streak');

  const fresh = profileWithRelapseMode(null, 'log_lapse');
  assert.equal(relapseModeOf(fresh), 'log_lapse');
  assert.ok(valid('profile', fresh));
  assert.equal(fresh.settings.warnings.enabled, false); // nothing optional gets switched on

  const existing = {
    avatar_name: 'Eva',
    settings: {
      relapse_mode: 'log_lapse',
      unit_preference: 'imperial',
      warnings: { enabled: true, streak_enabled: true, risk_day_enabled: false, threshold_days: [7] },
    },
  };
  const frozen = structuredClone(existing);
  const next = profileWithRelapseMode(existing, 'reset_streak');
  assert.deepEqual(existing, frozen); // input untouched
  assert.equal(next.avatar_name, 'Eva');
  assert.equal(next.settings.unit_preference, 'imperial');
  assert.deepEqual(next.settings.warnings, existing.settings.warnings);
  assert.equal(next.settings.relapse_mode, 'reset_streak');
  assert.ok(valid('profile', next));

  assert.throws(() => profileWithRelapseMode(null, 'forgive'), RangeError);
});

test('settings.currency (schema 1.1.0): optional ISO 4217 code', () => {
  const base = profileWithRelapseMode(null, 'reset_streak');
  assert.ok(valid('profile', base)); // absent is fine, the app falls back to CZK
  assert.ok(valid('profile', { ...base, settings: { ...base.settings, currency: 'CZK' } }));
  assert.ok(!valid('profile', { ...base, settings: { ...base.settings, currency: 'czk' } }));
  assert.ok(!valid('profile', { ...base, settings: { ...base.settings, currency: 'KORUNA' } }));
});

test('profileWithCurrency keeps other settings and stays schema-valid', () => {
  const withMode = profileWithRelapseMode({ avatar_name: 'Eva' }, 'log_lapse');
  const next = profileWithCurrency(withMode, 'EUR');
  assert.equal(next.settings.currency, 'EUR');
  assert.equal(next.settings.relapse_mode, 'log_lapse');
  assert.equal(next.avatar_name, 'Eva');
  assert.ok(valid('profile', next));
  assert.ok(valid('profile', profileWithCurrency(null, 'CZK')));
  // the other helper must not drop the currency either
  assert.equal(profileWithRelapseMode(next, 'reset_streak').settings.currency, 'EUR');
  assert.throws(() => profileWithCurrency(null, 'eur'), RangeError);
  assert.throws(() => profileWithCurrency(null, 'EURO'), RangeError);
});

test('dayProgress: whole percent of the local day, 0 at midnight, never 100 before the next one', () => {
  assert.equal(dayProgress(new Date(2026, 11, 18, 0, 0, 0).getTime()), 0);
  assert.equal(dayProgress(new Date(2026, 11, 18, 6, 0, 0).getTime()), 25);
  assert.equal(dayProgress(new Date(2026, 11, 18, 12, 0, 0).getTime()), 50);
  assert.equal(dayProgress(new Date(2026, 11, 18, 18, 0, 0).getTime()), 75);
  assert.equal(dayProgress(new Date(2026, 11, 18, 23, 59, 59).getTime()), 99);
  assert.equal(dayProgress(new Date(2026, 11, 19, 0, 0, 0).getTime()), 0, 'the next day starts again at 0');
  assert.ok(Number.isInteger(dayProgress(new Date(2026, 11, 18, 7, 7, 7).getTime())));
});
