// Risk-day questionnaire (MRD FR-08, FR-09, 6 of MRD v0.1, 4.5). TEST WORDING AND RULES: the
// questions and the thresholds below are a working proposal without clinical review (MRD 12.3).
// Pure and deterministic: no DOM, no storage, no clock. The output is an orientation only; it
// never says that something is safe, and "no" answers never rule out the need for care.

import { msg } from '../i18n/index.js';
import { localTimestamp } from './bar.js';
import { addDays, daysBetween, statusByDay } from './streak.js';

export const QUESTIONNAIRE_VERSION = 'test-1';
export const ANSWERS = Object.freeze(['yes', 'no', 'unknown']);

// group: urgent = red flags, symptom = other withdrawal-type symptoms, context = circumstances.
export const QUESTIONS = Object.freeze([
  { id: 'seizure', group: 'urgent' },
  { id: 'hallucinations', group: 'urgent' },
  { id: 'confusion', group: 'urgent' },
  { id: 'chest', group: 'urgent' },
  { id: 'vomit_blood', group: 'urgent' },
  { id: 'self_harm', group: 'urgent' },
  { id: 'tremor', group: 'symptom' },
  { id: 'sweating', group: 'symptom' },
  { id: 'heartbeat', group: 'symptom' },
  { id: 'nausea', group: 'symptom' },
  { id: 'anxiety', group: 'symptom' },
  { id: 'sensory', group: 'symptom' },
  { id: 'headache', group: 'symptom' },
  { id: 'heavy_daily', group: 'context' },
  { id: 'past_complications', group: 'context' },
  { id: 'support_available', group: 'context' },
]);

export const GROUPS = Object.freeze(['urgent', 'symptom', 'context']);

// Days of the current run in which the app gently offers the questionnaire (the original
// design: roughly hours 6-72, days 2-3). Day 1 is the first day after the last non-abstinent day.
export const RISK_WINDOW_DAYS = Object.freeze({ from: 1, to: 3 });

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
const isAnswer = (value) => ANSWERS.includes(value);

/**
 * @param {Record<string, 'yes'|'no'|'unknown'>} answers every question must be answered
 * @returns {{level:'urgent'|'contact'|'advice'|'none', doctorRecommendation:boolean,
 *            selfHarm:boolean, noSupport:boolean}}
 */
export function assess(answers) {
  for (const q of QUESTIONS) {
    if (!isAnswer(answers?.[q.id])) throw new RangeError(`question ${q.id} is not answered`);
  }
  for (const id of Object.keys(answers)) {
    if (!BY_ID.has(id)) throw new RangeError(`unknown question ${id}`);
  }
  const a = (id) => answers[id];
  const inGroup = (group) => QUESTIONS.filter((q) => q.group === group).map((q) => q.id);

  const urgentYes = inGroup('urgent').some((id) => a(id) === 'yes');
  // "I don't know" is never read as "no": it raises the level one step instead.
  const unsure = [...inGroup('urgent'), ...inGroup('symptom')].some((id) => a(id) === 'unknown');
  const symptomYes = inGroup('symptom').some((id) => a(id) === 'yes');
  const riskContext = a('heavy_daily') === 'yes' || a('past_complications') !== 'no';

  let level = 'none';
  if (riskContext) level = 'advice';
  if (symptomYes || unsure) level = 'contact';
  if (urgentYes) level = 'urgent';

  return {
    level,
    doctorRecommendation: level !== 'none',
    selfHarm: a('self_harm') === 'yes',
    noSupport: a('support_available') !== 'yes',
  };
}

/** Informational text shown with (and stored in) the record. */
export function recommendationText(assessment, texts = msg.risk) {
  const parts = [texts.result[assessment.level]];
  if (assessment.selfHarm) parts.push(texts.selfHarm);
  if (assessment.noSupport && assessment.level !== 'none') parts.push(texts.noSupport);
  if (assessment.noSupport && assessment.level === 'none') parts.push(texts.noSupportNone);
  return parts.join(' ');
}

/** Record in the shape of records.schema.json#/risk_day_questionnaires/items. */
export function buildRecord(answers, { now, newId }) {
  const assessment = assess(answers);
  return {
    id: newId(),
    occurred_at: localTimestamp(now),
    questionnaire_version: QUESTIONNAIRE_VERSION,
    responses: QUESTIONS.map((q) => ({ question_id: q.id, answer: answers[q.id] })),
    doctor_recommendation: assessment.doctorRecommendation,
    recommendation_text: recommendationText(assessment),
    disclaimer: msg.risk.disclaimer,
  };
}

/**
 * Day of the current run (1 = first day after the last non-abstinent day), or null.
 * Without any non-abstinent day the run starts at the first confirmed day. It does not wait
 * for a confirmed day after a lapse: since a day is confirmed only after it is over
 * (MRD 4.2a), that would hide the questionnaire exactly in the first days.
 */
export function runDayOf({ checkins, relapses, today }) {
  const status = statusByDay({ checkins, relapses, today });
  const days = (kind) => [...status].filter(([, value]) => value === kind).map(([date]) => date).sort();
  const lapses = days('lapse');
  const runStart = lapses.length > 0 ? addDays(lapses.at(-1), 1) : (days('confirmed')[0] ?? null);
  if (runStart === null || runStart > today) return null;
  return daysBetween(runStart, today) + 1;
}

export function inRiskWindow(runDay) {
  return Number.isInteger(runDay) && runDay >= RISK_WINDOW_DAYS.from && runDay <= RISK_WINDOW_DAYS.to;
}

/** Offer the questionnaire proactively only when the user switched that on (default: off). */
export function shouldPromptRiskDay(profile, runDay) {
  const w = profile?.settings?.warnings;
  return Boolean(w?.enabled && w?.risk_day_enabled) && inRiskWindow(runDay);
}
