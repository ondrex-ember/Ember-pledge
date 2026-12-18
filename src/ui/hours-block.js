// The hour block of the first 48 hours (MRD 4.6c): the chapter, the time since the last drink, the 48-cell strip and the
// countdown to the next chapter, with the short text and its sources. Since build 29 it is part of Dnes (the hero card,
// src/ui/today-hero.js); Svět keeps only the picture of the home. Draws what hourlyState() says and stores nothing.
//
// Safety invariant (build 28, MRD 12.35): a view that shows `#hours-card` also shows `#body-disclaimer` (body-parts.js).

import { msg } from '../i18n/index.js';
import { REFERENCES } from '../domain/body.js';
import { hourCells, splitDuration } from '../domain/body-hours.js';
import { doiLink } from './body-parts.js';
import { el, svg } from './dom.js';

const t = msg.body;
const h = msg.body.hours;

const STRIP_CELL = 10;
const STRIP_HEIGHT = 18;
const STRIP_GAP = 2;
/** Extra space before the first cell of each chapter (6, 12, 24 and 36 h). */
const STRIP_CHAPTER_GAP = 5;

function formatLeft(ms) {
  const { hours, minutes } = splitDuration(ms);
  return { hours, minutes };
}

/** 48 cells, one per hour: done, the current one, and the hours still ahead; wider gaps mark chapters. */
export function hourStrip(hours) {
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
export function stripCaption(hours) {
  return el('p', { class: 'muted strip-caption', id: 'hour-strip-caption', 'aria-hidden': 'true' }, h.stripCaption(Math.floor(Math.min(Math.max(hours, 0), 48)), 48));
}

function nextText(state) {
  const left = formatLeft(state.msToNext);
  return state.nextId === 'daily' ? h.dailyIn(left.hours, left.minutes) : h.nextIn(h.chapters[state.nextId].name, left.hours, left.minutes);
}

function elapsedText(state) {
  const whole = Math.floor(state.hours);
  return h.elapsed(whole, Math.floor((state.hours - whole) * 60));
}

/** The block for an hours-mode `state` (hourlyState). A <section> of its own so it can sit inside the hero card. */
export function hoursBlock(state) {
  const chapter = state.chapter;
  const text = h.chapters[chapter.id];
  const block = el(
    'section',
    { class: 'hours-block', id: 'hours-card', 'data-chapter': chapter.id, 'data-phase': chapter.phase, 'aria-labelledby': 'hours-h' },
    el('h3', { id: 'hours-h' }, h.heading),
    el('p', { class: 'muted', id: 'hours-chapter-no' }, h.chapterOf(state.index + 1, state.total)),
    el('p', { class: 'big', id: 'hours-chapter' }, text.name),
    el('p', { id: 'hours-lead' }, text.lead),
    el('p', { id: 'hours-elapsed' }, elapsedText(state)),
    hourStrip(state.hours),
    stripCaption(state.hours),
    el('p', { class: 'muted', id: 'hours-next' }, nextText(state)),
    el('p', { class: 'body-text', id: 'hours-text' }, text.text),
    el('p', { class: 'muted' }, h.flameNote)
  );

  const sources = el('details', {}, el('summary', {}, t.sourcesSummary));
  const list = el('ul', { class: 'plain-list' });
  for (const key of chapter.refs) list.append(el('li', {}, doiLink(REFERENCES[key]), REFERENCES[key].fullText ? '' : ` ${t.abstractOnly}`));
  sources.append(list);
  block.append(sources);
  return block;
}

/**
 * Moves the countdown, the time and the strip of a block made by hoursBlock() in place (no redraw, so an open
 * "Zdroje" stays open). Returns true when a new hour was filled in, i.e. when the flame (which grows by the hour) needs redrawing.
 */
export function syncHoursBlock(root, state) {
  if (!root) return false;
  const set = (id, text) => {
    const node = root.querySelector(id);
    if (node) node.textContent = text;
  };
  set('#hours-next', nextText(state));
  set('#hours-elapsed', elapsedText(state));
  const strip = root.querySelector('#hour-strip');
  if (strip && Number(strip.getAttribute('data-done')) !== hourCells(state.hours).filter((cell) => cell.state === 'done').length) {
    strip.replaceWith(hourStrip(state.hours));
    root.querySelector('#hour-strip-caption')?.replaceWith(stripCaption(state.hours));
    return true;
  }
  return false;
}
