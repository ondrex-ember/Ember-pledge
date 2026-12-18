// "Můj svět" card of the Tělo tab (MRD 4.6g): the home and the collection as one, in zones (Dům, Knihovna, Dílna,
// Zahrada). Draws what worldState() says; stores nothing and asks for nothing. A zone that has no object yet is one
// line (no pictures: nothing to download early); an open zone shows only the objects that are there.
// The picture of the home (scene-stage.js) is a separate element of the view; "V obrázku" marks what it already draws.
// Since build 25 an object that is there is a button that opens its detail (item-modal.js).

import { itemName, msg } from '../i18n/index.js';
import { homeObjectOf, isDrawn, worldState } from '../domain/world.js';
import { daysNeeded } from '../domain/scene.js';
import { el } from './dom.js';
import { openItemModal } from './item-modal.js';

const t = msg.world;

/** The line that says what a drawn object does in the home (scene.js), or ''. */
const effectOf = (entry) => {
  const home = homeObjectOf(entry);
  return home ? msg.scene.items[home.id].effect : '';
};

function itemCell(entry) {
  const drawn = isDrawn(entry);
  return el(
    'li',
    { class: 'world-item', 'data-item': entry.id, 'data-day': String(entry.day), 'data-drawn': drawn ? 'true' : 'false' },
    el(
      'button',
      { type: 'button', class: 'world-open', 'aria-haspopup': 'dialog' },
      // The name is the text next to the picture, so the picture itself is decoration (alt="").
      el('img', { src: entry.sprite, width: entry.width, height: entry.height, alt: '', loading: 'lazy', decoding: 'async' }),
      el('span', { class: 'world-name' }, itemName(entry)),
      ...(drawn ? [el('span', { class: 'world-tag' }, t.inPicture)] : [])
    )
  );
}

/** What the picture of the home shows besides the catalog's objects: the base, the extras and what each object does. */
function sceneParts(state) {
  const parts = [
    el('h4', { class: 'world-sub' }, t.baseHeading),
    el('ul', { class: 'world-flat', id: 'world-base' }, ...state.base.map((entry) => el('li', { 'data-base': entry.id }, t.base[entry.id]))),
  ];
  if (state.extras.length > 0) {
    parts.push(
      el('h4', { class: 'world-sub' }, t.extrasHeading),
      el(
        'ul',
        { class: 'world-flat', id: 'world-extras' },
        ...state.extras.map((entry) => el('li', { 'data-extra': entry.id, 'data-day': String(entry.day) }, t.extra(msg.scene.items[entry.id].name, entry.day)))
      )
    );
  }
  const notes = [
    ...state.unlocked.filter((entry) => homeObjectOf(entry)).map((entry) => ({ id: entry.id, day: entry.day, name: itemName(entry), effect: effectOf(entry) })),
    ...state.extras.map((entry) => ({ id: entry.id, day: entry.day, name: msg.scene.items[entry.id].name, effect: msg.scene.items[entry.id].effect })),
  ].sort((a, b) => a.day - b.day);
  if (notes.length > 0) {
    parts.push(
      el(
        'details',
        { id: 'world-notes' },
        el('summary', {}, t.notesHeading),
        el('ul', {}, ...notes.map((note) => el('li', { 'data-note': note.id }, `${note.name}: ${note.effect}.`)))
      )
    );
  }
  return parts;
}

function zoneBlock(zone, state, open) {
  const label = t.zones[zone.id];
  if (zone.locked) return el('p', { class: 'world-locked', 'data-zone': zone.id }, t.zoneLocked(label, zone.firstInDays));
  const parts = [el('ul', { class: 'world-grid' }, ...zone.items.map(itemCell))];
  parts.push(
    zone.next
      ? el('p', { class: 'world-zone-next', 'data-zone': zone.id }, t.zoneNext(itemName(zone.next), zone.inDays))
      : el('p', { class: 'world-zone-next', 'data-zone': zone.id }, t.zoneComplete(zone.total))
  );
  if (zone.scene) parts.push(...sceneParts(state));
  return el(
    'details',
    { class: 'world-zone', 'data-zone': zone.id, open },
    el('summary', {}, el('span', {}, label), ' ', el('span', { class: 'world-n' }, t.zoneCount(zone.count, zone.total))),
    ...parts
  );
}

/**
 * The card for `days` whole days of progress (the home's `sceneDays`). The zone of the newest object is open;
 * `openZones` (a Set of zone ids) keeps the zones the person had opened when the card is redrawn.
 */
export function worldCard({ days, openZones = null }) {
  const state = worldState({ days });
  const open = openZones ?? new Set([state.latestZone]);
  const latest = state.latest;

  const parts = [el('h3', { id: 'world-h' }, t.heading), el('p', { class: 'muted', id: 'world-lead' }, t.lead), el('p', { class: 'big', id: 'world-count' }, t.count(state.count, state.total))];
  // The object of day 1 stands from the first moment and is no news: the line about the newest one starts with the second.
  if (latest.day > 1) parts.push(el('p', { id: 'world-latest', 'data-arrived': state.arrived ? 'true' : 'false' }, t.latest(itemName(latest), effectOf(latest), state.arrived)));
  if (state.next) {
    parts.push(el('p', { id: 'world-next' }, state.days === 0 ? t.nextHours(itemName(state.next), daysNeeded(state.next.day) * 24) : t.next(itemName(state.next), state.inDays)));
  } else {
    parts.push(el('p', { id: 'world-complete' }, t.complete(state.total)));
  }
  for (const zone of state.zones) parts.push(zoneBlock(zone, state, open.has(zone.id)));
  parts.push(el('p', { class: 'muted', id: 'world-note' }, t.note));
  const card = el('section', { class: 'card', id: 'world-card', 'data-days': String(state.days), 'aria-labelledby': 'world-h' }, ...parts);
  card.addEventListener('click', (event) => {
    const button = event.target.closest('.world-open');
    if (button) openItemModal(button.closest('li').dataset.item, { days: state.days, opener: button });
  });
  return card;
}

/**
 * Redraws the card in place for `days` and says whether it is there. The zones the person had opened stay open and the
 * zone of the newest object opens. The view puts the card in; this never adds one, so a view without it stays without.
 */
export function syncWorldCard(root, { days }) {
  const old = root.querySelector('#world-card');
  if (!old) return false;
  const open = new Set([...old.querySelectorAll('details.world-zone[open]')].map((node) => node.dataset.zone));
  open.add(worldState({ days }).latestZone);
  old.replaceWith(worldCard({ days, openZones: open }));
  return true;
}
