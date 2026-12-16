// "Tělo" view: qualitative, unverified body-system stages and the flame avatar (MRD 12.16).
// Reads storage only through src/data/db.js; all rules live in src/domain/body.js.

import { cs } from '../i18n/cs.js';
import { STORE, getAll, getMeta, getProfile, putRecord, saveProfile, setMeta } from '../data/db.js';
import { anchorOf } from '../domain/anchor.js';
import { REFERENCES, bodyOverview } from '../domain/body.js';
import { buildMoment, currentMood, flameScale, hourCells, hourlyState, missionsDone, sparkCount, splitDuration, toggleMission } from '../domain/body-hours.js';
import { localDate, summarize } from '../domain/streak.js';
import { profileWithAbstinenceStart, relapseModeOf } from '../domain/today.js';
import { syncQuietly } from './achievements-sync.js';
import { el, svg } from './dom.js';

const t = cs.body;

// Flame outline in a 120 x 140 box, base centred at (60, 126). Tiers only change the
// scale, the number of halo rings and the number of sparks.
const OUTER = 'M60 8 C70 30 92 48 92 82 C92 108 78 126 60 126 C42 126 28 108 28 82 C28 62 40 52 46 36 C50 46 54 50 58 50 C58 34 56 22 60 8 Z';
const INNER = 'M60 52 C66 66 78 76 78 94 C78 108 70 118 60 118 C50 118 42 108 42 94 C42 82 50 76 54 66 C56 72 58 74 60 74 C60 66 58 58 60 52 Z';
const SCALE = { spark: 0.3, ember: 0.45, flame: 0.62, steady: 0.78, bright: 0.92, beacon: 1 };
const RINGS = { spark: 0, ember: 0, flame: 0, steady: 1, bright: 2, beacon: 3 };
const SPARKS = { spark: 0, ember: 1, flame: 2, steady: 3, bright: 4, beacon: 6 };
const SPARK_SPOTS = [
  [22, 40], [98, 34], [14, 78], [106, 74], [30, 18], [90, 14],
];

// Hourly mode: the flame grows and flickers by chapter (see HOUR_CHAPTERS.phase).
const HOUR_TIER = { embers: 'spark', storm: 'ember', night: 'ember', peak: 'ember', turn: 'flame' };

/**
 * `scale`, `sparks` and `mood` override the tier defaults in the hourly view (continuous growth,
 * one spark per 8 h, light colour by the newest logged mood). Presentation only.
 * `days` (whole days since the anchor) adds a caption under the flame; the flame itself may be
 * smaller in daily mode than at the end of the hourly mode, so the count is the constant part.
 */
export function avatarSvg(tierId, { phase = null, label = null, scale: scaleOverride = null, sparks = null, mood = null, days = null } = {}) {
  const scale = scaleOverride ?? SCALE[tierId];
  const sparkTotal = sparks ?? SPARKS[tierId];
  const about = `translate(60 126) scale(${scale}) translate(-60 -126)`;
  const base = label ?? t.avatar.alt(t.avatar.tiers[tierId].name);
  const text = days === null ? base : `${base}. ${t.avatar.daysLabel(days)}`;
  const root = svg('svg', { class: 'avatar', viewBox: days === null ? '0 0 120 140' : '0 0 120 158', role: 'img', 'aria-label': text, 'data-tier': tierId, 'data-phase': phase, 'data-mood': mood, 'data-days': days });
  if (mood !== null) root.append(svg('circle', { class: 'avatar-glow', cx: 60, cy: 90, r: 40 }));
  for (let ring = RINGS[tierId]; ring >= 1; ring -= 1) {
    root.append(svg('circle', { class: `avatar-ring ring-${ring}`, cx: 60, cy: 86, r: 40 + ring * 9 }));
  }
  root.append(svg('ellipse', { class: 'avatar-bed', cx: 60, cy: 128, rx: 30, ry: 7 }));
  root.append(svg('path', { class: 'avatar-flame-outer', d: OUTER, transform: about }));
  root.append(svg('path', { class: 'avatar-flame-inner', d: INNER, transform: about }));
  for (const [x, y] of SPARK_SPOTS.slice(0, sparkTotal)) {
    root.append(svg('circle', { class: 'avatar-spark', cx: x, cy: y, r: 2.5 }));
  }
  if (days !== null) root.append(svg('text', { class: 'avatar-days', x: 60, y: 152, 'text-anchor': 'middle' }, t.avatar.daysLabel(days)));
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

/** 48 cells, one per hour: done, the current one, and the hours still ahead. */
function hourStrip(hours) {
  const cells = hourCells(hours);
  const done = cells.filter((cell) => cell.state === 'done').length;
  const width = cells.length * (STRIP_CELL + STRIP_GAP) - STRIP_GAP;
  const root = svg('svg', { class: 'hour-strip', id: 'hour-strip', viewBox: `0 0 ${width} ${STRIP_HEIGHT}`, role: 'img', 'aria-label': h.stripLabel(done, cells.length), 'data-done': done });
  for (const cell of cells) {
    root.append(svg('rect', { class: `hs-${cell.state}`, x: cell.index * (STRIP_CELL + STRIP_GAP), y: 0, width: STRIP_CELL, height: STRIP_HEIGHT, rx: 2 }));
  }
  return root;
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
  const progress = el('progress', { id: 'hours-progress', max: '48', value: state.hours.toFixed(2), 'aria-label': h.progressLabel });
  const card = el(
    'section',
    { class: 'card avatar-card', id: 'hours-card', 'data-chapter': chapter.id, 'data-phase': chapter.phase, 'aria-labelledby': 'hours-h' },
    el('h3', { id: 'hours-h' }, h.heading),
    avatarSvg(tier, { phase: chapter.phase, label: h.phases[chapter.phase], scale: flameScale(state.hours, doneMissions.size), sparks: sparkCount(state.hours), mood, days: state.days }),
    el('p', { class: 'muted', id: 'hours-chapter-no' }, h.chapterOf(state.index + 1, state.total)),
    el('p', { class: 'big', id: 'hours-chapter' }, text.name),
    el('p', { id: 'hours-lead' }, text.lead),
    el('p', { class: 'muted', id: 'hours-scene' }, `${h.sceneLabel}: ${text.scene}`),
    el('p', { id: 'hours-elapsed' }, h.elapsed(whole, minutes)),
    progress,
    hourStrip(state.hours),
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

  let rendered = { mode: null, chapter: null, anchorMs: null, fuel: 0, mood: null };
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
    const overview = bodyOverview({ streakDays: stageDays, unlockedIds: unlocked.map((item) => item.id) });
    const tier = overview.avatar;
    const tierText = t.avatar.tiers[tier.id];
    const mood = anchor ? currentMood(moments, anchor.ms) : null;
    rendered = {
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
        await setMeta(db, MISSIONS_KEY, toggleMission(stored, anchor.ms, key));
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
    body.querySelector('#hours-progress')?.setAttribute('value', state.hours.toFixed(2));
    const strip = body.querySelector('#hour-strip');
    if (strip && Number(strip.getAttribute('data-done')) !== hourCells(state.hours).filter((cell) => cell.state === 'done').length) {
      strip.replaceWith(hourStrip(state.hours));
      const flame = body.querySelector('#hours-card svg.avatar');
      flame?.replaceWith(
        avatarSvg(HOUR_TIER[state.chapter.id], {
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
