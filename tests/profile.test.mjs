import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createValidator } from '../src/data/schema-validator.js';
import { localTimestamp } from '../src/domain/bar.js';
import {
  buildProfile, disclaimerAcceptedAt, formValues, hasAcceptedDisclaimer, profileWithDisclaimerAccepted,
  profileWithUnitPreference, splitList, withoutPersonalData,
} from '../src/domain/profile.js';
import { profileWithCurrency } from '../src/domain/today.js';
import { cs } from '../src/i18n/cs.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const validator = createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`)));
const valid = (profile) => validator('profile', profile).ok;

test('an empty form gives an empty, valid profile (everything optional)', () => {
  const p = buildProfile({});
  assert.deepEqual(p, {});
  assert.ok(valid(p));
});

test('full form builds a schema-valid profile; comma decimals accepted', () => {
  const p = buildProfile({
    avatar_name: '  Sova ', age: '35', sex: 'male', weight_kg: '80,5', height_cm: '180', unit_preference: 'metric',
    goals: [{ value: '5', period: 'week' }, { value: '', period: 'month' }],
    drinking_history: [
      { type: 'beer', abv: '4,8', volume_ml: '500', price: '40', frequency_per_week: '7' },
      { type: 'wine', abv: '', volume_ml: '', price: '', frequency_per_week: '' },
    ],
    liver_disease: 'no', diabetes: '', smoking: 'yes', sleep: 'špatně', medications: 'a, b;\nb', other_health: '',
  });
  assert.equal(p.avatar_name, 'Sova');
  assert.equal(p.weight_kg, 80.5);
  assert.deepEqual(p.abstinence_windows_per_period, [{ value: 5, period: 'week' }]);
  assert.equal(p.drinking_history.length, 1);
  assert.deepEqual(p.health_factors, { liver_disease: false, smoking: true, sleep: 'špatně', medications: ['a', 'b'] });
  assert.ok(!('diabetes' in p.health_factors), 'unanswered stays absent, never "no"');
  assert.ok(valid(p));
});

test('rejects out-of-range and incomplete values', () => {
  for (const bad of [
    { age: '-1' }, { age: '131' }, { age: '3.5' }, { age: 'abc' }, { weight_kg: '0' }, { weight_kg: '501' },
    { height_cm: '-5' }, { sex: 'x' }, { liver_disease: 'maybe' }, { avatar_name: 'x'.repeat(61) },
    { goals: [{ value: '0', period: 'week' }] }, { goals: [{ value: '3', period: 'year' }] },
    { drinking_history: [{ type: 'beer', abv: '5', volume_ml: '500', price: '', frequency_per_week: '3' }] },
    { drinking_history: [{ type: 'beer', abv: '101', volume_ml: '500', price: '1', frequency_per_week: '3' }] },
  ]) {
    assert.throws(() => buildProfile(bad), RangeError, JSON.stringify(bad));
  }
});

test('settings, consent and unknown keys are carried over; personal fields are replaced', () => {
  const existing = profileWithDisclaimerAccepted(
    profileWithCurrency(
      {
        age: 40,
        avatar_name: 'Old',
        settings: {
          relapse_mode: 'log_lapse', // written by a build before 36; carried over untouched, read by nobody
          unit_preference: 'metric',
          warnings: { enabled: false, streak_enabled: false, risk_day_enabled: false, threshold_days: [] },
        },
      },
      'EUR'
    ),
    '2026-12-08T10:00:00+01:00'
  );
  const next = buildProfile({ avatar_name: 'New' }, existing);
  assert.equal(next.avatar_name, 'New');
  assert.ok(!('age' in next), 'a cleared field disappears');
  assert.equal(next.settings.relapse_mode, 'log_lapse');
  assert.equal(next.settings.currency, 'EUR');
  assert.equal(next.consent.disclaimer_accepted_at, '2026-12-08T10:00:00+01:00');
  assert.ok(valid(next));
});

test('unit preference creates safe settings without switching anything on', () => {
  const p = buildProfile({ unit_preference: 'imperial' });
  assert.equal(p.settings.unit_preference, 'imperial');
  assert.equal(p.settings.relapse_mode, 'reset_streak');
  assert.equal(p.settings.warnings.enabled, false);
  assert.ok(valid(p));
});

test('formValues round-trips through buildProfile', () => {
  const p = buildProfile({
    avatar_name: 'A', age: '30', sex: 'other', weight_kg: '70', height_cm: '170', unit_preference: 'metric',
    goals: [{ value: '10', period: 'month' }],
    drinking_history: [{ type: 'spirit', abv: '40', volume_ml: '40', price: '60', frequency_per_week: '2' }],
    liver_disease: 'yes', diabetes: 'no', smoking: 'no', sleep: 's', medications: 'x, y', other_health: 'o',
  });
  const again = buildProfile({ ...formValues(p), goals: formValues(p).goals, other_health: formValues(p).other_health }, p);
  assert.deepEqual(again, p);
});

test('withoutPersonalData keeps settings and consent only', () => {
  const full = profileWithDisclaimerAccepted(
    buildProfile({ avatar_name: 'A', age: '30', sleep: 'x', unit_preference: 'metric' }),
    '2026-12-08T10:00:00Z'
  );
  const cleared = withoutPersonalData(full);
  assert.deepEqual(Object.keys(cleared).sort(), ['consent', 'settings']);
  assert.ok(valid(cleared));
});

test('disclaimer consent: time stamp stored, never inferred, validated', () => {
  assert.equal(hasAcceptedDisclaimer(null), false);
  assert.equal(hasAcceptedDisclaimer({ consent: { disclaimer_accepted_at: null } }), false);
  const stamp = localTimestamp(new Date(2026, 11, 8, 10, 0, 0));
  const p = profileWithDisclaimerAccepted(null, stamp);
  assert.ok(valid(p), stamp);
  assert.equal(disclaimerAcceptedAt(p), stamp);
  assert.throws(() => profileWithDisclaimerAccepted(null, 'yesterday'), RangeError);
  assert.throws(() => profileWithDisclaimerAccepted(null, null), RangeError);
});

test('splitList trims and removes duplicates', () => {
  assert.deepEqual(splitList(' a ,b;\n a,, c'), ['a', 'b', 'c']);
  assert.deepEqual(splitList(''), []);
});

test('disclaimer text: marked as test wording, includes emergency numbers, makes no clinical promises', () => {
  const all = [cs.disclaimer.badge, cs.disclaimer.testNote, ...cs.disclaimer.points].join(' ');
  assert.match(cs.disclaimer.badge, /Testovací/);
  assert.match(cs.disclaimer.testNote, /neprošlo lékařskou ani právní revizí/i);
  assert.match(all, /155/);
  assert.match(all, /112/);
  assert.match(all, /nenahrazuje lékaře/);
  assert.match(all, /náhlé vysazení/);
  assert.doesNotMatch(all, /bezpečn[ěé] (přestan|vysad)/i);
});

import { parseThresholds, profileWithStreakWarnings, reachedThreshold } from '../src/domain/profile.js';
import { profileWithRiskWarnings } from '../src/domain/profile.js';

test('parseThresholds: whole days, unique, ascending; rejects the rest', () => {
  assert.deepEqual(parseThresholds('30, 7 7;100'), [7, 30, 100]);
  assert.deepEqual(parseThresholds(''), []);
  for (const bad of ['0', '-3', '7.5', 'abc', '7,x', '40000']) assert.throws(() => parseThresholds(bad), RangeError, bad);
});

test('streak warnings: stored in settings, other switches kept, schema-valid', () => {
  const base = profileWithRiskWarnings(null, { enabled: true, risk_day_enabled: true });
  const next = profileWithStreakWarnings(base, { streak_enabled: true, threshold_days: [30, 7] });
  assert.deepEqual(next.settings.warnings, { enabled: true, streak_enabled: true, risk_day_enabled: true, threshold_days: [7, 30] });
  assert.ok(valid(next));
  assert.throws(() => profileWithStreakWarnings(null, { streak_enabled: 1, threshold_days: [] }), RangeError);
  assert.throws(() => profileWithStreakWarnings(null, { streak_enabled: true, threshold_days: [0] }), RangeError);
});

test('reachedThreshold: only when both switches are on and the day matches exactly', () => {
  const on = profileWithStreakWarnings(profileWithRiskWarnings(null, { enabled: true, risk_day_enabled: false }), { streak_enabled: true, threshold_days: [7] });
  assert.equal(reachedThreshold(on, 7), 7);
  assert.equal(reachedThreshold(on, 8), null);
  assert.equal(reachedThreshold(null, 7), null);
  const off = profileWithStreakWarnings(on, { streak_enabled: false, threshold_days: [7] });
  assert.equal(reachedThreshold(off, 7), null);
  const globalOff = profileWithRiskWarnings(on, { enabled: false, risk_day_enabled: false });
  assert.equal(reachedThreshold(globalOff, 7), null);
});

test('profileWithUnitPreference switches the system, creates safe settings, keeps everything else', () => {
  const fresh = profileWithUnitPreference(null, 'imperial');
  assert.equal(fresh.settings.unit_preference, 'imperial');
  assert.equal(fresh.settings.relapse_mode, 'reset_streak');
  assert.equal(fresh.settings.warnings.enabled, false);
  assert.ok(valid(fresh));
  const existing = { weight_kg: 70, settings: { relapse_mode: 'log_lapse', unit_preference: 'imperial', currency: 'EUR' } };
  const next = profileWithUnitPreference(existing, 'metric');
  assert.equal(next.weight_kg, 70);
  assert.equal(next.settings.relapse_mode, 'log_lapse');
  assert.equal(next.settings.currency, 'EUR');
  assert.equal(next.settings.unit_preference, 'metric');
  assert.equal(existing.settings.unit_preference, 'imperial'); // input not mutated
  assert.throws(() => profileWithUnitPreference({}, 'martian'), RangeError);
});
