// "Tělo" view: qualitative, unverified body-system stages and the flame avatar (MRD 12.16).
// Reads storage only through src/data/db.js; all rules live in src/domain/body.js.

import { cs } from '../i18n/cs.js';
import { STORE, getAll, getMeta, getProfile, putRecord, saveProfile, setMeta } from '../data/db.js';
import { anchorOf } from '../domain/anchor.js';
import { REFERENCES, avatarTierFor, bodyOverview, nextAvatarTier } from '../domain/body.js';
import { buildMoment, currentMood, flameScale, hourCells, hourlyState, missionsDone, sparkCount, splitDuration, toggleMission } from '../domain/body-hours.js';
import { localDate, summarize } from '../domain/streak.js';
import { profileWithAbstinenceStart, relapseModeOf } from '../domain/today.js';
import { syncQuietly } from './achievements-sync.js';
import { el, svg } from './dom.js';
import { ATLAS, BRAZIER_RECTS, EFFECT, EFFECT_RECTS, FLAME_FRAMES, GLOW_ART, SMOKE_ART, flameLayout, frameAt, hourSpriteScale } from '../domain/flame-art.js';

const t = cs.body;

// Painted "Living Flame" (assets/*.png). The geometry lives in src/domain/flame-art.js; the tier,
// phase, scale, sparks and mood come from the domain layer, this file only draws them.
const SPARKS = { spark: 0, ember: 1, flame: 2, steady: 3, bright: 4, beacon: 6 };
// Spark offsets: [share of the brazier width from the centre, share of the flame height above its foot].
const SPARK_SPOTS = [
  [-0.42, 0.55], [0.45, 0.7], [-0.62, 0.25], [0.62, 0.35], [-0.2, 0.95], [0.25, 1.0],
];
const FRAME_MS = { dim: 190, flicker: 110, rekindle: 140, days: 120 };
const BURST_MS = 1350;

// Hourly mode: the flame grows and flickers by chapter (see HOUR_CHAPTERS.phase).
const HOUR_TIER = { embers: 'spark', storm: 'ember', night: 'ember', peak: 'ember', turn: 'flame' };

let gradientCounter = 0;
// Set when the person just ticked a mission on; the next hourly render plays the burst once (never on load).
let burstPending = false;
function takeBurst() {
  const value = burstPending;
  burstPending = false;
  return value;
}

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

/** Plays the 8 flame frames on one avatar; stops by itself when the avatar leaves the page. */
function startFlameLoop(root, intervalMs) {
  const view = root.querySelector('.flame-sprite');
  if (!view || reducedMotion()) return;
  let step = 0;
  const timer = setInterval(() => {
    if (!root.isConnected) {
      // Not yet attached on the first ticks is fine; give up only after it has been attached once.
      if (root.dataset.attached === '1') clearInterval(timer);
      return;
    }
    root.dataset.attached = '1';
    if (document.hidden) return;
    step += 1;
    view.setAttribute('viewBox', frameAt(step).join(' '));
  }, intervalMs);
}

/**
 * `mode` 'hours' (first 48 h: `scale` from flameScale, `sparks` = one per 8 h, `mood` = light colour of the
 * newest logged mood) or 'days' (tier defaults). `fuel` lights that many of the six mission coals, `burst`
 * plays the short spark burst on the newest one (only right after the person ticked a mission).
 * `days` adds a caption under the flame (the constant part when the flame is smaller in daily mode).
 */
export function avatarSvg(tierId, { mode = 'days', phase = null, label = null, scale: scaleOverride = null, sparks = null, mood = null, days = null, fuel = 0, burst = false } = {}) {
  const hourly = mode === 'hours';
  const layout = flameLayout(tierId, { mode: hourly ? 'hours' : 'days', spriteScale: hourly && scaleOverride !== null ? hourSpriteScale(scaleOverride) : null });
  const { view, brazier, flame, coals, glow } = layout;
  const sparkTotal = sparks ?? SPARKS[tierId];
  const base = label ?? t.avatar.alt(t.avatar.tiers[tierId].name);
  const text = days === null ? base : `${base}. ${t.avatar.daysLabel(days)}`;
  const bottom = days === null ? view.ground + 18 : view.height;
  // Daily view: the frame starts just above the content (smoke included), so small tiers do not float in empty space.
  const top = hourly ? 0 : Math.max(0, Math.round(Math.min(layout.tipY - (layout.index <= 1 ? 100 : 30), brazier.y - 10)));
  const root = svg('svg', { class: 'avatar', viewBox: `0 ${top} ${view.width} ${bottom - top}`, role: 'img', 'aria-label': text, 'data-tier': tierId, 'data-phase': phase, 'data-mood': mood, 'data-days': days, 'data-mode': hourly ? 'hours' : 'days' });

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

  if (flame) {
    root.append(sprite(ATLAS.flame, FLAME_FRAMES[0], flame.x, flame.y, flame.w, flame.h, { class: 'flame-sprite', 'data-scale': flame.scale }));
  }

  // Mission coals: lit ones glow, the rest stay as quiet dots. Each lit coal is one done mission.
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

function doiLink(ref) {
  return el('a', { href: `https://doi.org/${ref.doi}`, rel: 'noopener noreferrer', target: '_blank' }, ref.citation);
}

function systemCard({ id, stage }) {
  const system = t.systems[id];
  const text = system.stages[stage.id];
  const headingId = `body-${id}-h`;
  const card = el(
    'section',
    { class: 'card body-system', id: `body-${id}`, 'data-stage': stage.id, 'data-evidence': stage.evidence, 'aria-labelledby': headingId },
    el('h3', { id: headingId }, system.name),
    el('p', { class: 'muted' }, `${t.stageLabel}: ${text.label}`),
    el('p', { class: 'body-text' }, text.text)
  );
  if (text.caveat) card.append(el('p', { class: 'muted body-caveat' }, text.caveat));
  card.append(el('p', { class: 'muted' }, el('span', { class: 'evidence' }, `${t.evidenceLabel}: ${t.evidence[stage.evidence]}`)));

  const sources = el('details', {}, el('summary', {}, t.sourcesSummary));
  if (stage.refs.length === 0) {
    sources.append(el('p', { class: 'muted' }, t.noSources));
  } else {
    const list = el('ul', { class: 'plain-list' });
    for (const key of stage.refs) {
      const ref = REFERENCES[key];
      list.append(el('li', {}, doiLink(ref), ref.fullText ? '' : ` ${t.abstractOnly}`));
    }
    sources.append(list);
  }
  card.append(sources);
  return card;
}

const h = cs.body.hours;
const MISSIONS_KEY = 'body_missions';
const TICK_MS = 30_000;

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

function safetyStrip() {
  return el(
    'section',
    { class: 'card notice', id: 'hours-safety', 'aria-labelledby': 'hours-safety-h' },
    el('h3', { id: 'hours-safety-h' }, h.safety.heading),
    el('p', {}, h.safety.text),
    el('p', {}, el('a', { href: '#/dotaznik', id: 'hours-risk-link' }, h.safety.questionnaire))
  );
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
  for (let n = 1; n <= 5; n += 1) mood.append(el('option', { value: String(n) }, cs.today.moodOption(n)));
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

function hourCard(state, anchorMs, stored, mood, onToggle) {
  const chapter = state.chapter;
  const text = h.chapters[chapter.id];
  const tier = HOUR_TIER[chapter.id];
  const left = formatLeft(state.msToNext);
  const nextText = state.nextId === 'daily' ? h.dailyIn(left.hours, left.minutes) : h.nextIn(h.chapters[state.nextId].name, left.hours, left.minutes);
  const whole = Math.floor(state.hours);
  const minutes = Math.floor((state.hours - whole) * 60);

  const doneMissions = missionsDone(stored, anchorMs);
  const card = el(
    'section',
    { class: 'card avatar-card', id: 'hours-card', 'data-chapter': chapter.id, 'data-phase': chapter.phase, 'aria-labelledby': 'hours-h' },
    el('h3', { id: 'hours-h' }, h.heading),
    avatarSvg(tier, { mode: 'hours', phase: chapter.phase, label: h.phases[chapter.phase], scale: flameScale(state.hours, doneMissions.size), sparks: sparkCount(state.hours), mood, days: state.days, fuel: doneMissions.size, burst: takeBurst() }),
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

  const done = doneMissions;
  const missions = el('section', { class: 'card', id: 'hours-missions', 'aria-labelledby': 'hours-missions-h' }, el('h3', { id: 'hours-missions-h' }, h.missionsHeading));
  const mine = chapter.missions.map((id) => ({ id, key: `${chapter.id}:${id}` }));
  const list2 = el('ul', { class: 'plain-list' });
  for (const mission of mine) {
    const box = el('input', { type: 'checkbox', id: `mission-${chapter.id}-${mission.id}`, checked: done.has(mission.key) });
    box.addEventListener('change', () => onToggle(mission.key));
    list2.append(el('li', {}, el('label', { class: 'choice' }, box, ` ${h.missions[mission.id]}`)));
  }
  missions.append(list2, el('p', { class: 'muted', id: 'hours-missions-count' }, h.missionsDone(mine.filter((m) => done.has(m.key)).length, mine.length)));
  return [card, missions];
}

export function renderBody(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, cs.views.body.title));

  // The disclaimer is part of the view, always visible, not dismissable and not collapsed.
  const disclaimer = el('section', { class: 'card notice', id: 'body-disclaimer', 'aria-labelledby': 'body-disclaimer-h' }, el('h3', { id: 'body-disclaimer-h' }, t.disclaimerHeading));
  for (const paragraph of t.disclaimer) disclaimer.append(el('p', {}, paragraph));
  container.append(disclaimer);

  if (!db) {
    container.append(el('p', { role: 'alert' }, cs.errors.storage));
    return;
  }
  const body = el('div', { id: 'body-content' });
  container.append(body);

  let rendered = { mode: null, chapter: null, anchorMs: null, fuel: 0, mood: null, milestoneDays: 0 };
  let timer = null;

  async function saveStart(atMs) {
    const nowMs = Date.now();
    await saveProfile(db, profileWithAbstinenceStart(await getProfile(db), atMs, nowMs));
    await load(h.start.saved);
  }

  async function load(message = '') {
    await syncQuietly(db);
    const [checkins, relapses, unlocked, profile, stored, moments] = await Promise.all([
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getAll(db, STORE.ACHIEVEMENTS_UNLOCKED),
      getProfile(db),
      getMeta(db, MISSIONS_KEY),
      getAll(db, STORE.BODY_MOMENTS),
    ]);
    if (!body.isConnected) return;

    const nowMs = Date.now();
    const anchor = anchorOf({ profile, relapses });
    const state = hourlyState({ anchorMs: anchor?.ms ?? null, nowMs });
    const summary = summarize({ checkins, relapses, relapseMode: relapseModeOf(profile), today: localDate(new Date(nowMs)) });
    const stageDays = state.mode === 'days' ? state.days : summary.streak.days;
    const overview = bodyOverview({ streakDays: stageDays, unlockedIds: unlocked.map((item) => item.id), elapsedDays: state.mode === 'days' ? state.days : 0 });
    const tier = overview.avatar;
    const tierText = t.avatar.tiers[tier.id];
    const mood = anchor ? currentMood(moments, anchor.ms) : null;
    rendered = {
      milestoneDays: overview.milestoneDays,
      mode: state.mode,
      chapter: state.chapter?.id ?? null,
      anchorMs: anchor?.ms ?? null,
      fuel: anchor ? missionsDone(stored, anchor.ms).size : 0,
      mood,
    };

    const parts = [];
    if (message) parts.push(el('p', { id: 'body-message', role: 'status' }, message));

    if (state.mode === 'hours') {
      parts.push(...hourCard(state, anchor.ms, stored, mood, async (key) => {
        const next = toggleMission(stored, anchor.ms, key);
        burstPending = missionsDone(next, anchor.ms).size > missionsDone(stored, anchor.ms).size;
        await setMeta(db, MISSIONS_KEY, next);
        await load();
      }));
      if (state.safetyStrip) parts.push(safetyStrip());
    } else {
      parts.push(
        el(
          'section',
          { class: 'card avatar-card', id: 'avatar-card', 'aria-labelledby': 'avatar-h' },
          el('h3', { id: 'avatar-h' }, t.avatar.heading),
          avatarSvg(tier.id, { days: state.mode === 'days' ? state.days : null }),
          el('p', { class: 'big', id: 'avatar-name' }, tierText.name),
          el('p', {}, tierText.text),
          ...(state.mode === 'days' ? dailyPhaseNotes(overview.effectiveDays) : []),
          el('p', { class: 'muted' }, t.avatar.note)
        )
      );
      if (state.mode === 'none') parts.push(startForm({ nowMs, prefillMs: null, collapsed: false, onSave: saveStart }));
      if (state.safetyStrip) parts.push(safetyStrip());
      const systems = el('div', { id: 'body-systems' }, el('h3', { class: 'body-heading' }, t.systemsHeading));
      systems.append(
        state.mode === 'days'
          ? el('p', { class: 'muted', id: 'body-streak' }, h.daysMode(state.days))
          : el('p', { class: 'muted', id: 'body-streak' }, t.streakLine(summary.streak.days))
      );
      for (const entry of overview.systems) systems.append(systemCard(entry));
      parts.push(systems);
    }

    if (state.mode !== 'none') {
      parts.push(
        momentForm({
          nowMs,
          onSave: async (record) => {
            await putRecord(db, STORE.BODY_MOMENTS, record);
          },
        })
      );
      if (anchor.source === 'profile') {
        parts.push(startForm({ nowMs, prefillMs: anchor.ms, collapsed: true, onSave: saveStart }));
      }
    }
    body.replaceChildren(...parts);
  }

  // Keeps the countdown and the progress bar moving; a new chapter or mode re-renders.
  function tick() {
    if (!body.isConnected) {
      clearInterval(timer);
      return;
    }
    if (rendered.anchorMs === null) return;
    const state = hourlyState({ anchorMs: rendered.anchorMs, nowMs: Date.now() });
    if (state.mode !== rendered.mode || (state.chapter?.id ?? null) !== rendered.chapter) {
      load().catch(() => {});
      return;
    }
    if (state.mode === 'days') {
      // A new whole day passed while the view is open: update the caption in place (no re-render, so an open form is kept).
      const flameEl = body.querySelector('#avatar-card svg.avatar');
      if (flameEl && Number(flameEl.getAttribute('data-days')) !== state.days) {
        if (avatarTierFor(Math.max(rendered.milestoneDays, state.days)).id !== flameEl.getAttribute('data-tier')) {
          // The new day lifts the flame to the next tier: redraw the card (it also refreshes the "next upgrade" line).
          load().catch(() => {});
          return;
        }
        const nextEl = body.querySelector('#avatar-next');
        const next = nextAvatarTier(Math.max(rendered.milestoneDays, state.days));
        if (nextEl) nextEl.textContent = next ? t.avatar.nextUpgrade(t.avatar.tiers[next.id].name, next.inDays) : t.avatar.topTier;
        flameEl.setAttribute('data-days', String(state.days));
        flameEl.setAttribute('aria-label', `${t.avatar.alt(t.avatar.tiers[flameEl.getAttribute('data-tier')].name)}. ${t.avatar.daysLabel(state.days)}`);
        const caption = flameEl.querySelector('.avatar-days');
        if (caption) caption.textContent = t.avatar.daysLabel(state.days);
        const streakEl = body.querySelector('#body-streak');
        if (streakEl) streakEl.textContent = h.daysMode(state.days);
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
      const flame = body.querySelector('#hours-card svg.avatar');
      flame?.replaceWith(
        avatarSvg(HOUR_TIER[state.chapter.id], {
          mode: 'hours',
          fuel: rendered.fuel,
          phase: state.chapter.phase,
          label: h.phases[state.chapter.phase],
          scale: flameScale(state.hours, rendered.fuel),
          sparks: sparkCount(state.hours),
          mood: rendered.mood,
          days: state.days,
        })
      );
    }
  }

  load()
    .then(() => {
      timer = setInterval(tick, TICK_MS);
    })
    .catch(() => {
      if (body.isConnected) body.textContent = cs.today.loadFailed;
    });
}
