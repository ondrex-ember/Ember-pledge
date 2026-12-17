// "Dům" card of the Tělo tab (MRD 4.6e): the objects of the first month as text, next to the picture
// of the home (scene-stage.js). Draws what sceneState() says; stores nothing and asks for nothing.

import { cs } from '../i18n/cs.js';
import { daysNeeded, sceneState } from '../domain/scene.js';
import { el } from './dom.js';

const t = cs.scene;

/** The card for `days` whole days of scene progress (see `sceneDays`). */
export function sceneCard({ days }) {
  const state = sceneState({ days });
  const parts = [el('h3', { id: 'scene-h' }, t.heading), el('p', { class: 'muted', id: 'scene-lead' }, t.lead)];

  if (state.count === 0) {
    parts.push(el('p', { id: 'scene-first' }, t.firstItem(t.items[state.next.id].name, daysNeeded(state.next.day) * 24)));
  } else {
    const latest = t.items[state.latest.id];
    parts.push(
      el('p', { class: 'big', id: 'scene-count' }, t.count(state.count, state.total)),
      el('p', { id: 'scene-latest', 'data-arrived': state.arrived ? 'true' : 'false' }, t.latest(latest.name, latest.effect, state.arrived))
    );
    if (state.next) parts.push(el('p', { id: 'scene-next' }, t.next(t.items[state.next.id].name, state.inDays)));
    else parts.push(el('p', { id: 'scene-complete' }, t.complete(state.total)));
    parts.push(
      el(
        'details',
        { id: 'scene-list' },
        el('summary', {}, t.listHeading),
        el('ul', {}, ...state.unlocked.map((entry) => el('li', { 'data-item': entry.id }, t.items[entry.id].name)))
      )
    );
  }

  parts.push(el('p', { class: 'muted', id: 'scene-note' }, t.note));
  return el('section', { class: 'card', id: 'scene-card', 'data-days': String(state.days), 'aria-labelledby': 'scene-h' }, ...parts);
}
