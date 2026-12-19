// "Dnes" view: the hero (date, painted flame, confirmed days or the hour block of the first 48 hours), yesterday's
// confirmation (a day is confirmed only after it is over, MRD 4.2a), the quick actions, the miniature of the home, the
// current streak, series and hours, drinks, and the relapse-mode switch.
// Talks to storage only through src/data/db.js (MRD 7.3); all rules live in src/domain; the shared reading of the run
// is src/ui/run-snapshot.js.

import { msg, formatDate, formatDateTime } from '../i18n/index.js';
import { STORE, getAll, getProfile, putRecord, saveCheckin, saveProfile } from '../data/db.js';
import { instantOf } from '../domain/anchor.js';
import { gameState } from '../domain/game.js';
import { localDate } from '../domain/streak.js';
import { reachedThreshold } from '../domain/profile.js';
import { runDayOf, shouldPromptRiskDay } from '../domain/risk.js';
import { hourlyState } from '../domain/body-hours.js';
import {
  buildCheckin,
  morningReview,
  profileWithAbstinenceStart,
  profileWithRelapseMode,
  relapseModeOf,
} from '../domain/today.js';
import { RELAPSE_MODES } from '../domain/streak.js';
import { systemOf } from '../domain/units.js';
import { VIEW_TICK_MS, bodyDisclaimer, safetyStrip } from './body-parts.js';
import { runFlame, stopFlameLoops } from './flame-avatar.js';
import { syncHoursBlock } from './hours-block.js';
import { morningCard } from './morning.js';
import { loadRunSnapshot } from './run-snapshot.js';
import { seriesCard } from './series.js';
import { slipSection } from './slip.js';
import { redrawHeroFlame, syncDayProgress, syncSince, todayActions, todayHero } from './today-hero.js';
import { worldPortal } from './world-portal.js';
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

/** @returns {(() => void) | null} the function that stops the view's timers when the view is left */
export function renderToday(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.today.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return null;
  }

  const body = el('div', { id: 'today-body' });
  const status = el('p', { id: 'today-message', role: 'status' });
  container.append(status, body);

  // What the last draw showed: a tick compares the clock with it and redraws only when something visible changed.
  let rendered = null;
  let timer = null;
  let disposed = false;

  // Views are re-created on every route change; `body.isConnected` (and `disposed`) tell a stale async
  // continuation that the user has already navigated away.
  async function refresh(message = '') {
    const nowMs = Date.now();
    const [snapshot, checkins, relapses, catalog] = await Promise.all([
      loadRunSnapshot(db, nowMs),
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getAll(db, STORE.BAR_DRINKS),
    ]);
    // Everything below is synchronous: a view that was left meanwhile draws nothing (and starts no flame loop).
    if (disposed || !body.isConnected) return;
    // The page is drawn again: the frame loop of the previous hero flame stops now, not on its next tick.
    stopFlameLoops();

    const { profile, anchor, state, summary, tier, mood, game, homeDays, running } = snapshot;
    const today = localDate(new Date(nowMs));
    const mode = relapseModeOf(profile);
    const review = morningReview({ checkins, relapses, profile, today });
    const system = systemOf(profile);
    const prompt = shouldPromptRiskDay(profile, runDayOf({ checkins, relapses, today }));

    status.textContent = message;
    rendered = { today, mode: state.mode, chapter: state.chapter?.id ?? null, days: state.mode === 'days' ? state.days : null, anchorMs: anchor?.ms ?? null, snapshot, tierId: tier.id, mood };
    const threshold = reachedThreshold(profile, summary.streak.days);
    const thresholdNote = threshold ? [el('p', { id: 'threshold-note', class: 'notice-soft' }, t.thresholdNote(threshold))] : [];
    const saveRelapse = (event) =>
      run(async () => {
        await putRecord(db, STORE.RELAPSE_EVENTS, event);
        const note = await unlockedNote();
        await refresh(t.slip.saved(formatDateTime(instantOf(event.occurred_at))) + note);
      }, t.slip.failed);

    // The miniature of the home has its own flame, drawn without a frame loop: Dnes keeps exactly one running flame.
    const portalFlame = runFlame({ state, game, tierId: tier.id, mood, animate: false });

    // What waits for an answer (yesterday) sits right under the hero; otherwise the home tile does, as in the mockup.
    const pending = review?.status === 'unrecorded';
    const morning = review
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
      : [];
    const portal = worldPortal({ homeDays, tierId: portalFlame.tierId, avatar: portalFlame.avatar });

    body.replaceChildren(
      // 155 / 112 comes before the picture while it is due (until 72 h after the last drink).
      ...(state.safetyStrip ? [safetyStrip()] : []),
      todayHero({ nowMs, name: profile?.avatar_name ?? '', state, summary, game, tierId: tier.id, mood, pendingYesterday: pending }),
      ...(pending ? [...morning, portal] : [portal, ...morning]),
      todayActions({ db, episode: running, nowMs, onSlip: openSlip }),
      // The hour block (first 48 hours) is body content: the disclaimer is always shown with it (MRD 12.35).
      ...(state.mode === 'hours' ? [bodyDisclaimer()] : []),
      summarySection(summary),
      ...thresholdNote,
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

  /** "Dal/a jsem si": opens the form of the slip card further down and moves the focus there. */
  function openSlip() {
    const card = body.querySelector('#slip-card');
    if (!card) return;
    card.open = true;
    card.scrollIntoView({ block: 'start' });
    card.querySelector('summary')?.focus();
  }

  /** True while the person is typing in a form of this view; a redraw then waits for the next tick. */
  function editing() {
    const active = document.activeElement;
    return Boolean(active && body.contains(active) && active.matches('input, textarea, select'));
  }

  // Keeps the date, the time and the hour block moving; a new chapter, mode, day or date redraws.
  function tick() {
    if (disposed || !body.isConnected) {
      clearInterval(timer);
      return;
    }
    if (rendered === null) return;
    const nowMs = Date.now();
    const state = hourlyState({ anchorMs: rendered.anchorMs, nowMs });
    const changed =
      localDate(new Date(nowMs)) !== rendered.today ||
      state.mode !== rendered.mode ||
      (state.chapter?.id ?? null) !== rendered.chapter ||
      (state.mode === 'days' ? state.days : null) !== rendered.days;
    if (changed) {
      if (!editing()) refresh().catch(() => {});
      return;
    }
    const hero = body.querySelector('#today-hero');
    if (!hero) return;
    if (state.mode === 'hours') {
      if (syncHoursBlock(hero.querySelector('#hours-card'), state)) {
        // A new hour filled in: the flame grows by the hour.
        const { careActions, moments, cravings } = rendered.snapshot;
        const game = gameState({ anchorMs: rendered.anchorMs, nowMs, careActions, moments, cravings });
        redrawHeroFlame(hero, { state, game, tierId: rendered.tierId, mood: rendered.mood });
      }
    } else if (state.mode === 'days') {
      syncSince(hero, { anchorMs: rendered.anchorMs, nowMs });
      syncDayProgress(hero, nowMs);
    }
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

  refresh()
    .then(() => {
      if (!disposed) timer = setInterval(tick, VIEW_TICK_MS);
    })
    .catch(() => {
      if (!disposed && body.isConnected) status.textContent = t.loadFailed;
    });

  return () => {
    disposed = true;
    clearInterval(timer);
    timer = null;
    stopFlameLoops();
  };
}
