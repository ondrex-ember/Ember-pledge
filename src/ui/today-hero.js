// The top of Dnes (build 29, MRD 4.2 and 4.6; the look of build 30): the date and the painted flame; beside it the big number
// of confirmed days with the time since the start and the bar of the open day, or, in the first 48 hours, the hour block; then
// the quick actions. Presentation of what the domain layer says (src/ui/run-snapshot.js); nothing is computed here that a rule needs.
//
// The big number is always `summary.confirmedDays`: days the person confirmed after they were over. It is not the streak
// (`summary.streak.days`, shown in the summary card) and not the time since the last drink (the line under it).

import { msg } from '../i18n/index.js';
import { sinceParts } from '../domain/body-hours.js';
import { dayProgress } from '../domain/today.js';
import { cravingEntry } from './craving.js';
import { el } from './dom.js';
import { glyph } from './icons.js';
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

/** The open day: "29. potvrzený den" and how far the day is from midnight. Only in daily mode (the hour strip is the bar of the first 48 hours). */
function dayProgressRow({ nowMs, confirmedDays, pendingYesterday }) {
  const percent = dayProgress(nowMs);
  return el(
    'div',
    { class: 'day-progress', id: 'today-day-progress' },
    el(
      'p',
      { class: 'day-progress-head' },
      // While yesterday is not answered the ordinal would be a guess, so the row only says "today".
      el('span', { id: 'today-day-label' }, pendingYesterday ? t.dayProgress.open : t.dayProgress.label(confirmedDays + 1)),
      el('span', { class: 'muted', id: 'today-day-percent', 'aria-hidden': 'true' }, t.dayProgress.percent(percent))
    ),
    el('progress', { id: 'today-day-bar', max: '100', value: String(percent), 'aria-label': t.dayProgress.aria(percent) })
  );
}

/** Moves the bar of the open day in place; returns false when there is none. */
export function syncDayProgress(hero, nowMs) {
  const bar = hero.querySelector('#today-day-bar');
  if (!bar) return false;
  const percent = dayProgress(nowMs);
  bar.value = percent;
  bar.setAttribute('aria-label', t.dayProgress.aria(percent));
  const label = hero.querySelector('#today-day-percent');
  if (label) label.textContent = t.dayProgress.percent(percent);
  return true;
}

/**
 * @param {{ nowMs: number, name: string, state: object, summary: object, game: object, tierId: string, mood: number | null, pendingYesterday?: boolean }} options
 *   `pendingYesterday`: yesterday has no answer yet (the morning card asks), so the bar of the open day does not name an ordinal.
 */
export function todayHero({ nowMs, name, state, summary, game, tierId, mood, pendingYesterday = false }) {
  const hero = el(
    'section',
    { class: 'card today-hero', id: 'today-hero', 'data-mode': state.mode, 'aria-labelledby': 'today-date' },
    el('p', { class: 'today-date', id: 'today-date' }, t.dateLine(nowMs)),
    ...(name ? [el('p', { id: 'avatar-greeting' }, t.greeting(name))] : [])
  );
  const flame = el('div', { class: 'hero-flame', id: 'today-flame' }, heroFlame({ state, game, tierId, mood }));
  if (state.mode === 'hours') {
    hero.append(flame, hoursBlock(state));
    return hero;
  }
  const number = String(summary.confirmedDays);
  const readout = el(
    'div',
    { class: 'hero-readout' },
    el(
      'p',
      { class: 'hero-count', id: 'today-hero-count' },
      el('span', { class: 'hero-number', id: 'today-confirmed-number', 'data-digits': String(number.length) }, number),
      ' ',
      el('span', { class: 'hero-label', id: 'today-confirmed-label' }, t.confirmedLabel(summary.confirmedDays))
    )
  );
  if (state.mode === 'days') {
    const { days, hours } = sinceParts({ anchorMs: state.anchorMs, nowMs });
    readout.append(el('p', { class: 'muted', id: 'today-since' }, t.since(days, hours)));
  }
  hero.append(el('div', { class: 'hero-stage' }, flame, readout));
  if (state.mode === 'days') hero.append(dayProgressRow({ nowMs, confirmedDays: summary.confirmedDays, pendingYesterday }));
  return hero;
}

/**
 * The three quick actions: "Mám chuť" (one tap writes the craving, craving.js), "Dal/a jsem si" (opens the form further down)
 * and "Potřebuju pomoc" (155 / 112 and the questionnaire). `onSlip` opens and focuses the slip form.
 */
export function todayActions({ db, episode, nowMs, onSlip }) {
  const slip = el('button', { type: 'button', id: 'slip-open', class: 'secondary action-button action-done', 'aria-controls': 'slip-card' }, glyph('check'), msg.today.slip.summary);
  slip.addEventListener('click', onSlip);
  const craving = cravingEntry({ db, episode, nowMs, headingLevel: 'h3', bare: true });
  craving.querySelector('.craving-button')?.prepend(glyph('flame'));
  return el(
    'section',
    { class: 'card today-actions', id: 'today-actions', 'aria-label': t.actionsLabel },
    el(
      'div',
      { class: 'action-grid' },
      el('div', { class: 'action-cell', id: 'craving-card' }, craving),
      el('div', { class: 'action-cell' }, slip),
      el('div', { class: 'action-cell' }, el('a', { class: 'button-link action-button action-help', id: 'today-help', href: '#/dotaznik' }, msg.body.game.help))
    ),
    el('p', { class: 'muted' }, msg.body.game.helpHint)
  );
}
