// Pokrok > Tělo (build 28, MRD 12.35): the overview of the body systems and their sources, moved from Svět.
// Qualitative, unverified content: the permanent disclaimer is always the first thing under the heading, the texts
// of the systems are the ones Svět showed before. During the first 48 hours the hour chapters (on Svět) replace the
// overview, exactly as before; this view then says so and links there. Data comes from src/ui/run-snapshot.js.

import { msg } from '../i18n/index.js';
import { hourlyState } from '../domain/body-hours.js';
import { VIEW_TICK_MS, bodyDisclaimer, safetyStrip, sourcesRow, systemRow } from './body-parts.js';
import { el } from './dom.js';
import { loadRunSnapshot } from './run-snapshot.js';

const t = msg.body;
const h = msg.body.hours;

function systemsBlock({ state, summary, overview }) {
  const systems = el(
    'div',
    { id: 'body-systems' },
    el('h3', { class: 'body-heading' }, t.pageHeading),
    el('p', { class: 'muted', id: 'body-subtitle' }, t.pageSubtitle)
  );
  systems.append(
    state.mode === 'days'
      ? el('p', { class: 'muted', id: 'body-streak' }, h.daysMode(state.days))
      : el('p', { class: 'muted', id: 'body-streak' }, t.streakLine(summary.streak.days))
  );
  for (const entry of overview.systems) systems.append(systemRow(entry));
  systems.append(sourcesRow());
  return systems;
}

function hoursNote() {
  return el(
    'section',
    { class: 'card', id: 'body-systems-note', 'aria-labelledby': 'body-systems-note-h' },
    el('h3', { id: 'body-systems-note-h' }, t.systemsHeading),
    el('p', {}, t.systemsHoursNote),
    el('p', {}, el('a', { href: '#/dnes', id: 'body-systems-hours-link' }, t.systemsHoursLink))
  );
}

/** @returns {(() => void) | null} the function that stops the view's timer when the view is left */
export function renderBodySystems(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.bodySystems.title), bodyDisclaimer());
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return null;
  }
  const content = el('div', { id: 'body-systems-content' });
  container.append(content);

  let rendered = { mode: null, days: null, anchorMs: null };
  let timer = null;
  let disposed = false;

  async function load() {
    const snapshot = await loadRunSnapshot(db);
    if (disposed || !content.isConnected) return;
    const { state, anchor } = snapshot;
    rendered = { mode: state.mode, days: state.days ?? null, anchorMs: anchor?.ms ?? null };
    content.replaceChildren(...(state.safetyStrip ? [safetyStrip()] : []), state.mode === 'hours' ? hoursNote() : systemsBlock(snapshot));
  }

  // A new mode or a new whole day while the view is open: read again (nothing to type here, so a redraw loses nothing).
  function tick() {
    if (disposed || rendered.mode === null) return;
    const state = hourlyState({ anchorMs: rendered.anchorMs, nowMs: Date.now() });
    if (state.mode !== rendered.mode || (state.mode === 'days' && state.days !== rendered.days)) load().catch(() => {});
  }

  load()
    .then(() => {
      if (!disposed) timer = setInterval(tick, VIEW_TICK_MS);
    })
    .catch(() => {
      if (!disposed && content.isConnected) content.textContent = msg.today.loadFailed;
    });

  return () => {
    disposed = true;
    clearInterval(timer);
    timer = null;
  };
}
