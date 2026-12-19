// "Chuť" (craving): the one-tap entry, the running craving screen, the close and retro forms and the
// statistics card (DESIGN_craving.md, phase C0/C1). Pure DOM; all rules live in src/domain/craving.js.
//
// The app only MEASURES how long a craving lasts: the timer counts up, nothing promises an end,
// nothing is a task, and a drink goes through the normal "Dal/a jsem si" form (the relapse event
// stays the single source of truth).

import { msg, formatDateTime } from '../i18n/index.js';
import { STORE, getAll, getProfile, putRecord } from '../data/db.js';
import { anchorOf, hoursAgo } from '../domain/anchor.js';
import { hourlyState } from '../domain/body-hours.js';
import {
  BUCKET_IDS,
  COPING,
  MIN_N,
  NEED_COPING,
  SOFT_CARD_AFTER_MS,
  TRIGGERS,
  buildRetroEpisode,
  closeEpisode,
  copingFromActions,
  cravingStats,
  durationMs,
  elapsedMs,
  expireEpisode,
  minutesOf,
  runningEpisode,
  staleEpisodes,
  startEpisode,
  startedAtMs,
  withCoping,
  withIntensity,
} from '../domain/craving.js';
import { NEEDS, gameState } from '../domain/game.js';
import { systemOf } from '../domain/units.js';
import { syncQuietly } from './achievements-sync.js';
import { toggleCareNeed } from './care.js';
import { el } from './dom.js';
import { glyph } from './icons.js';
import { slipForm } from './slip.js';

const c = msg.craving;

// Where the "back" chevron of the running craving goes: to the screen the person came from inside the app (Dnes, Svět,
// Chutě), else to the overview of the cravings. Remembered from the last hash change; a reload at #/chut has none.
const BACK_FALLBACK = '#/zaznamy/chute';
let cameFrom = null;
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', (event) => {
    let from = '';
    try {
      from = new URL(event.oldURL).hash;
    } catch {
      from = '';
    }
    cameFrom = from !== '' && from !== '#/chut' ? from : null;
  });
}
const g = msg.body.game;
const h = msg.body.hours;
const EXTRAS = Object.freeze(COPING.filter((id) => !NEED_COPING.includes(id) && id !== 'other'));

function newId() {
  return globalThis.crypto.randomUUID();
}

/** `YYYY-MM-DDTHH:MM` in local time, the value format of <input type="datetime-local">. */
function localInputValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function copingLabel(id) {
  return g.needs[id] ?? c.extras[id] ?? c.coping[id];
}

/**
 * All craving records. A craving that waited 12 hours for an answer is first stored as "unknown":
 * it still counts as a craving, but never as one that passed and never in the duration numbers.
 */
export async function loadCravings(db, nowMs = Date.now()) {
  const episodes = await getAll(db, STORE.CRAVING_EPISODES);
  const stale = staleEpisodes(episodes, nowMs);
  if (stale.length === 0) return episodes;
  const settled = new Map();
  for (const episode of stale) {
    const next = expireEpisode(episode);
    await putRecord(db, STORE.CRAVING_EPISODES, next);
    settled.set(next.id, next);
  }
  return episodes.map((episode) => settled.get(episode.id) ?? episode);
}

// ---------------------------------------------------------------- the entry (Tělo, Dnes, the screen itself)

/**
 * The "Mám chuť" button, or, while a craving is running, a link back to it.
 *  episode     : the running craving or null;   headingLevel: 'h3' | 'h4';   bare: button only
 *  onStarted   : called after the craving was saved (default: open the craving screen)
 */
export function cravingEntry({ db, episode = null, nowMs = Date.now(), headingLevel = 'h3', bare = false, onStarted = null }) {
  const root = el('div', { class: 'craving-entry', id: 'craving-entry', 'data-state': episode ? 'running' : 'idle' });
  if (episode) {
    root.append(
      el(headingLevel, { id: 'craving-entry-h' }, c.runningHeading),
      el('p', { id: 'craving-entry-text' }, c.entryRunning(formatDateTime(startedAtMs(episode)), Math.floor(elapsedMs(episode, nowMs) / 60_000))),
      el('p', {}, el('a', { class: 'button-link', id: 'craving-open', href: '#/chut' }, c.runningOpen))
    );
    return root;
  }
  const message = el('p', { id: 'craving-entry-error', role: 'alert' });
  const button = el('button', { type: 'button', id: 'craving-start', class: 'craving-button' }, c.button);
  button.addEventListener('click', async () => {
    button.disabled = true;
    message.textContent = '';
    try {
      const existing = runningEpisode(await getAll(db, STORE.CRAVING_EPISODES));
      if (existing === null) await putRecord(db, STORE.CRAVING_EPISODES, startEpisode({ nowMs: Date.now() }, { newId }));
      if (onStarted) await onStarted();
      else location.hash = '#/chut';
    } catch {
      button.disabled = false;
      message.textContent = c.errors.start;
    }
  });
  if (!bare) root.append(el(headingLevel, { id: 'craving-entry-h' }, c.entryHeading), el('p', { class: 'muted' }, c.entryHint));
  root.append(el('p', { class: 'actions' }, button), message);
  return root;
}

/** The entry as a card of its own (Dnes, and Tělo while there is no anchor). */
export function cravingCard(options) {
  return el('section', { class: 'card', id: 'craving-card', 'aria-labelledby': 'craving-entry-h' }, cravingEntry({ ...options, headingLevel: 'h3' }));
}

// ---------------------------------------------------------------- statistics

function bar(label, count, max, extra = '') {
  return el(
    'li',
    { class: 'stat-row' },
    el('span', { class: 'stat-label' }, label),
    el('progress', { max: String(Math.max(max, 1)), value: String(count), 'aria-hidden': 'true' }),
    el('span', { class: 'stat-count' }, `${c.stats.count(count)}${extra}`)
  );
}

function statList(rows) {
  const max = Math.max(...rows.map((row) => row.count), 1);
  return el('ul', { class: 'plain-list stat-list' }, ...rows.map((row) => bar(row.label, row.count, max)));
}

/** Own numbers only, neutral wording, nothing below its minimum count (see cravingStats). */
export function statsCard(episodes, nowMs) {
  const stats = cravingStats(episodes, { nowMs });
  const s = c.stats;
  const card = el('section', { class: 'card', id: 'craving-stats', 'aria-labelledby': 'craving-stats-h' }, el('h3', { id: 'craving-stats-h' }, s.heading));
  if (stats.total === 0) {
    card.append(el('p', { id: 'craving-stats-empty' }, s.empty));
    return card;
  }
  card.append(el('p', { id: 'craving-passed-total', class: 'big' }, s.passedTotal(stats.passedTotal)));
  for (const row of stats.recent) card.append(el('p', { class: 'craving-recent', 'data-days': String(row.days) }, s.recent(row.days, row.total, row.passed, row.drank)));

  card.append(el('h4', {}, s.durationsHeading));
  if (stats.durations.enough) {
    const d = stats.durations;
    card.append(
      el('p', { id: 'craving-durations' }, s.durations(d.n, d.medianMin, d.minMin, d.maxMin)),
      statList(d.histogram.map((entry) => ({ label: s.buckets[entry.id], count: entry.count })))
    );
  } else {
    card.append(el('p', { class: 'muted', id: 'craving-durations-later' }, s.durationsLater(stats.durations.n, MIN_N.duration)));
  }

  card.append(el('h4', {}, s.timeHeading));
  if (stats.timeOfDay.enough) card.append(statList(stats.timeOfDay.bands.map((band) => ({ label: s.bands[band.id], count: band.count }))));
  else card.append(el('p', { class: 'muted' }, s.timeLater(stats.timeOfDay.n, MIN_N.timeOfDay)));

  if (stats.triggers.counts.length > 0) {
    card.append(el('h4', {}, s.triggersHeading), statList(stats.triggers.counts.map((entry) => ({ label: c.triggers[entry.id], count: entry.count }))));
  }

  card.append(el('h4', {}, s.copingHeading));
  if (stats.coping.enough) card.append(statList(stats.coping.counts.map((entry) => ({ label: copingLabel(entry.id), count: entry.count }))), el('p', { class: 'muted' }, s.copingNote));
  else card.append(el('p', { class: 'muted' }, s.copingLater(stats.coping.n, MIN_N.coping)));

  card.append(el('h4', {}, s.weeklyHeading), statList(stats.weekly.map((week) => ({ label: s.week(week.weeksAgo), count: week.count }))), el('p', { class: 'muted' }, s.weeklyNote));
  card.append(el('p', { class: 'muted' }, s.note));
  return card;
}

// ---------------------------------------------------------------- forms

function checkboxes({ legend, ids, labelOf, name, checked = [], note = '' }) {
  const fieldset = el('fieldset', {}, el('legend', {}, legend));
  if (note) fieldset.append(el('p', { class: 'muted' }, note));
  for (const id of ids) {
    const input = el('input', { type: 'checkbox', name, value: id, checked: checked.includes(id) });
    fieldset.append(el('label', { class: 'choice' }, input, ` ${labelOf(id)}`));
  }
  return fieldset;
}

const readChecked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);

/** "Odeznělo to": when it went away, optional peak intensity, triggers, what was tried, a note. */
function closeForm({ episode, careActions, nowMs, onSave }) {
  const startMs = startedAtMs(episode);
  const form = el('form', { id: 'craving-close-form', 'aria-labelledby': 'craving-close-h' });
  const message = el('p', { id: 'craving-close-error', role: 'alert' });

  const exact = el('input', { id: 'craving-close-exact', type: 'datetime-local', name: 'exact', max: localInputValue(nowMs), min: localInputValue(startMs) });
  const exactRow = el('p', { id: 'craving-close-exact-row', hidden: true }, el('label', { for: 'craving-close-exact' }, `${c.close.exactLabel} `), exact);
  const when = el('fieldset', {}, el('legend', {}, c.close.whenLegend));
  for (const [value, label] of [['now', c.close.whenNow], ['exact', c.close.whenExact]]) {
    const input = el('input', { type: 'radio', name: 'when', value, checked: value === 'now' });
    input.addEventListener('change', () => {
      exactRow.hidden = value !== 'exact';
    });
    when.append(el('label', { class: 'choice' }, input, ` ${label}`));
  }

  const intensity = el('select', { id: 'craving-close-intensity', name: 'intensity' }, el('option', { value: '' }, c.intensityNone));
  for (let n = 1; n <= 5; n += 1) intensity.append(el('option', { value: String(n), selected: episode.peak_intensity === n }, c.intensity(n)));

  const tried = [...new Set([...(episode.coping ?? []), ...copingFromActions(careActions, startMs, nowMs)])];
  const note = el('textarea', { id: 'craving-close-note', name: 'note', rows: '2', maxlength: '500' });

  form.append(
    el('h3', { id: 'craving-close-h' }, c.close.heading),
    when,
    exactRow,
    el('p', {}, el('label', { for: 'craving-close-intensity' }, `${c.close.intensityLabel} `), intensity),
    checkboxes({ legend: c.close.triggersLegend, ids: TRIGGERS, labelOf: (id) => c.triggers[id], name: 'trigger', checked: episode.triggers ?? [] }),
    checkboxes({ legend: c.close.copingLegend, ids: COPING, labelOf: copingLabel, name: 'coping', checked: tried, note: c.close.copingNote }),
    el('p', {}, el('label', { for: 'craving-close-note' }, c.close.noteLabel), el('br'), note),
    message,
    el('p', { class: 'actions' }, el('button', { type: 'submit', id: 'craving-close-save' }, c.close.save))
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const submitNow = Date.now();
    const atMs = form.elements.when.value === 'exact' ? (exact.value === '' ? Number.NaN : new Date(exact.value).getTime()) : submitNow;
    const intensityValue = intensity.value === '' ? undefined : Number(intensity.value);
    let closed;
    try {
      closed = closeEpisode(episode, {
        atMs,
        nowMs: submitNow,
        outcome: 'passed',
        intensity: intensityValue,
        triggers: readChecked(form, 'trigger'),
        coping: readChecked(form, 'coping'),
        note: note.value,
      });
    } catch (error) {
      message.textContent = c.close.errors[error.code] ?? c.close.failed;
      return;
    }
    const submit = form.querySelector('#craving-close-save');
    submit.disabled = true;
    try {
      await onSave(closed);
    } catch {
      message.textContent = c.close.failed;
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}

/** "Měl/a jsem chuť dřív": a start (estimate) and a rough length. Counted, never part of the duration statistics. */
function retroForm({ onSave }) {
  const form = el('form', { id: 'craving-retro-form' });
  const message = el('p', { id: 'craving-retro-error', role: 'alert' });
  const exact = el('input', { id: 'craving-retro-exact', type: 'datetime-local', name: 'exact', max: localInputValue(Date.now()) });
  const exactRow = el('p', { id: 'craving-retro-exact-row', hidden: true }, el('label', { for: 'craving-retro-exact' }, `${c.retro.exactLabel} `), exact);

  const when = el('fieldset', {}, el('legend', {}, c.retro.whenLegend));
  for (const value of ['h1', 'h3', 'h6', 'exact']) {
    const input = el('input', { type: 'radio', name: 'when', value });
    input.addEventListener('change', () => {
      exactRow.hidden = value !== 'exact';
    });
    when.append(el('label', { class: 'choice' }, input, ` ${c.retro.choices[value]}`));
  }
  const bucket = el('fieldset', {}, el('legend', {}, c.retro.bucketLegend));
  for (const id of BUCKET_IDS) {
    bucket.append(el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'bucket', value: id }), ` ${c.retro.buckets[id]}`));
  }

  form.append(el('p', { class: 'muted' }, c.retro.text), when, exactRow, bucket, message, el('p', { class: 'actions' }, el('button', { type: 'submit', id: 'craving-retro-save' }, c.retro.save)));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const nowMs = Date.now();
    let startMs;
    switch (form.elements.when.value) {
      case 'h1': startMs = hoursAgo(nowMs, 1); break;
      case 'h3': startMs = hoursAgo(nowMs, 3); break;
      case 'h6': startMs = hoursAgo(nowMs, 6); break;
      case 'exact': startMs = exact.value === '' ? Number.NaN : new Date(exact.value).getTime(); break;
      default:
        message.textContent = c.retro.errors.needChoice;
        return;
    }
    if (form.elements.bucket.value === '') {
      message.textContent = c.retro.errors.needBucket;
      return;
    }
    let record;
    try {
      record = buildRetroEpisode({ startedAtMs: startMs, bucket: form.elements.bucket.value, nowMs }, { newId });
    } catch (error) {
      message.textContent = c.retro.errors[error.code] ?? c.retro.errors.invalid;
      return;
    }
    const submit = form.querySelector('#craving-retro-save');
    submit.disabled = true;
    try {
      await onSave(record);
    } catch {
      message.textContent = c.close.failed;
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}

/** The card with the "Mám chuť" button (idle screen and Záznamy > Chutě). `onStarted` defaults to opening #/chut. */
export function cravingStartCard({ db, onStarted = null }) {
  return el(
    'section',
    { class: 'card', id: 'craving-start-card', 'aria-labelledby': 'craving-start-h' },
    el('h3', { id: 'craving-start-h' }, c.startHeading),
    el('p', {}, c.intro),
    el('p', { class: 'muted' }, c.startText),
    cravingEntry({ db, bare: true, onStarted })
  );
}

/** The collapsed "Měl/a jsem chuť dřív" card; `onSaved` runs after the record was stored. */
export function cravingRetroCard({ db, onSaved }) {
  return el(
    'details',
    { class: 'card', id: 'craving-retro' },
    el('summary', {}, c.retro.summary),
    retroForm({
      onSave: async (record) => {
        await putRecord(db, STORE.CRAVING_EPISODES, record);
        await onSaved();
      },
    })
  );
}

// ---------------------------------------------------------------- the screen

function safetyCard() {
  return el(
    'section',
    { class: 'card notice', id: 'craving-safety', 'aria-labelledby': 'craving-safety-h' },
    el('h3', { id: 'craving-safety-h' }, h.safety.heading),
    el('p', {}, h.safety.text),
    el('p', {}, el('a', { href: '#/dotaznik', id: 'craving-safety-link' }, h.safety.questionnaire))
  );
}

/** The "Potřebuju pomoc" link (155 and 112 and the questionnaire live behind it). */
export function helpCard() {
  return el(
    'p',
    { class: 'needs-help' },
    el('a', { class: 'button-link', id: 'craving-help', href: '#/dotaznik' }, c.help),
    ' ',
    el('span', { class: 'muted' }, c.helpHint)
  );
}

function resultCard(result) {
  const card = el('section', { class: 'card', id: 'craving-result', role: 'status', 'aria-labelledby': 'craving-result-h' }, el('h3', { id: 'craving-result-h' }, c.result.heading));
  if (result.drank) {
    card.append(el('p', { id: 'craving-result-text' }, c.result.drank));
  } else {
    card.append(el('p', { id: 'craving-result-text' }, c.result.lasted(result.minutes)), el('p', { id: 'craving-result-total' }, c.result.total(result.total)));
  }
  card.append(el('p', {}, el('a', { class: 'button-link', id: 'craving-back', href: '#/svet' }, c.result.back)));
  return card;
}

/** The chevron link above the craving screen: back to where the person came from, else to Záznamy > Chutě. */
function backLink() {
  const link = el('a', { class: 'back-link', id: 'craving-return', href: BACK_FALLBACK }, glyph('chevronLeft'), el('span', { class: 'sr-only' }, c.back));
  link.addEventListener('click', (event) => {
    if (cameFrom === null) return;
    event.preventDefault();
    history.back();
  });
  return link;
}

export function renderCraving(container, ctx) {
  const { db } = ctx;
  const heading = el('h2', {}, msg.views.craving.title);
  container.append(el('div', { class: 'view-head' }, backLink(), heading, ' ', el('span', { class: 'badge' }, c.badge)));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const status = el('p', { id: 'craving-message', role: 'status' });
  const body = el('div', { id: 'craving-body' });
  container.append(status, body);

  let timer = null;
  let result = null; // shown once after a craving was closed
  const stopTimer = () => {
    clearInterval(timer);
    timer = null;
  };

  async function run(action, failure) {
    try {
      await action();
    } catch {
      if (body.isConnected) status.textContent = failure; // no details: validation errors must not echo user data
    }
  }

  async function load(message = '') {
    const nowMs = Date.now();
    const [episodes, careActions, relapses, profile, moments, catalog] = await Promise.all([
      loadCravings(db, nowMs),
      getAll(db, STORE.CARE_ACTIONS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getProfile(db),
      getAll(db, STORE.BODY_MOMENTS),
      getAll(db, STORE.BAR_DRINKS),
    ]);
    if (!body.isConnected) return;
    stopTimer();
    status.textContent = message;

    const anchorMs = anchorOf({ profile, relapses })?.ms ?? null;
    const data = { nowMs, episodes, careActions, moments, anchorMs, catalog, system: systemOf(profile) };
    const running = runningEpisode(episodes);
    const parts = [];
    heading.textContent = running ? c.heading : msg.views.craving.title;
    if (result) parts.push(resultCard(result));
    if (running) {
      const view = runningView({ ...data, episode: running });
      parts.push(...view.nodes);
      view.tick();
      timer = setInterval(() => {
        if (!body.isConnected) stopTimer();
        else view.tick();
      }, 1000);
    } else {
      parts.push(...idleView(data));
    }
    body.replaceChildren(...parts);
  }

  function idleView({ nowMs, episodes }) {
    const start = cravingStartCard({ db, onStarted: () => { result = null; return load(); } });
    const retro = cravingRetroCard({
      db,
      onSaved: async () => {
        result = null;
        await load(c.retro.saved);
      },
    });
    return [start, retro, statsCard(episodes, nowMs), helpCard()];
  }

  function runningView({ nowMs, episodes, episode, careActions, moments, anchorMs, catalog, system }) {
    let current = episode;
    let actions = careActions;
    const timerEl = el('p', { class: 'big', id: 'craving-timer' });
    const note = el('p', { class: 'muted', id: 'craving-soft-note', role: 'status' });

    const soft = el(
      'section',
      { class: 'card notice', id: 'craving-soft', 'aria-labelledby': 'craving-soft-h' },
      el('h3', { id: 'craving-soft-h' }, c.soft.heading),
      el('p', {}, c.soft.text)
    );
    soft.hidden = true;
    if (anchorMs !== null) {
      const tell = el('button', { type: 'button', id: 'craving-tell' }, c.soft.tell);
      tell.addEventListener('click', () =>
        run(async () => {
          const game = gameState({ anchorMs, nowMs: Date.now(), careActions: actions, moments, cravings: episodes });
          if (game.needs.find((need) => need.id === 'connection')?.state !== 'done') await toggleCareNeed(db, { anchorMs, need: 'connection' });
          await syncNeeds();
          note.textContent = c.soft.told;
        }, c.errors.step)
      );
      soft.append(el('p', { class: 'actions' }, tell));
    }
    soft.append(el('p', {}, el('a', { class: 'button-link', id: 'craving-soft-help', href: '#/dotaznik' }, c.help)), note);

    async function save(next) {
      await putRecord(db, STORE.CRAVING_EPISODES, next);
      current = next;
    }

    // --- intensity (optional; the highest value entered counts)
    const intensity = el('fieldset', { id: 'craving-intensity', class: 'segments' }, el('legend', {}, c.intensityLegend));
    const radios = new Map();
    for (const value of ['1', '2', '3', '4', '5', '']) {
      const input = el('input', { type: 'radio', name: 'intensity', value, checked: value === String(current.peak_intensity ?? '') });
      radios.set(value, input);
      input.addEventListener('change', () =>
        run(async () => {
          if (value !== '') await save(withIntensity(current, Number(value)));
          const stored = radios.get(String(current.peak_intensity ?? ''));
          if (stored) stored.checked = true;
        }, c.errors.step)
      );
      intensity.append(el('label', { class: value === '' ? 'segment segment-none' : 'segment' }, input, el('span', {}, value === '' ? c.intensityNone : c.intensity(Number(value)))));
    }

    // --- what could be tried: the five needs of the game (care actions) and two extras of the craving screen
    const tryList = el('ul', { class: 'plain-list' });
    const needBoxes = new Map();
    for (const need of NEEDS) {
      if (anchorMs === null) {
        tryList.append(el('li', {}, g.needs[need]));
        continue;
      }
      const box = el('input', { type: 'checkbox', id: `craving-need-${need}`, 'data-need': need });
      needBoxes.set(need, box);
      box.addEventListener('change', () =>
        run(async () => {
          await toggleCareNeed(db, { anchorMs, need });
          await syncNeeds();
        }, c.errors.step)
      );
      tryList.append(el('li', {}, el('label', { class: 'choice' }, box, ` ${g.needs[need]}`)));
    }
    const extraBoxes = new Map();
    for (const id of EXTRAS) {
      const box = el('input', { type: 'checkbox', id: `craving-extra-${id}`, 'data-extra': id, checked: (current.coping ?? []).includes(id) });
      extraBoxes.set(id, box);
      box.addEventListener('change', () =>
        run(async () => {
          const next = EXTRAS.filter((extra) => extraBoxes.get(extra).checked);
          const keep = (current.coping ?? []).filter((item) => !EXTRAS.includes(item));
          await save(withCoping(current, [...keep, ...next]));
        }, c.errors.step)
      );
      tryList.append(el('li', {}, el('label', { class: 'choice' }, box, ` ${c.extras[id]}`)));
    }

    async function syncNeeds() {
      if (anchorMs === null) return;
      const [fresh, freshCravings] = await Promise.all([getAll(db, STORE.CARE_ACTIONS), getAll(db, STORE.CRAVING_EPISODES)]);
      actions = fresh;
      const game = gameState({ anchorMs, nowMs: Date.now(), careActions: fresh, moments, cravings: freshCravings });
      for (const need of game.needs) {
        const box = needBoxes.get(need.id);
        if (box) box.checked = need.state === 'done';
      }
    }

    const tryCard = el('section', { class: 'card', id: 'craving-try', 'aria-labelledby': 'craving-try-h' }, el('h3', { id: 'craving-try-h' }, c.tryHeading), el('p', { class: 'muted' }, c.tryHint));
    if (anchorMs === null) tryCard.append(el('p', { class: 'muted', id: 'craving-try-noanchor' }, c.tryNoAnchor));
    tryCard.append(tryList);

    // --- the two ways out of a running craving
    const closeSlot = el('div', { id: 'craving-close-slot' });
    const passedButton = el('button', { type: 'button', id: 'craving-passed', class: 'exit-passed', 'aria-expanded': 'false', 'aria-controls': 'craving-close-slot' }, c.passedButton);
    passedButton.addEventListener('click', () =>
      run(async () => {
        const nowAtOpen = Date.now();
        actions = await getAll(db, STORE.CARE_ACTIONS);
        const form = closeForm({
          episode: current,
          careActions: actions,
          nowMs: nowAtOpen,
          onSave: async (closed) => {
            await save(closed);
            const all = await getAll(db, STORE.CRAVING_EPISODES);
            result = { minutes: minutesOf(durationMs(closed) ?? 0), total: all.filter((item) => item.outcome === 'passed').length };
            await load();
          },
        });
        closeSlot.replaceChildren(form);
        drankCard.hidden = true;
        drankButton.setAttribute('aria-expanded', 'false');
        passedButton.setAttribute('aria-expanded', 'true');
        form.querySelector('input')?.focus();
      }, c.errors.step)
    );

    const drankButton = el('button', { type: 'button', id: 'craving-drank', class: 'exit-drank', 'aria-expanded': 'false', 'aria-controls': 'craving-drank-card' }, c.drankButton);
    const drankCard = el(
      'section',
      { class: 'card', id: 'craving-drank-card', 'aria-labelledby': 'craving-drank-h' },
      el('h3', { id: 'craving-drank-h' }, c.drankButton),
      el('p', {}, c.drankText),
      slipForm({
        anchorMs,
        catalog,
        system,
        onSave: async (event) => {
          await run(async () => {
            const saveNow = Date.now();
            await putRecord(db, STORE.RELAPSE_EVENTS, event);
            await save(closeEpisode(current, { atMs: saveNow, nowMs: saveNow, outcome: 'drank', relapseEventId: event.id }));
            await syncQuietly(db);
            result = { drank: true };
            await load();
          }, msg.today.slip.failed);
        },
      })
    );
    drankCard.hidden = true;
    drankButton.addEventListener('click', () => {
      const open = drankCard.hidden;
      drankCard.hidden = !open;
      drankButton.setAttribute('aria-expanded', String(open));
      if (open) {
        closeSlot.replaceChildren();
        passedButton.setAttribute('aria-expanded', 'false');
        drankCard.querySelector('input')?.focus();
      }
    });

    const timerCard = el(
      'section',
      { class: 'card', id: 'craving-card', 'aria-labelledby': 'craving-h' },
      el('h3', { id: 'craving-h', class: 'timer-label' }, c.elapsedLabel),
      timerEl,
      el('p', { class: 'muted' }, c.started(formatDateTime(startedAtMs(current)))),
      el('p', { class: 'muted' }, c.intro),
      intensity
    );
    const exits = el('div', { id: 'craving-exits', class: 'exits' }, el('p', { class: 'actions exit-actions' }, passedButton, drankButton), closeSlot);

    const hourly = hourlyState({ anchorMs, nowMs });
    const nodes = [timerCard, tryCard, soft, ...(hourly.safetyStrip ? [safetyCard()] : []), exits, drankCard, helpCard()];

    syncNeeds().catch(() => {});

    return {
      nodes,
      tick() {
        const ms = elapsedMs(current, Date.now());
        const total = Math.floor(ms / 1000);
        timerEl.textContent = c.timer(Math.floor(total / 60), total % 60);
        soft.hidden = ms < SOFT_CARD_AFTER_MS;
      },
    };
  }

  load().catch(() => {
    if (body.isConnected) body.textContent = c.errors.load;
  });
}
