// "Strážce ohně" card (GAME_DESIGN.md G0): the five small needs as optional check boxes, the
// feeling log status, when the needs renew, and the always visible "I need help" link.
// Draws what gameState() says; stores nothing itself (the view passes `onToggle`).

import { msg } from '../i18n/index.js';
import { splitDuration } from '../domain/body-hours.js';
import { NEEDS } from '../domain/game.js';
import { el } from './dom.js';

const g = msg.body.game;

function renewalText(game) {
  if (game.window?.kind === 'day') return g.renewDay;
  const { hours, minutes } = splitDuration(game.msToRenewal);
  return g.renewHours(hours, minutes);
}

function countText(game) {
  return g.count(game.needs.filter((need) => need.state === 'done').length, NEEDS.length);
}

function cravingCountText(game) {
  return g.cravingCount(game.passedTotal ?? 0);
}

/**
 * Card with one check box per need. `name` is the optional avatar name from the profile;
 * `extra` is an optional node (the "Mám chuť" entry) shown above the permanent help link.
 */
export function needsCard(game, { name = '', onToggle, extra = null }) {
  const list = el('ul', { class: 'plain-list' });
  for (const need of game.needs) {
    const box = el('input', { type: 'checkbox', id: `need-${need.id}`, 'data-need': need.id, checked: need.state === 'done' });
    box.addEventListener('change', () => onToggle(need.id));
    list.append(el('li', {}, el('label', { class: 'choice' }, box, ` ${g.needs[need.id]}`)));
  }
  const title = name.trim() === '' ? g.heading : g.headingNamed(name.trim());
  return el(
    'section',
    { class: 'card needs-card', id: 'needs-card', 'data-window': game.window?.kind ?? '', 'aria-labelledby': 'needs-h' },
    el('h3', { id: 'needs-h' }, title),
    el('p', { class: 'muted' }, g.intro),
    list,
    el('p', { class: 'muted', id: 'needs-count' }, countText(game)),
    el('p', { class: 'muted', id: 'needs-feeling' }, game.feeling.state === 'done' ? g.feelingDone : g.feelingOpen),
    el('p', { class: 'muted', id: 'needs-renewal' }, renewalText(game)),
    el('p', { class: 'muted', id: 'needs-craving-count', hidden: (game.passedTotal ?? 0) === 0 }, cravingCountText(game)),
    ...(extra ? [extra] : []),
    el('p', { class: 'needs-help' }, el('a', { class: 'button-link', id: 'needs-help', href: '#/dotaznik' }, g.help)),
    el('p', { class: 'muted' }, g.helpHint)
  );
}

/** Updates a card made by needsCard() in place, so keyboard focus stays where it is. */
export function syncNeedsCard(root, game) {
  if (!root) return;
  for (const need of game.needs) {
    const box = root.querySelector(`input[data-need="${need.id}"]`);
    if (box) box.checked = need.state === 'done';
  }
  const set = (id, text) => {
    const node = root.querySelector(id);
    if (node) node.textContent = text;
  };
  set('#needs-count', countText(game));
  set('#needs-feeling', game.feeling.state === 'done' ? g.feelingDone : g.feelingOpen);
  set('#needs-renewal', renewalText(game));
  const counter = root.querySelector('#needs-craving-count');
  if (counter) {
    counter.textContent = cravingCountText(game);
    counter.hidden = (game.passedTotal ?? 0) === 0;
  }
}
