// "Dnes" view: yesterday's confirmation (a day is confirmed only after it is over, MRD 4.2a),
// current streak, series and hours, drinks, and the relapse-mode switch.
// Talks to storage only through src/data/db.js (MRD 7.3); all rules live in src/domain.

import { msg, formatDate, formatDateTime } from '../i18n/index.js';
import { STORE, getAll, getProfile, putRecord, saveCheckin, saveProfile } from '../data/db.js';
import { anchorOf, instantOf } from '../domain/anchor.js';
import { localDate, summarize } from '../domain/streak.js';
import { reachedThreshold } from '../domain/profile.js';
import { runDayOf, shouldPromptRiskDay } from '../domain/risk.js';
import {
  buildCheckin,
  morningReview,
  profileWithAbstinenceStart,
  profileWithRelapseMode,
  relapseModeOf,
} from '../domain/today.js';
import { RELAPSE_MODES } from '../domain/streak.js';
import { runningEpisode } from '../domain/craving.js';
import { systemOf } from '../domain/units.js';
import { cravingCard, loadCravings } from './craving.js';
import { morningCard } from './morning.js';
import { seriesCard } from './series.js';
import { slipSection } from './slip.js';
import { syncQuietly } from './achievements-sync.js';
import { el } from './dom.js';

const t = msg.today;

function newId() {
  return globalThis.crypto.randomUUID();
}

function summarySection(summary) {
  const { streak, todayStatus, latestLapse, confirmedDays } = summary;
  const section = el('section', { class: 'card', 'aria-labelledby': 'today-summary' });
  section.append(el('h3', { id: 'today-summary' }, t.summaryHeading));

  section.append(el('p', { class: 'big', id: 'streak-days' }, streak.days > 0 ? t.streak(streak.days) : t.streakNone));
  if (streak.unrecorded > 0) section.append(el('p', { class: 'muted' }, t.streakUnrecorded(streak.unrecorded)));
  if (streak.lapses > 0) section.append(el('p', { class: 'muted' }, t.streakLapses(streak.lapses)));
  section.append(el('p', { id: 'confirmed-days' }, t.confirmed(confirmedDays)));
  section.append(el('p', { id: 'today-status', 'data-status': todayStatus }, t.status[todayStatus]));

  if (latestLapse) {
    const text =
      latestLapse.outcome === 'multi_day'
        ? t.lapse.multi_day(formatDate(latestLapse.end), latestLapse.days)
        : t.lapse[latestLapse.outcome](formatDate(latestLapse.end));
    section.append(el('p', { class: 'muted', id: 'latest-lapse' }, text));
  }
  return section;
}

function riskSection({ prompt }) {
  const rc = msg.risk.card;
  return el(
    'section',
    { class: prompt ? 'card notice' : 'card', id: 'risk-card', 'aria-labelledby': 'risk-card-h' },
    el('h3', { id: 'risk-card-h' }, rc.heading),
    el('p', {}, prompt ? rc.promptText : rc.text),
    el('p', {}, el('a', { href: '#/dotaznik', id: 'risk-link' }, rc.link))
  );
}

function modeSection({ mode, onChange }) {
  const details = el('details', { class: 'card' }, el('summary', {}, t.modeSummary), el('p', {}, t.modeIntro));
  const fieldset = el('fieldset', {});
  for (const value of RELAPSE_MODES) {
    const input = el('input', { type: 'radio', name: 'relapse_mode', value, checked: value === mode });
    input.addEventListener('change', () => onChange(value));
    fieldset.append(el('label', { class: 'choice' }, input, ` ${t.modeLabels[value]}`));
  }
  details.append(fieldset, el('p', { class: 'muted' }, t.modeNote));
  return details;
}

export function renderToday(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.today.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const body = el('div', { id: 'today-body' });
  const status = el('p', { id: 'today-message', role: 'status' });
  container.append(status, body);

  // Views are re-created on every route change; `body.isConnected` tells a stale async
  // continuation that the user has already navigated away.
  async function refresh(message = '') {
    const nowMs = Date.now();
    const today = localDate(new Date(nowMs));
    const [checkins, relapses, profile, catalog, cravings] = await Promise.all([
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getProfile(db),
      getAll(db, STORE.BAR_DRINKS),
      loadCravings(db, nowMs),
    ]);
    if (!body.isConnected) return;

    const mode = relapseModeOf(profile);
    const summary = summarize({ checkins, relapses, relapseMode: mode, today });
    const review = morningReview({ checkins, relapses, profile, today });
    const anchor = anchorOf({ profile, relapses });
    const system = systemOf(profile);
    const prompt = shouldPromptRiskDay(profile, runDayOf({ checkins, relapses, today }));

    status.textContent = message;
    const threshold = reachedThreshold(profile, summary.streak.days);
    const greeting = profile?.avatar_name ? [el('p', { id: 'avatar-greeting' }, t.greeting(profile.avatar_name))] : [];
    const thresholdNote = threshold ? [el('p', { id: 'threshold-note', class: 'notice-soft' }, t.thresholdNote(threshold))] : [];
    const saveRelapse = (event) =>
      run(async () => {
        await putRecord(db, STORE.RELAPSE_EVENTS, event);
        const note = await unlockedNote();
        await refresh(t.slip.saved(formatDateTime(instantOf(event.occurred_at))) + note);
      }, t.slip.failed);

    body.replaceChildren(
      ...greeting,
      ...(review
        ? [
            morningCard({
              review,
              anchorMs: anchor?.ms ?? null,
              catalog,
              system,
              onConfirm: async () => {
                // errors reach the card, which shows its own message
                await saveCheckin(
                  db,
                  buildCheckin({ date: review.date, abstinent: true, mood: null, symptoms: [], notes: '' }, { existing: null, newId, today })
                );
                const note = await unlockedNote();
                // the answer is saved; a failed reload must not look like a failed save
                refresh(t.morning.saved + note).catch(() => {
                  if (body.isConnected) status.textContent = t.loadFailed;
                });
              },
              onRelapse: saveRelapse,
              onDetails: (values) =>
                run(async () => {
                  await saveCheckin(db, buildCheckin(values, { existing: review.checkin, newId, today }));
                  await refresh(t.saved + (await unlockedNote()));
                }),
            }),
          ]
        : []),
      summarySection(summary),
      ...thresholdNote,
      cravingCard({ db, episode: runningEpisode(cravings), nowMs }),
      ...(prompt ? [riskSection({ prompt })] : []),
      seriesCard({
        anchorMs: anchor?.ms ?? null,
        nowMs,
        onStart: async () => {
          const startMs = Date.now();
          await saveProfile(db, profileWithAbstinenceStart(await getProfile(db), startMs, startMs));
          await refresh(t.series.saved);
        },
      }),
      ...(prompt ? [] : [riskSection({ prompt })]),
      slipSection({ anchorMs: anchor?.ms ?? null, catalog, system, onSave: saveRelapse }),
      modeSection({
        mode,
        onChange: (value) =>
          run(async () => {
            await saveProfile(db, profileWithRelapseMode(await getProfile(db), value));
            await refresh(t.modeSaved);
          }),
      })
    );
  }

  /** Stores new milestones and returns a sentence about them (or ''). */
  async function unlockedNote() {
    const fresh = await syncQuietly(db);
    return fresh.length > 0 ? ` ${msg.achievements.newlyUnlocked(fresh.map(msg.achievements.name))}` : '';
  }

  async function run(action, failure = t.saveFailed) {
    try {
      await action();
    } catch {
      // No details on purpose: validation errors must not echo user data (MRD 6.2).
      if (body.isConnected) status.textContent = failure;
    }
  }

  refresh().catch(() => {
    if (body.isConnected) status.textContent = t.loadFailed;
  });
}
