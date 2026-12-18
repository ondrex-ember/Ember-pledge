// Svět view (hash #/svet, formerly "Tělo a plamen"): the flame in its home, the keeper's needs, the world card and the
// forms. The overview of the body systems moved to Pokrok > Tělo in build 28 (src/ui/body-systems.js, MRD 12.35), the hour
// chapter of the first 48 hours (chapter, time, strip, countdown) to Dnes in build 29 (src/ui/hours-block.js). Reads storage
// only through src/data/db.js; all rules live in src/domain/*; the shared reading of the run is src/ui/run-snapshot.js.

import { msg } from '../i18n/index.js';
import { STORE, getAll, getProfile, putRecord, saveProfile } from '../data/db.js';
import { avatarTierFor, nextAvatarTier } from '../domain/body.js';
import { buildMoment, currentMood, hourlyState } from '../domain/body-hours.js';
import { minutesOf } from '../domain/craving.js';
import { gameState, needWindow } from '../domain/game.js';
import { SCENE_TOTAL, sceneDays } from '../domain/scene.js';
import { profileWithAbstinenceStart } from '../domain/today.js';
import { VIEW_TICK_MS, bodyDisclaimer, safetyStrip } from './body-parts.js';
import { toggleCareNeed } from './care.js';
import { cravingCard, cravingEntry } from './craving.js';
import { el } from './dom.js';
import { runFlame, stopFlameLoops } from './flame-avatar.js';
import { needsCard, syncNeedsCard } from './needs.js';
import { worldCard, syncWorldCard } from './world.js';
import { warmCatalog } from './catalog-cache.js';
import { loadRunSnapshot, rememberHome } from './run-snapshot.js';
import { sceneStage, updateStage } from './scene-stage.js';

const t = msg.body;

// A craving that passed is mentioned on Tělo for a while; the spark burst plays once per craving.
const CRAVING_NOTE_MS = 15 * 60_000;
let lastBurstSeenMs = 0;

const h = msg.body.hours;

function newId() {
  return globalThis.crypto.randomUUID();
}

/** `YYYY-MM-DDTHH:MM` in local time, the value format of <input type="datetime-local">. */
function localInputValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Kdy byla poslední sklenice?" Used as the entry card and, collapsed, as a correction. */
function startForm({ nowMs, prefillMs, collapsed, onSave }) {
  const input = el('input', { id: 'start-input', name: 'start', type: 'datetime-local', max: localInputValue(nowMs), required: true });
  if (prefillMs) input.value = localInputValue(prefillMs);
  const message = el('p', { id: 'start-error', role: 'alert' });
  const form = el(
    'form',
    { id: 'start-form' },
    el('p', {}, el('label', { for: 'start-input' }, `${h.start.label} `), input),
    message,
    el('p', { class: 'actions' }, el('button', { type: 'submit', id: 'start-save' }, h.start.save))
  );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    if (input.value === '') {
      message.textContent = h.start.needTime;
      return;
    }
    try {
      await onSave(new Date(input.value).getTime());
    } catch (error) {
      message.textContent = h.start.errors[error?.code] ?? h.start.errors.invalid;
    }
  });
  if (collapsed) {
    return el('details', { class: 'card', id: 'start-card' }, el('summary', {}, h.start.heading), form);
  }
  return el(
    'section',
    { class: 'card', id: 'start-card', 'aria-labelledby': 'start-h' },
    el('h3', { id: 'start-h' }, h.start.heading),
    el('p', {}, h.start.text),
    form,
    el('p', { class: 'muted' }, h.start.none)
  );
}

function momentForm({ nowMs, onSave }) {
  const mood = el('select', { id: 'moment-mood', name: 'mood' }, el('option', { value: '' }, h.moment.moodNone));
  for (let n = 1; n <= 5; n += 1) mood.append(el('option', { value: String(n) }, msg.today.moodOption(n)));
  const severity = el('select', { id: 'moment-severity', name: 'severity' });
  for (let n = 1; n <= 5; n += 1) severity.append(el('option', { value: String(n) }, String(n)));
  const at = el('input', { id: 'moment-at', name: 'at', type: 'datetime-local', max: localInputValue(nowMs) });
  const message = el('p', { id: 'moment-message', role: 'status' });
  const form = el(
    'form',
    { id: 'moment-form' },
    el('p', {}, h.moment.intro),
    el('p', {}, el('label', { for: 'moment-mood' }, `${h.moment.mood} `), mood),
    el('p', {}, el('label', { for: 'moment-symptom' }, `${h.moment.symptom} `), el('input', { id: 'moment-symptom', name: 'symptom', type: 'text', maxlength: '80' })),
    el('p', {}, el('label', { for: 'moment-severity' }, `${h.moment.severity} `), severity),
    el('p', {}, el('label', { for: 'moment-notes' }, h.moment.notes), el('br'), el('textarea', { id: 'moment-notes', name: 'notes', rows: '2', maxlength: '2000' })),
    el('p', {}, el('label', { for: 'moment-at' }, `${h.moment.when} `), at),
    message,
    el('p', { class: 'actions' }, el('button', { type: 'submit', id: 'moment-save' }, h.moment.save))
  );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const moodValue = form.elements.mood.value;
    try {
      const nowAtSubmit = Date.now();
      const record = buildMoment(
        {
          atMs: at.value === '' ? nowAtSubmit : new Date(at.value).getTime(),
          nowMs: nowAtSubmit,
          mood: moodValue === '' ? null : Number(moodValue),
          symptoms: [{ name: form.elements.symptom.value, severity: Number(severity.value) }],
          notes: form.elements.notes.value,
        },
        { newId }
      );
      await onSave(record);
      form.reset();
      message.textContent = h.moment.saved;
    } catch (error) {
      message.textContent = error?.code === 'empty' ? h.moment.empty : (h.moment.errors[error?.code] ?? h.moment.failed);
    }
  });
  return el('details', { class: 'card', id: 'moment-card' }, el('summary', {}, h.moment.heading), form);
}

/** Daily phase: says that the hourly journey is over and what the next day-based upgrade is. */
function dailyPhaseNotes(effectiveDays) {
  const next = nextAvatarTier(effectiveDays);
  return [
    el('p', { class: 'phase-note', id: 'avatar-phase' }, el('strong', {}, `${t.avatar.phaseHeading}. `), t.avatar.phaseEntered),
    el('p', { class: 'muted', id: 'avatar-next' }, next ? t.avatar.nextUpgrade(t.avatar.tiers[next.id].name, next.inDays) : t.avatar.topTier),
  ];
}

/**
 * Svět in the first 48 hours: the picture of the home with the name of the chapter and what the picture shows. The chapter,
 * the time since the last drink, the strip and the countdown are on Dnes (src/ui/hours-block.js), reached by the link.
 */
function hoursSceneCard(state, scene) {
  const chapter = h.chapters[state.chapter.id];
  return el(
    'section',
    { class: 'card avatar-card', id: 'avatar-card', 'data-mode': 'hours', 'data-chapter': state.chapter.id, 'aria-labelledby': 'avatar-h' },
    el('h3', { id: 'avatar-h' }, t.avatar.heading),
    scene,
    el('p', { class: 'big', id: 'avatar-name' }, chapter.name),
    el('p', { class: 'muted', id: 'hours-scene' }, `${h.sceneLabel}: ${chapter.scene}`),
    el('p', { class: 'muted', id: 'hours-today-link' }, el('a', { href: '#/dnes' }, h.todayLink)),
    el('p', { class: 'muted' }, h.flameNote)
  );
}

/** @returns {(() => void) | null} the function that stops the view's timers when the view is left */
export function renderBody(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.body.title));

  // The disclaimer is part of the view, always visible, not dismissable and not collapsed (a shared component: body-parts.js).
  container.append(bodyDisclaimer());

  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return null;
  }
  const body = el('div', { id: 'body-content' });
  container.append(body);

  let rendered = { mode: null, chapter: null, anchorMs: null, windowStart: null, hoursDone: 0, fuel: 0, mood: null, milestoneDays: 0, tierId: 'spark', name: '', careActions: [], moments: [], cravings: [], confirmedDays: 0, sceneDays: 0 };
  let timer = null;
  let disposed = false;

  /** The animated flame for `state`; `game` supplies fuel and scale. The keeper is part of the home picture, not of the flame. */
  function flameFor(state, game, { burst = false } = {}) {
    return runFlame({ state, game, tierId: rendered.tierId, mood: rendered.mood, burst });
  }

  /** One description of the whole picture for assistive technology: flame, days, keeper and the home. */
  function stageLabel(state, avatar, game) {
    const days = state.mode === 'hours' || state.mode === 'days' ? t.avatar.daysLabel(state.days) : null;
    const keeper = game.mode === 'none' ? null : t.game.keeperAlt(game.pose);
    const count = Math.max(0, rendered.sceneDays);
    return [avatar.getAttribute('aria-label'), days, keeper, msg.scene.stageAlt(count, SCENE_TOTAL)].filter(Boolean).join('. ');
  }

  const daysText = (state) => (state.mode === 'hours' || state.mode === 'days' ? t.avatar.daysLabel(state.days) : '');

  /** The home picture with the flame in it, the keeper where the newest need happens, and the days line under it. */
  function drawScene(state, game, { burst = false } = {}) {
    const { tierId, avatar } = flameFor(state, game, { burst });
    const days = daysText(state);
    const stage = sceneStage({
      visualDay: rendered.sceneDays + 1,
      tierId,
      avatar,
      lastNeed: game.mode === 'none' ? null : game.lastNeed,
      label: stageLabel(state, avatar, game),
      days: state.mode === 'hours' || state.mode === 'days' ? state.days : null,
    });
    return el('figure', { class: 'scene-figure', id: 'scene-figure' }, stage, ...(days === '' ? [] : [el('p', { class: 'scene-days', id: 'scene-days' }, days)]));
  }

  /** Updates the flame and the keeper of the picture in place (no redraw of the room). */
  function updateScene(state, game, { burst = false } = {}) {
    const figure = body.querySelector('#scene-figure');
    const stage = figure?.querySelector('svg.scene-stage');
    if (!stage || Number(stage.getAttribute('data-visual-day')) !== rendered.sceneDays + 1) {
      figure?.replaceWith(drawScene(state, game, { burst }));
      return;
    }
    const { tierId, avatar } = flameFor(state, game, { burst });
    updateStage(stage, { visualDay: rendered.sceneDays + 1, tierId, avatar, lastNeed: game.mode === 'none' ? null : game.lastNeed, label: stageLabel(state, avatar, game) });
    if (state.mode === 'hours' || state.mode === 'days') stage.setAttribute('data-days', String(state.days));
    const line = figure.querySelector('#scene-days');
    if (line) line.textContent = daysText(state);
  }

  /** Re-reads the records the game depends on and updates the flame and the needs card in place. */
  async function refreshGame({ burst = false } = {}) {
    const [careActions, moments, cravings] = await Promise.all([getAll(db, STORE.CARE_ACTIONS), getAll(db, STORE.BODY_MOMENTS), getAll(db, STORE.CRAVING_EPISODES)]);
    if (!body.isConnected || rendered.anchorMs === null) return;
    const nowMs = Date.now();
    const state = hourlyState({ anchorMs: rendered.anchorMs, nowMs });
    if (state.mode !== rendered.mode) {
      await load();
      return;
    }
    const game = gameState({ anchorMs: rendered.anchorMs, nowMs, careActions, moments, cravings });
    rendered = { ...rendered, fuel: game.fuel, mood: currentMood(moments, rendered.anchorMs), careActions, moments, cravings };
    updateScene(state, game, { burst });
    syncNeedsCard(body.querySelector('#needs-card'), game);
  }

  /** Tick a need on (a new care action) or take the tick back (removes this window's actions of that need). */
  async function toggleNeed(need) {
    const toggled = await toggleCareNeed(db, { anchorMs: rendered.anchorMs, need, nowMs: Date.now() });
    if (!toggled) return;
    await refreshGame({ burst: toggled.wasOpen });
  }
  const onToggleNeed = (need) => toggleNeed(need).catch(() => load().catch(() => {}));

  async function saveStart(atMs) {
    const nowMs = Date.now();
    await saveProfile(db, profileWithAbstinenceStart(await getProfile(db), atMs, nowMs));
    await load(h.start.saved);
  }

  async function load(message = '') {
    const snapshot = await loadRunSnapshot(db);
    // Everything below is synchronous: a view that was left meanwhile draws nothing (and starts no flame loop).
    if (disposed || !body.isConnected) return;
    const { nowMs, profile, anchor, state, summary, overview, tier, mood, game, homeDays, running, moments, careActions, cravings } = snapshot;
    const tierText = t.avatar.tiers[tier.id];
    // A craving that just passed: one spark burst (once per craving) and a short note.
    const justPassed = game.lastPassed && nowMs - game.lastPassed.endedAtMs < CRAVING_NOTE_MS ? game.lastPassed : null;
    const burst = justPassed !== null && justPassed.endedAtMs > lastBurstSeenMs && game.fuel > 0;
    if (justPassed !== null) lastBurstSeenMs = Math.max(lastBurstSeenMs, justPassed.endedAtMs);
    rendered = {
      milestoneDays: overview.milestoneDays,
      mode: state.mode,
      chapter: state.chapter?.id ?? null,
      anchorMs: anchor?.ms ?? null,
      windowStart: game.window?.startMs ?? null,
      hoursDone: state.mode === 'hours' ? Math.floor(state.hours) : 0,
      fuel: game.fuel,
      mood,
      tierId: tier.id,
      name: profile?.avatar_name ?? '',
      careActions,
      moments,
      cravings,
      confirmedDays: summary.confirmedDays,
      sceneDays: homeDays,
    };

    const parts = [];
    const craving = cravingEntry({ db, episode: running, nowMs, headingLevel: 'h4' });
    if (message) parts.push(el('p', { id: 'body-message', role: 'status' }, message));
    if (justPassed) parts.push(el('p', { id: 'craving-passed-note', class: 'notice-soft', role: 'status' }, t.game.cravingPassedNote(minutesOf(justPassed.durationMs))));
    if (running) parts.push(el('p', { id: 'craving-active-note', class: 'muted' }, t.game.cravingActiveNote));

    if (state.mode === 'hours') {
      parts.push(hoursSceneCard(state, drawScene(state, game, { burst })), needsCard(game, { name: rendered.name, onToggle: onToggleNeed, extra: craving }));
      if (state.safetyStrip) parts.push(safetyStrip());
      // The world (the home and the collection as one) is there from the first moment, also after a lapse (it never shrinks).
      parts.push(worldCard({ days: homeDays }));
    } else {
      parts.push(
        el(
          'section',
          { class: 'card avatar-card', id: 'avatar-card', 'data-mode': state.mode, 'aria-labelledby': 'avatar-h' },
          el('h3', { id: 'avatar-h' }, t.avatar.heading),
          drawScene(state, game, { burst }),
          el('p', { class: 'big', id: 'avatar-name' }, tierText.name),
          el('p', {}, tierText.text),
          ...(state.mode === 'days' ? dailyPhaseNotes(overview.effectiveDays) : []),
          el('p', { class: 'muted' }, t.avatar.note)
        )
      );
      if (state.mode === 'days') parts.push(needsCard(game, { name: rendered.name, onToggle: onToggleNeed, extra: craving }), worldCard({ days: homeDays }));
      if (state.mode === 'none') parts.push(cravingCard({ db, episode: running, nowMs }), startForm({ nowMs, prefillMs: null, collapsed: false, onSave: saveStart }));
      if (state.safetyStrip) parts.push(safetyStrip());
    }
    // The overview of the body systems and its sources lives under Pokrok > Tělo since build 28.
    parts.push(el('p', { class: 'muted', id: 'body-systems-link' }, el('a', { href: '#/pokrok/telo' }, t.systemsLink)));

    if (state.mode !== 'none') {
      parts.push(
        momentForm({
          nowMs,
          onSave: async (record) => {
            await putRecord(db, STORE.BODY_MOMENTS, record);
            await refreshGame();
          },
        })
      );
      if (anchor.source === 'profile') {
        parts.push(startForm({ nowMs, prefillMs: anchor.ms, collapsed: true, onSave: saveStart }));
      }
    }
    body.replaceChildren(...parts);
    if (body.querySelector('#world-card')) warmCatalog({ days: homeDays });
  }

  // Keeps the countdown and the progress bar moving; a new chapter or mode re-renders.
  function tick() {
    if (disposed || !body.isConnected) {
      clearInterval(timer);
      return;
    }
    if (rendered.anchorMs === null) return;
    const nowMs = Date.now();
    const state = hourlyState({ anchorMs: rendered.anchorMs, nowMs });
    const windowStart = needWindow({ mode: state.mode, anchorMs: rendered.anchorMs, nowMs })?.startMs ?? null;
    // A new chapter, the 48 h switch or a renewed needs window (every 6 h, or midnight in daily mode) redraws everything.
    if (state.mode !== rendered.mode || (state.chapter?.id ?? null) !== rendered.chapter || windowStart !== rendered.windowStart) {
      load().catch(() => {});
      return;
    }
    const game = gameState({ anchorMs: rendered.anchorMs, nowMs, careActions: rendered.careActions, moments: rendered.moments, cravings: rendered.cravings });
    // A new day of progress passed while the view is open: the home picture and its card are redrawn (open forms stay).
    const homeDays = sceneDays({ anchorMs: rendered.anchorMs, nowMs, confirmedDays: rendered.confirmedDays, bestDays: rendered.sceneDays });
    if (homeDays !== rendered.sceneDays) {
      rendered.sceneDays = homeDays;
      if (syncWorldCard(body, { days: homeDays })) warmCatalog({ days: homeDays });
      updateScene(state, game);
      rememberHome(db, homeDays).catch(() => {});
    }
    syncNeedsCard(body.querySelector('#needs-card'), game);
    if (state.mode === 'days') {
      // A new whole day passed while the view is open: update the line and the labels in place (no re-render, so an open form is kept).
      const stage = body.querySelector('#avatar-card svg.scene-stage');
      if (stage && Number(stage.getAttribute('data-days')) !== state.days) {
        if (avatarTierFor(Math.max(rendered.milestoneDays, state.days)).id !== rendered.tierId) {
          // The new day lifts the flame to the next tier: redraw the card (it also refreshes the "next upgrade" line).
          load().catch(() => {});
          return;
        }
        const nextEl = body.querySelector('#avatar-next');
        const next = nextAvatarTier(Math.max(rendered.milestoneDays, state.days));
        if (nextEl) nextEl.textContent = next ? t.avatar.nextUpgrade(t.avatar.tiers[next.id].name, next.inDays) : t.avatar.topTier;
        updateScene(state, game);
      }
      return;
    }
    if (state.mode !== 'hours') return;
    // A new hour filled in: the flame grows by the hour, so the picture is updated in place.
    const done = Math.floor(state.hours);
    if (done !== rendered.hoursDone) {
      rendered.hoursDone = done;
      updateScene(state, game);
    }
  }

  load()
    .then(() => {
      if (!disposed) timer = setInterval(tick, VIEW_TICK_MS);
    })
    .catch(() => {
      if (!disposed && body.isConnected) body.textContent = msg.today.loadFailed;
    });

  return () => {
    disposed = true;
    clearInterval(timer);
    timer = null;
    stopFlameLoops();
  };
}
