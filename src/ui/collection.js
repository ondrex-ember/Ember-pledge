// "Sbírka" card of the Tělo tab (MRD 4.6g): one object for each day of the year, in seven groups.
// Draws what catalogState() says; stores nothing and asks for nothing. A place of an object that is
// not there yet shows only its day number (no name, no picture: nothing to download early).

import { cs } from '../i18n/cs.js';
import { CATALOG, catalogState } from '../domain/catalog.js';
import { el } from './dom.js';

const t = cs.collection;

function itemCell(entry) {
  return el(
    'li',
    { class: 'collection-item', 'data-item': entry.id, 'data-day': String(entry.day) },
    // The name is the text next to the picture, so the picture itself is decoration (alt="").
    el('img', { src: entry.sprite, width: entry.width, height: entry.height, alt: '', loading: 'lazy', decoding: 'async' }),
    el('span', { class: 'collection-name' }, entry.name)
  );
}

function lockedCell(entry) {
  return el('li', { class: 'collection-locked', 'aria-hidden': 'true', 'data-day': String(entry.day) }, String(entry.day));
}

/**
 * The card for `days` whole days of progress (the home's `sceneDays`). The group of the newest object is
 * open; `openGroups` (a Set of group ids) keeps the groups the person had opened when the card is redrawn.
 */
export function collectionCard({ days, openGroups = null }) {
  const state = catalogState({ days });
  const open = openGroups ?? new Set([state.latestGroup]);
  const there = new Set(state.unlocked.map((entry) => entry.id));
  const latest = state.latest;

  const parts = [
    el('h3', { id: 'collection-h' }, t.heading),
    el('p', { class: 'muted', id: 'collection-lead' }, t.lead),
    el('p', { class: 'big', id: 'collection-count' }, t.count(state.count, state.total)),
    el('p', { id: 'collection-latest', 'data-arrived': state.arrived ? 'true' : 'false' }, t.latest(latest.name, state.arrived)),
  ];
  if (state.next) parts.push(el('p', { id: 'collection-next' }, t.next(state.next.name, state.inDays)));
  else parts.push(el('p', { id: 'collection-complete' }, t.complete(state.total)));

  for (const group of state.groups) {
    const entries = CATALOG.filter((entry) => entry.group === group.id);
    parts.push(
      el(
        'details',
        { class: 'collection-group', 'data-group': group.id, open: open.has(group.id) },
        el('summary', {}, el('span', {}, t.groups[group.id]), ' ', el('span', { class: 'collection-n' }, t.groupCount(group.count, group.total))),
        el('ul', { class: 'collection-grid' }, ...entries.map((entry) => (there.has(entry.id) ? itemCell(entry) : lockedCell(entry))))
      )
    );
  }

  parts.push(el('p', { class: 'muted', id: 'collection-note' }, t.note));
  return el('section', { class: 'card', id: 'collection-card', 'data-days': String(state.days), 'aria-labelledby': 'collection-h' }, ...parts);
}

/**
 * Brings the card up to date for `days` and says whether it is there. It is there from the second object on
 * (the object of day 1 stands from the first moment and is no news), also in hourly mode after a lapse: the
 * collection never shrinks. A card that is there is redrawn in place: the groups the person had opened stay
 * open and the group of the newest object opens; a card that is not yet there goes right after the Dům card.
 */
export function syncCollectionCard(root, { days }) {
  const old = root.querySelector('#collection-card');
  if (old) {
    const open = new Set([...old.querySelectorAll('details.collection-group[open]')].map((node) => node.dataset.group));
    open.add(catalogState({ days }).latestGroup);
    old.replaceWith(collectionCard({ days, openGroups: open }));
    return true;
  }
  const home = root.querySelector('#scene-card');
  if (!home || !(days >= 1)) return false;
  home.after(collectionCard({ days }));
  return true;
}
