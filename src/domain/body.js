// "Tělo" game layer: qualitative, UNVERIFIED body-system stages and the avatar tier.
// No clock, no DOM, no storage. Deliberately contains NO numbers about body state:
// tau / Rmax stay null in model_constants.json and are never used here (MRD 12.1, 12.16).
// Texts live in src/i18n/cs.js (cs.body); this module holds only ids, thresholds, evidence
// levels and references so that the content can be reviewed without touching the UI.

export const SYSTEM_IDS = Object.freeze(['liver', 'brain', 'heart', 'gut', 'sleep']);

/** How well the statement of a stage is supported. Shown to the user as a label. */
export const EVIDENCE_LEVELS = Object.freeze(['general', 'limited', 'mixed', 'unverified']);

/**
 * References behind the stages. DOIs were resolved against Crossref in the timeline review
 * (docs/timeline_review.md). `fullText: false` means the review saw only the abstract or a
 * summary of the paper, and the app says so next to the reference.
 */
export const REFERENCES = Object.freeze({
  leclercq2014: { citation: 'Leclercq et al. 2014, PNAS', doi: '10.1073/pnas.1415174111', fullText: true },
  mehta2018: { citation: 'Mehta et al. 2018, BMJ Open', doi: '10.1136/bmjopen-2017-020673', fullText: true },
  durazzo2024: { citation: 'Durazzo et al. 2024, Alcohol', doi: '10.1016/j.alcohol.2023.08.011', fullText: true },
  heckley2011: { citation: 'Heckley et al. 2011, BMC Cancer', doi: '10.1186/1471-2407-11-446', fullText: true },
  vaneijk2013: { citation: 'van Eijk et al. 2013, Alcohol Clin Exp Res', doi: '10.1111/j.1530-0277.2012.01853.x', fullText: false },
  volkow2002: { citation: 'Volkow et al. 2002, Psychiatry Res Neuroimaging', doi: '10.1016/s0925-4927(02)00087-2', fullText: false },
  rominger2012: { citation: 'Rominger et al. 2012, Addiction Biology', doi: '10.1111/j.1369-1600.2011.00355.x', fullText: false },
  roerecke2017: { citation: 'Roerecke et al. 2017, Lancet Public Health', doi: '10.1016/S2468-2667(17)30003-8', fullText: false },
  voskoboinik2020: { citation: 'Voskoboinik et al. 2020, NEJM', doi: '10.1056/NEJMoa1817591', fullText: false },
  nicolas2002: { citation: 'Nicolás et al. 2002, Ann Intern Med', doi: '10.7326/0003-4819-136-3-200202050-00007', fullText: false },
  mueller2010: { citation: 'Mueller et al. 2010, World J Gastroenterol', doi: '10.3748/wjg.v16.i8.966', fullText: false },
  colrain2012: { citation: 'Colrain et al. 2012, Front Neurol', doi: '10.3389/fneur.2012.00013', fullText: false },
  jesse2017: { citation: 'Jesse et al. 2017, Acta Neurol Scand', doi: '10.1111/ane.12671', fullText: true },
  kattimani2013: { citation: 'Bharadwaj & Kattimani 2013, Ind Psychiatry J', doi: '10.4103/0972-6748.132914', fullText: true },
  colrain2014: { citation: 'Colrain et al. 2014, Handb Clin Neurol', doi: '10.1016/b978-0-444-62619-6.00024-0', fullText: false },
});

/**
 * Stages per system, ordered by `from` (first day of the current streak on which the stage
 * applies). The text of stage `id` of system `s` is cs.body.systems[s].stages[id].
 */
export const STAGES = Object.freeze({
  liver: [
    { id: 'start', from: 0, evidence: 'general', refs: [] },
    { id: 'month1', from: 30, evidence: 'limited', refs: ['mehta2018'] },
    { id: 'months3', from: 90, evidence: 'unverified', refs: ['mueller2010'] },
    { id: 'year1', from: 365, evidence: 'limited', refs: ['heckley2011'] },
  ],
  brain: [
    { id: 'start', from: 0, evidence: 'general', refs: [] },
    { id: 'weeks2', from: 14, evidence: 'limited', refs: ['vaneijk2013'] },
    { id: 'months', from: 30, evidence: 'limited', refs: ['durazzo2024'] },
    { id: 'months7', from: 220, evidence: 'limited', refs: ['durazzo2024'] },
    { id: 'year1', from: 365, evidence: 'mixed', refs: ['volkow2002', 'rominger2012'] },
  ],
  heart: [
    { id: 'start', from: 0, evidence: 'general', refs: [] },
    { id: 'month1', from: 30, evidence: 'limited', refs: ['mehta2018', 'roerecke2017'] },
    { id: 'months6', from: 180, evidence: 'limited', refs: ['voskoboinik2020'] },
    { id: 'year1', from: 365, evidence: 'limited', refs: ['nicolas2002'] },
  ],
  gut: [
    { id: 'start', from: 0, evidence: 'limited', refs: ['leclercq2014'] },
    { id: 'weeks3', from: 19, evidence: 'limited', refs: ['leclercq2014'] },
    { id: 'months', from: 90, evidence: 'unverified', refs: [] },
  ],
  sleep: [
    { id: 'start', from: 0, evidence: 'limited', refs: ['colrain2014'] },
    { id: 'month1', from: 30, evidence: 'mixed', refs: ['colrain2014'] },
    { id: 'months3', from: 90, evidence: 'limited', refs: ['colrain2012'] },
    { id: 'year1', from: 365, evidence: 'limited', refs: ['colrain2012'] },
  ],
});

/** The stage of `systemId` that applies after `days` days of the current streak. */
export function stageFor(systemId, days) {
  const stages = STAGES[systemId];
  if (!stages) throw new RangeError(`Unknown system: ${systemId}`);
  const n = Number.isFinite(days) && days > 0 ? Math.floor(days) : 0;
  let current = stages[0];
  for (const stage of stages) if (stage.from <= n) current = stage;
  return current;
}

// ---------------------------------------------------------------- avatar

/** Avatar tiers by the highest milestone reached (in days). Purely decorative. */
export const AVATAR_TIERS = Object.freeze([
  { id: 'spark', from: 0 },
  { id: 'ember', from: 1 },
  { id: 'flame', from: 7 },
  { id: 'steady', from: 30 },
  { id: 'bright', from: 90 },
  { id: 'beacon', from: 365 },
]);

const DAYS_PER_MILESTONE_MONTH = 30; // a decoration scale, not a calendar rule

/** Highest milestone in days among unlocked ids (`days-N`, `month-N`); 0 when none. */
export function milestoneDaysOf(unlockedIds) {
  let best = 0;
  for (const id of unlockedIds ?? []) {
    const match = /^(days|month)-(\d+)$/.exec(String(id));
    if (!match) continue;
    const n = Number(match[2]);
    best = Math.max(best, match[1] === 'days' ? n : n * DAYS_PER_MILESTONE_MONTH);
  }
  return best;
}

/** The tier for a milestone-days value. Never decreases as milestones only get added. */
export function avatarTierFor(milestoneDays) {
  const n = Number.isFinite(milestoneDays) && milestoneDays > 0 ? milestoneDays : 0;
  let current = AVATAR_TIERS[0];
  for (const tier of AVATAR_TIERS) if (tier.from <= n) current = tier;
  return current;
}

/**
 * The next tier above the given day count, or null at the top. `inDays` counts whole days still to go.
 * Presentation only: the "next upgrade" line of the daily flame card.
 */
export function nextAvatarTier(days) {
  const n = Number.isFinite(days) && days > 0 ? days : 0;
  const next = AVATAR_TIERS.find((tier) => tier.from > n);
  return next ? { id: next.id, from: next.from, inDays: next.from - Math.floor(n) } : null;
}

/**
 * Everything the view needs, computed from plain inputs.
 * `elapsedDays` (whole days since the time anchor, daily mode only) also lifts the flame, so the days
 * after the first 48 hours count as upgrades even before the morning confirmation. The flame follows
 * the higher of that and the highest milestone, so it never goes down while milestones are added.
 */
export function bodyOverview({ streakDays, unlockedIds, elapsedDays = 0 }) {
  const milestoneDays = milestoneDaysOf(unlockedIds);
  const effectiveDays = Math.max(milestoneDays, Number.isFinite(elapsedDays) ? Math.max(0, Math.floor(elapsedDays)) : 0);
  return {
    avatar: avatarTierFor(effectiveDays),
    effectiveDays,
    milestoneDays,
    systems: SYSTEM_IDS.map((id) => ({ id, stage: stageFor(id, streakDays) })),
  };
}
