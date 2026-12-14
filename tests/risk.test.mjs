import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createValidator } from '../src/data/schema-validator.js';
import { profileWithRiskWarnings } from '../src/domain/profile.js';
import {
  GROUPS, QUESTIONS, assess, buildRecord,
  QUESTIONNAIRE_VERSION, inRiskWindow, recommendationText, runDayOf, shouldPromptRiskDay,
} from '../src/domain/risk.js';
import { cs } from '../src/i18n/cs.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const validator = createValidator(['profile', 'records', 'bar', 'export'].map((n) => read(`${n}.schema.json`)));

const allNo = () => Object.fromEntries(QUESTIONS.map((q) => [q.id, q.id === 'support_available' ? 'yes' : 'no']));
const with_ = (changes) => ({ ...allNo(), ...changes });

test('every question has Czech text and a known group; ids are unique', () => {
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, QUESTIONS.length);
  for (const q of QUESTIONS) {
    assert.ok(GROUPS.includes(q.group), q.id);
    assert.ok(cs.risk.questions[q.id]?.endsWith('?'), q.id);
  }
  assert.deepEqual(Object.keys(cs.risk.questions).sort(), QUESTIONS.map((q) => q.id).sort());
});

test('all "no" (with support) -> no recommendation, but never "safe"', () => {
  const a = assess(allNo());
  assert.equal(a.level, 'none');
  assert.equal(a.doctorRecommendation, false);
  const text = recommendationText(a);
  assert.match(text, /nevylučuje potřebu péče/);
  assert.doesNotMatch(text, /bezpečn/i);
});

test('any red flag -> urgent, with emergency numbers', () => {
  for (const id of ['seizure', 'hallucinations', 'confusion', 'chest', 'vomit_blood', 'self_harm']) {
    const a = assess(with_({ [id]: 'yes' }));
    assert.equal(a.level, 'urgent', id);
    assert.ok(a.doctorRecommendation);
    assert.match(recommendationText(a), /155 nebo 112/);
  }
  assert.match(recommendationText(assess(with_({ self_harm: 'yes' }))), /116 123/);
  assert.doesNotMatch(recommendationText(assess(with_({ seizure: 'yes' }))), /116 123/);
});

test('other symptoms -> contact a doctor today', () => {
  for (const id of ['tremor', 'sweating', 'heartbeat', 'nausea', 'anxiety', 'sensory', 'headache']) {
    assert.equal(assess(with_({ [id]: 'yes' })).level, 'contact', id);
  }
});

test('"Nevím" is never read as "no": symptom/red-flag unknown raises to contact', () => {
  assert.equal(assess(with_({ tremor: 'unknown' })).level, 'contact');
  assert.equal(assess(with_({ seizure: 'unknown' })).level, 'contact');
  assert.equal(assess(with_({ seizure: 'unknown', confusion: 'yes' })).level, 'urgent');
});

test('risk context alone -> advice; unknown past complications also', () => {
  assert.equal(assess(with_({ heavy_daily: 'yes' })).level, 'advice');
  assert.equal(assess(with_({ past_complications: 'yes' })).level, 'advice');
  assert.equal(assess(with_({ past_complications: 'unknown' })).level, 'advice');
  assert.equal(assess(with_({ heavy_daily: 'unknown' })).level, 'none');
  assert.equal(assess(with_({ heavy_daily: 'yes', tremor: 'yes' })).level, 'contact');
});

test('severity never decreases when an answer moves from no to yes (monotonic)', () => {
  const rank = { none: 0, advice: 1, contact: 2, urgent: 3 };
  for (const q of QUESTIONS.filter((x) => x.id !== 'support_available')) {
    assert.ok(rank[assess(with_({ [q.id]: 'yes' })).level] >= rank[assess(allNo()).level], q.id);
  }
});

test('missing support adds a note and never lowers the level', () => {
  const a = assess(with_({ support_available: 'no', tremor: 'yes' }));
  assert.equal(a.level, 'contact');
  assert.equal(a.noSupport, true);
  assert.match(recommendationText(a), /někdo blízký/);
  assert.equal(assess(with_({ support_available: 'no' })).level, 'none');
});

test('assess rejects unanswered, invalid and unknown questions', () => {
  const partial = allNo();
  delete partial.tremor;
  assert.throws(() => assess(partial), RangeError);
  assert.throws(() => assess(with_({ tremor: 'maybe' })), RangeError);
  assert.throws(() => assess({ ...allNo(), invented: 'yes' }), RangeError);
  assert.throws(() => assess(null), RangeError);
});

test('buildRecord matches records.schema.json and carries the disclaimer', () => {
  const record = buildRecord(with_({ tremor: 'yes' }), { now: new Date(2026, 11, 8, 18, 0, 0), newId: () => 'r-1' });
  assert.equal(record.responses.length, QUESTIONS.length);
  assert.equal(record.doctor_recommendation, true);
  assert.match(record.disclaimer, /Orientační/);
  assert.match(record.disclaimer, /nevylučuje potřebu péče/);
  assert.equal(record.questionnaire_version, QUESTIONNAIRE_VERSION);
  const result = validator('risk_day_questionnaire', record);
  assert.ok(result.ok, JSON.stringify(result));
  assert.equal(validator('risk_day_questionnaire', { ...record, doctor_recommendation: 'yes' }).ok, false);
});

test('run day: day 1 is the day after the last non-abstinent day; lapse today gives null', () => {
  const day = (d) => ({ id: d, date: d, abstinent: true, mood: null, symptoms: [] });
  const lapse = (d) => ({ id: d, date: d, abstinent: false, mood: null, symptoms: [] });
  assert.equal(runDayOf({ checkins: [lapse('2026-12-05'), day('2026-12-06')], relapses: [], today: '2026-12-06' }), 1);
  assert.equal(runDayOf({ checkins: [lapse('2026-12-05'), day('2026-12-06')], relapses: [], today: '2026-12-08' }), 3);
  assert.equal(runDayOf({ checkins: [day('2026-12-01'), lapse('2026-12-08')], relapses: [], today: '2026-12-08' }), null);
  assert.equal(runDayOf({ checkins: [], relapses: [], today: '2026-12-08' }), null);
});

test('risk window is days 1-3; the prompt is off unless both switches are on', () => {
  assert.deepEqual([0, 1, 3, 4, null].map(inRiskWindow), [false, true, true, false, false]);
  assert.equal(shouldPromptRiskDay(null, 2), false, 'default off');
  const on = profileWithRiskWarnings(null, { enabled: true, risk_day_enabled: true });
  assert.equal(shouldPromptRiskDay(on, 2), true);
  assert.equal(shouldPromptRiskDay(on, 5), false);
  assert.equal(shouldPromptRiskDay(profileWithRiskWarnings(null, { enabled: true, risk_day_enabled: false }), 2), false);
  assert.equal(shouldPromptRiskDay(profileWithRiskWarnings(null, { enabled: false, risk_day_enabled: true }), 2), false);
});

test('profileWithRiskWarnings keeps thresholds and other settings, stays schema-valid', () => {
  const base = { settings: { relapse_mode: 'log_lapse', unit_preference: 'imperial', currency: 'EUR',
    warnings: { enabled: false, streak_enabled: true, risk_day_enabled: false, threshold_days: [7, 30] } } };
  const next = profileWithRiskWarnings(base, { enabled: true, risk_day_enabled: true });
  assert.deepEqual(next.settings.warnings, { enabled: true, streak_enabled: true, risk_day_enabled: true, threshold_days: [7, 30] });
  assert.equal(next.settings.relapse_mode, 'log_lapse');
  assert.equal(next.settings.currency, 'EUR');
  assert.ok(validator('profile', next).ok);
  assert.throws(() => profileWithRiskWarnings(null, { enabled: 'yes', risk_day_enabled: true }), RangeError);
});
