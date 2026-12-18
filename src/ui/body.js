// Svět view (hash #/svet, formerly "Tělo a plamen"): the flame in its home, the hour chapters of the first 48 hours,
// the keeper's needs, the world card and the forms. The overview of the body systems moved to Pokrok > Tělo in
// build 28 (src/ui/body-systems.js, MRD 12.35). Reads storage only through src/data/db.js; all rules live in
// src/domain/*; the shared reading of the run is src/ui/run-snapshot.js.

import { msg } from '../i18n/index.js';
import { STORE, getAll, getProfile, putRecord, saveProfile } from '../data/db.js';
import { REFERENCES, avatarTierFor, nextAvatarTier } from '../domain/body.js';
import { buildMoment, currentMood, hourCells, hourlyState, sparkCount, splitDuration } from '../domain/body-hours.js';
import { minutesOf } from '../domain/craving.js';
import { gameState, needWindow } from '../domain/game.js';
import { SCENE_TOTAL, sceneDays } from '../domain/scene.js';
import { profileWithAbstinenceStart } from '../domain/today.js';
import { VIEW_TICK_MS, bodyDisclaimer, doiLink, safetyStrip } from './body-parts.js';
import { toggleCareNeed } from './care.js';
import { cravingCard, cravingEntry } from './craving.js';
import { el, svg } from './dom.js';
import { keeperGroup } from './keeper.js';
import { needsCard, syncNeedsCard } from './needs.js';
import { worldCard, syncWorldCard } from './world.js';
import { warmCatalog } from './catalog-cache.js';
import { loadRunSnapshot, rememberHome } from './run-snapshot.js';
import { sceneStage, updateStage } from './scene-stage.js';
import { ATLAS, BRAZIER_RECTS, EFFECT, EFFECT_RECTS, FLAME_FRAMES, GLOW_ART, SMOKE_ART, flameLayout, frameAt, hourSpriteScale } from '../domain/flame-art.js';

const t = msg.body;

// Painted "Living Flame" (assets/*.png). The geometry lives in src/domain/flame-art.js; the tier,
// phase, scale, sparks and mood come from the domain layer, this file only draws them.
const SPARKS = { spark: 0, ember: 1, flame: 2, steady: 3, bright: 4, beacon: 6 };
// Spark offsets: [share of the brazier width from the centre, share of the flame height above its foot].
const SPARK_SPOTS = [
  [-0.42, 0.55], [0.45, 0.7], [-0.62, 0.25], [0.62, 0.35], [-0.2, 0.95], [0.25, 1.0],
];
const FRAME_MS = { dim: 190, flicker: 110, rekindle: 140, days: 120 };
const BURST_MS = 1350;
// A craving that passed is mentioned on Tělo for a while; the spark burst plays once per craving.
const CRAVING_NOTE_MS = 15 * 60_000;
let lastBurstSeenMs = 0;

// Hourly mode: the flame grows and flickers by chapter (see HOUR_CHAPTERS.phase).
const HOUR_TIER = { embers: 'spark', storm: 'ember', night: 'ember', peak: 'ember', turn: 'flame' };

let gradientCounter = 0;

/** A crop of an atlas, drawn at (x, y) with size (w, h): a nested <svg> whose viewBox is the cell. */
function sprite(atlas, rect, x, y, w, h, attributes = {}) {
  const [rx, ry, rw, rh] = rect;
  return svg(
    'svg',
    { x: x.toFixed(2), y: y.toFixed(2), width: w.toFixed(2), height: h.toFixed(2), viewBox: `${rx} ${ry} ${rw} ${rh}`, ...attributes },
    svg('image', { href: atlas.href, x: 0, y: 0, width: atlas.width, height: atlas.height })
  );
}

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// The frame loops that are running. A loop stops by itself when its avatar has left the page, and the view that
// made it stops all of them when it is left (stopFlameLoops), so switching tabs never leaves a timer behind.
const flameTimers = new Set();
/** An avatar that never got onto the page (its view was left first) stops after this many ticks. */
const FLAME_DETACHED_TICKS = 5;

export function stopFlameLoops() {
  for (const timer of flameTimers) clearInterval(timer);
  flameTimers.clear();
}

/** Plays the 8 flame frames on one avatar; stops by itself when the avatar leaves the page. */
function startFlameLoop(root, intervalMs) {
  const view = root.querySelector('.flame-sprite');
  if (!view || reducedMotion()) return;
  let step = 0;
  let detachedTicks = 0;
  const stop = () => {
    clearInterval(timer);
    flameTimers.delete(timer);
  };
  const timer = setInterval(() => {
    if (!root.isConnected) {
      // Not yet attached on the first ticks is fine; give up after it was attached once, or after a few ticks without it.
      detachedTicks += 1;
      if (root.dataset.attached === '1' || detachedTicks >= FLAME_DETACHED_TICKS) stop();
      return;
    }
    root.dataset.attached = '1';
    if (document.hidden) return;
    step += 1;
    view.setAttribute('viewBox', frameAt(step).join(' '));
  }, intervalMs);
  flameTimers.add(timer);
}

/**
 * `mode` 'hours' (first 48 h: `scale` from flameScale, `sparks` = one per 8 h, `mood` = light colour of the
 * newest logged mood) or 'days' (tier defaults). `fuel` lights that many of the six coals (done needs and a
 * logged feeling, game.js), `burst` plays the short spark burst on the newest one (only right after the person
 * ticked a need). `pose` ('sit' | 'refresh' | 'rest') adds the keeper of the fire at the left; null draws none.
 * `days` adds a caption under the flame (the constant part when the flame is smaller in daily mode).
 */
export function avatarSvg(tierId, { mode = 'days', phase = null, label = null, scale: scaleOverride = null, sparks = null, mood = null, days = null, fuel = 0, burst = false, pose = null } = {}) {
  const hourly = mode === 'hours';
  const layout = flameLayout(tierId, { mode: hourly ? 'hours' : 'days', spriteScale: hourly && scaleOverride !== null ? hourSpriteScale(scaleOverride) : null });
  const { view, brazier, flame, coals, glow } = layout;
  const sparkTotal = sparks ?? SPARKS[tierId];
  const base = label ?? t.avatar.alt(t.avatar.tiers[tierId].name);
  const withDays = days === null ? base : `${base}. ${t.avatar.daysLabel(days)}`;
  const text = pose === null ? withDays : `${withDays}. ${t.game.keeperAlt(pose)}`;
  const bottom = days === null ? view.ground + 18 : view.height;
  // Daily view: the frame starts just above the content (smoke included), so small tiers do not float in empty space.
  const top = hourly ? 0 : Math.max(0, Math.round(Math.min(layout.tipY - (layout.index <= 1 ? 100 : 30), brazier.y - 10)));
  const root = svg('svg', { class: 'avatar', viewBox: `0 ${top} ${view.width} ${bottom - top}`, role: 'img', 'aria-label': text, 'data-tier': tierId, 'data-phase': phase, 'data-mood': mood, 'data-days': days, 'data-mode': hourly ? 'hours' : 'days', 'data-pose': pose, 'data-brazier-w': brazier.w.toFixed(2), 'data-foot-x': (view.width / 2).toFixed(2), 'data-foot-y': view.ground + 2 });

  gradientCounter += 1;
  const gradientId = `coal-glow-${gradientCounter}`;
  root.append(
    svg('defs', {}, svg('radialGradient', { id: gradientId },
      svg('stop', { offset: 0, 'stop-color': '#fff3bf' }),
      svg('stop', { offset: 0.4, 'stop-color': '#ffa94d', 'stop-opacity': 0.9 }),
      svg('stop', { offset: 1, 'stop-color': '#e8590c', 'stop-opacity': 0 })))
  );

  if (mood !== null) root.append(svg('circle', { class: 'avatar-glow', cx: glow.cx, cy: glow.cy - 40, r: Math.round(view.width * 0.3) }));

  // Warm glow under the flame, smoke above the small tiers and while the flame is still dim.
  const glowSize = 512 * glow.scale;
  root.append(sprite(ATLAS.effects, EFFECT_RECTS[EFFECT.glow], glow.cx - GLOW_ART.cx * glow.scale, glow.cy - GLOW_ART.cy * glow.scale, glowSize, glowSize, { class: 'art-glow' }));
  if (layout.index <= 1 || phase === 'dim') {
    EFFECT.smoke.forEach((cell, i) => {
      const art = SMOKE_ART[i];
      const s = (layout.k * 0.45) * (layout.index === 0 ? 1 : 0.85);
      const x = glow.cx + (i === 0 ? -14 : 12) * layout.k - art.cx * s;
      root.append(svg('g', {}, svg('g', { class: `art-smoke art-smoke-${i + 1}` }, sprite(ATLAS.effects, EFFECT_RECTS[cell], x, layout.tipY - art.bottom * s, 512 * s, 512 * s))));
    });
  }

  const [bx, by, bw, bh] = BRAZIER_RECTS[layout.index];
  root.append(sprite(ATLAS.brazier, [bx, by, bw, bh], brazier.x, brazier.y, brazier.w, brazier.h, { class: 'art-brazier' }));
  root.append(svg('ellipse', { class: 'avatar-bed', cx: view.width / 2, cy: view.ground + 2, rx: brazier.w * 0.5, ry: 4 }));
  if (pose !== null) root.append(keeperGroup(pose, view));

  if (flame) {
    root.append(sprite(ATLAS.flame, FLAME_FRAMES[0], flame.x, flame.y, flame.w, flame.h, { class: 'flame-sprite', 'data-scale': flame.scale }));
  }

  // Fuel coals: lit ones glow, the rest stay as quiet dots. Each lit coal is one done need or the logged feeling.
  const lit = Math.min(Math.max(fuel, 0), coals.length);
  coals.forEach((coal, i) => {
    if (i < lit) {
      root.append(svg('circle', { class: 'coal coal-lit', cx: coal.x.toFixed(1), cy: coal.y.toFixed(1), r: (layout.coalRadius * 2.4).toFixed(1), fill: `url(#${gradientId})` }));
    } else {
      root.append(svg('circle', { class: 'coal coal-off', cx: coal.x.toFixed(1), cy: coal.y.toFixed(1), r: (layout.coalRadius * 0.55).toFixed(1) }));
    }
  });
  if (burst && lit > 0) {
    const coal = coals[lit - 1];
    EFFECT.spark.forEach((cell, i) => {
      const s = layout.k * 0.28;
      root.append(svg('g', { transform: `translate(${(coal.x - 256 * s).toFixed(1)} ${(coal.y - 256 * s).toFixed(1)})` }, svg('g', { class: `coal-burst coal-burst-${i + 1}` }, sprite(ATLAS.effects, EFFECT_RECTS[cell], 0, 0, 512 * s, 512 * s))));
    });
  }

  // Time sparks: exactly `sparkTotal`, procedural. The wrapper carries the position, only the inner group animates.
  const footHeight = Math.max(layout.baseY - layout.tipY, 40 * layout.k);
  for (const [dx, up] of SPARK_SPOTS.slice(0, sparkTotal)) {
    const x = (glow.cx + dx * brazier.w * 0.8).toFixed(1);
    const y = (layout.baseY - up * footHeight).toFixed(1);
    const index = SPARK_SPOTS.findIndex((spot) => spot[0] === dx && spot[1] === up) + 1;
    root.append(svg('g', { transform: `translate(${x} ${y})` }, svg('g', { class: `spark-fx spark-fx-${index}` }, svg('circle', { class: 'avatar-spark', cx: 0, cy: 0, r: 4 }))));
  }
  if (days !== null) root.append(svg('text', { class: 'avatar-days', x: view.width / 2, y: view.caption, 'text-anchor': 'middle' }, t.avatar.daysLabel(days)));

  startFlameLoop(root, FRAME_MS[phase ?? 'days'] ?? FRAME_MS.days);
  return root;
}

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

function formatLeft(ms) {
  const { hours, minutes } = splitDuration(ms);
  return { hours, minutes };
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

const STRIP_CELL = 10;
const STRIP_HEIGHT = 18;
const STRIP_GAP = 2;
/** Extra space before the first cell of each chapter (6, 12, 24 and 36 h). */
const STRIP_CHAPTER_GAP = 5;

/** Daily phase: says that the hourly journey is over and what the next day-based upgrade is. */
function dailyPhaseNotes(effectiveDays) {
  const next = nextAvatarTier(effectiveDays);
  return [
    el('p', { class: 'phase-note', id: 'avatar-phase' }, el('strong', {}, `${t.avatar.phaseHeading}. `), t.avatar.phaseEntered),
    el('p', { class: 'muted', id: 'avatar-next' }, next ? t.avatar.nextUpgrade(t.avatar.tiers[next.id].name, next.inDays) : t.avatar.topTier),
  ];
}

/** 48 cells, one per hour: done, the current one, and the hours still ahead; wider gaps mark chapters. */
function hourStrip(hours) {
  const cells = hourCells(hours);
  const done = cells.filter((cell) => cell.state === 'done').length;
  const chapters = cells.filter((cell) => cell.chapterStart).length;
  const width = cells.length * (STRIP_CELL + STRIP_GAP) - STRIP_GAP + chapters * STRIP_CHAPTER_GAP;
  const root = svg('svg', { class: 'hour-strip', id: 'hour-strip', viewBox: `0 0 ${width} ${STRIP_HEIGHT}`, role: 'img', 'aria-label': h.stripLabel(done, cells.length), 'data-done': done });
  let shift = 0;
  for (const cell of cells) {
    if (cell.chapterStart) shift += STRIP_CHAPTER_GAP;
    root.append(svg('rect', { class: `hs-${cell.state}${cell.chapterStart ? ' hs-chapter' : ''}`, x: cell.index * (STRIP_CELL + STRIP_GAP) + shift, y: 0, width: STRIP_CELL, height: STRIP_HEIGHT, rx: 2 }));
  }
  return root;
}

/** Visible "37 / 48 h" under the strip; the strip itself carries the screen-reader text. */
function stripCaption(hours) {
  return el('p', { class: 'muted strip-caption', id: 'hour-strip-caption', 'aria-hidden': 'true' }, h.stripCaption(Math.floor(Math.min(Math.max(hours, 0), 48)), 48));
}

function hourCard(state, avatar, game, name, onToggle, extra) {
  const chapter = state.chapter;
  const text = h.chapters[chapter.id];
  const left = formatLeft(state.msToNext);
  const nextText = state.nextId === 'daily' ? h.dailyIn(left.hours, left.minutes) : h.nextIn(h.chapters[state.nextId].name, left.hours, left.minutes);
  const whole = Math.floor(state.hours);
  const minutes = Math.floor((state.hours - whole) * 60);

  const card = el(
    'section',
    { class: 'card avatar-card', id: 'hours-card', 'data-chapter': chapter.id, 'data-phase': chapter.phase, 'aria-labelledby': 'hours-h' },
    el('h3', { id: 'hours-h' }, h.heading),
    avatar,
    el('p', { class: 'muted', id: 'hours-chapter-no' }, h.chapterOf(state.index + 1, state.total)),
    el('p', { class: 'big', id: 'hours-chapter' }, text.name),
    el('p', { id: 'hours-lead' }, text.lead),
    el('p', { class: 'muted', id: 'hours-scene' }, `${h.sceneLabel}: ${text.scene}`),
    el('p', { id: 'hours-elapsed' }, h.elapsed(whole, minutes)),
    hourStrip(state.hours),
    stripCaption(state.hours),
    el('p', { class: 'muted', id: 'hours-next' }, nextText),
    el('p', { class: 'body-text', id: 'hours-text' }, text.text),
    el('p', { class: 'muted' }, h.flameNote)
  );

  const sources = el('details', {}, el('summary', {}, t.sourcesSummary));
  const list = el('ul', { class: 'plain-list' });
  for (const key of chapter.refs) list.append(el('li', {}, doiLink(REFERENCES[key]), REFERENCES[key].fullText ? '' : ` ${t.abstractOnly}`));
  sources.append(list);
  card.append(sources);

  return [card, needsCard(game, { name, onToggle, extra })];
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

  let rendered = { mode: null, chapter: null, anchorMs: null, windowStart: null, fuel: 0, mood: null, milestoneDays: 0, tierId: 'spark', name: '', careActions: [], moments: [], cravings: [], confirmedDays: 0, sceneDays: 0 };
  let timer = null;
  let disposed = false;

  /** The animated flame for `state`; `game` supplies fuel and scale. The keeper is part of the home picture, not of the flame. */
  function flameFor(state, game, { burst = false } = {}) {
    // While a craving lasts the flame flickers faster; it never shrinks and nothing is taken away.
    const craving = game.craving.state === 'active';
    if (state.mode === 'hours') {
      const tierId = HOUR_TIER[state.chapter.id];
      return {
        tierId,
        avatar: avatarSvg(tierId, {
          mode: 'hours',
          phase: craving ? 'flicker' : state.chapter.phase,
          label: h.phases[state.chapter.phase],
          scale: game.scale,
          sparks: sparkCount(state.hours),
          mood: rendered.mood,
          fuel: game.fuel,
          burst,
        }),
      };
    }
    return { tierId: rendered.tierId, avatar: avatarSvg(rendered.tierId, { fuel: game.fuel, burst, phase: craving ? 'flicker' : null }) };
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
      parts.push(...hourCard(state, drawScene(state, game, { burst }), game, rendered.name, onToggleNeed, craving));
      if (state.safetyStrip) parts.push(safetyStrip());
      // The world (the home and the collection as one) is there from the first moment, also after a lapse (it never shrinks).
      parts.push(worldCard({ days: homeDays }));
    } else {
      parts.push(
        el(
          'section',
          { class: 'card avatar-card', id: 'avatar-card', 'aria-labelledby': 'avatar-h' },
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
    const left = formatLeft(state.msToNext);
    const nextEl = body.querySelector('#hours-next');
    if (nextEl) {
      nextEl.textContent =
        state.nextId === 'daily' ? h.dailyIn(left.hours, left.minutes) : h.nextIn(h.chapters[state.nextId].name, left.hours, left.minutes);
    }
    const whole = Math.floor(state.hours);
    const elapsedEl = body.querySelector('#hours-elapsed');
    if (elapsedEl) elapsedEl.textContent = h.elapsed(whole, Math.floor((state.hours - whole) * 60));
    const strip = body.querySelector('#hour-strip');
    if (strip && Number(strip.getAttribute('data-done')) !== hourCells(state.hours).filter((cell) => cell.state === 'done').length) {
      strip.replaceWith(hourStrip(state.hours));
      body.querySelector('#hour-strip-caption')?.replaceWith(stripCaption(state.hours));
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
