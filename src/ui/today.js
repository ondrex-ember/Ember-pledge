// "Dnes" view: daily check-in, current streak and the relapse-mode switch.
// Talks to storage only through src/data/db.js (MRD 7.3); all rules live in src/domain.

import { cs, formatDate, formatDateTime } from '../i18n/cs.js';
import { STORE, getAll, getProfile, putRecord, saveCheckin, saveProfile } from '../data/db.js';
import { anchorOf, instantOf } from '../domain/anchor.js';
import { localDate, summarize } from '../domain/streak.js';
import { reachedThreshold } from '../domain/profile.js';
import { runDayOf, shouldPromptRiskDay } from '../domain/risk.js';
import { buildCheckin, profileWithRelapseMode, relapseModeOf } from '../domain/today.js';
import { RELAPSE_MODES } from '../domain/streak.js';
import { checkinForm } from './checkin-form.js';
import { slipSection } from './slip.js';
import { syncQuietly } from './achievements-sync.js';
import { el } from './dom.js';

const t = cs.today;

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
  const rc = cs.risk.card;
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
  container.append(el('h2', {}, cs.views.today.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, cs.errors.storage));
    return;
  }

  const body = el('div', { id: 'today-body' });
  const status = el('p', { id: 'today-message', role: 'status' });
  container.append(status, body);

  // Views are re-created on every route change; `body.isConnected` tells a stale async
  // continuation that the user has already navigated away.
  async function refresh(message = '') {
    const today = localDate(new Date());
    const [checkins, relapses, profile] = await Promise.all([
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getProfile(db),
    ]);
    if (!body.isConnected) return;

    const mode = relapseModeOf(profile);
    const summary = summarize({ checkins, relapses, relapseMode: mode, today });
    const existing = checkins.find((checkin) => checkin.date === today) ?? null;
    const prompt = shouldPromptRiskDay(profile, runDayOf({ checkins, relapses, today }));

    status.textContent = message;
    const threshold = reachedThreshold(profile, summary.streak.days);
    const greeting = profile?.avatar_name ? [el('p', { id: 'avatar-greeting' }, t.greeting(profile.avatar_name))] : [];
    const thresholdNote = threshold ? [el('p', { id: 'threshold-note', class: 'notice-soft' }, t.thresholdNote(threshold))] : [];
    body.replaceChildren(
      ...greeting,
      summarySection(summary),
      ...thresholdNote,
      ...(prompt ? [riskSection({ prompt })] : []),
      checkinForm({
        existing,
        date: today,
        heading: existing ? t.formHeadingEdit : t.formHeading,
        onSubmit: (values) =>
          run(async () => {
            await saveCheckin(db, buildCheckin(values, { existing, newId }));
            await refresh(t.saved + (await unlockedNote()));
          }),
      }),
      ...(prompt ? [] : [riskSection({ prompt })]),
      slipSection({
        anchorMs: anchorOf({ profile, relapses })?.ms ?? null,
        onSave: (event) =>
          run(async () => {
            await putRecord(db, STORE.RELAPSE_EVENTS, event);
            const note = await unlockedNote();
            await refresh(t.slip.saved(formatDateTime(instantOf(event.occurred_at))) + note);
          }, t.slip.failed),
      }),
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
    return fresh.length > 0 ? ` ${cs.achievements.newlyUnlocked(fresh.map(cs.achievements.name))}` : '';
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
