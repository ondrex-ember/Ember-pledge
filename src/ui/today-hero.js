// The top of Dnes (build 29, MRD 4.2 and 4.6): the date, the painted flame and, under it, either the hour block of the first
// 48 hours or the number of confirmed days with the time since the start; then the quick actions. Presentation of what the
// domain layer says (src/ui/run-snapshot.js); nothing is computed here that a rule needs.
//
// The big number is always `summary.confirmedDays`: days the person confirmed after they were over. It is not the streak
// (`summary.streak.days`, shown in the summary card) and not the time since the last drink (the line under it).

import { msg } from '../i18n/index.js';
import { sinceParts } from '../domain/body-hours.js';
import { cravingEntry } from './craving.js';
import { el } from './dom.js';
import { runFlame, stopFlameLoops } from './flame-avatar.js';
import { hoursBlock } from './hours-block.js';

const t = msg.today;

/** The flame of the hero: the same flame Svět shows for the same moment. */
function heroFlame({ state, game, tierId, mood }) {
  return runFlame({ state, game, tierId, mood }).avatar;
}

/** Draws the flame of an existing hero again (a new hour filled in, so the flame grew). */
export function redrawHeroFlame(hero, options) {
  stopFlameLoops(); // the hero flame is the only one with a loop on Dnes
  hero.querySelector('#today-flame')?.replaceChildren(heroFlame(options));
}

/** Updates the "since" line of the daily mode in place; returns false when there is no such line. */
export function syncSince(hero, { anchorMs, nowMs }) {
  const line = hero.querySelector('#today-since');
  if (!line) return false;
  const { days, hours } = sinceParts({ anchorMs, nowMs });
  line.textContent = t.since(days, hours);
  return true;
}

/**
 * @param {{ nowMs: number, name: string, state: object, summary: object, game: object, tierId: string, mood: number | null }} options
 */
export function todayHero({ nowMs, name, state, summary, game, tierId, mood }) {
  const hero = el(
    'section',
    { class: 'card today-hero', id: 'today-hero', 'data-mode': state.mode, 'aria-labelledby': 'today-date' },
    el('p', { class: 'today-date', id: 'today-date' }, t.dateLine(nowMs)),
    ...(name ? [el('p', { id: 'avatar-greeting' }, t.greeting(name))] : []),
    el('div', { class: 'hero-flame', id: 'today-flame' }, heroFlame({ state, game, tierId, mood }))
  );
  if (state.mode === 'hours') {
    hero.append(hoursBlock(state));
    return hero;
  }
  hero.append(
    el(
      'p',
      { class: 'hero-count', id: 'today-hero-count' },
      el('span', { class: 'hero-number', id: 'today-confirmed-number' }, String(summary.confirmedDays)),
      ' ',
      el('span', { class: 'hero-label', id: 'today-confirmed-label' }, t.confirmedLabel(summary.confirmedDays))
    )
  );
  if (state.mode === 'days') {
    const { days, hours } = sinceParts({ anchorMs: state.anchorMs, nowMs });
    hero.append(el('p', { class: 'muted', id: 'today-since' }, t.since(days, hours)));
  }
  return hero;
}

/**
 * The three quick actions: "Mám chuť" (one tap writes the craving, craving.js), "Dal/a jsem si" (opens the form further down)
 * and "Potřebuju pomoc" (155 / 112 and the questionnaire). `onSlip` opens and focuses the slip form.
 */
export function todayActions({ db, episode, nowMs, onSlip }) {
  const slip = el('button', { type: 'button', id: 'slip-open', class: 'secondary action-button', 'aria-controls': 'slip-card' }, msg.today.slip.summary);
  slip.addEventListener('click', onSlip);
  return el(
    'section',
    { class: 'card today-actions', id: 'today-actions', 'aria-label': t.actionsLabel },
    el(
      'div',
      { class: 'action-grid' },
      el('div', { class: 'action-cell', id: 'craving-card' }, cravingEntry({ db, episode, nowMs, headingLevel: 'h3', bare: true })),
      el('div', { class: 'action-cell' }, slip),
      el('div', { class: 'action-cell' }, el('a', { class: 'button-link action-button', id: 'today-help', href: '#/dotaznik' }, msg.body.game.help))
    ),
    el('p', { class: 'muted' }, msg.body.game.helpHint)
  );
}
