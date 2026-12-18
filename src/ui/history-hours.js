// Historie: hourly run (chapters reached, optional "pocit" entries) and earlier runs.
// Everything is derived from the anchor, so it fits retroactively; only the feeling log is
// stored (store body_moments).

import { msg, formatDateTime } from '../i18n/index.js';
import { instantOf } from '../domain/anchor.js';
import { el } from './dom.js';

const t = msg.history.hours;

function momentItem(moment, onRemove) {
  const parts = [formatDateTime(instantOf(moment.occurred_at))];
  if (moment.mood != null) parts.push(t.moodOf(moment.mood));
  if (moment.symptoms?.length) parts.push(moment.symptoms.map((s) => `${s.name} ${s.severity}/5`).join(', '));
  const remove = el('button', { type: 'button', class: 'secondary', 'data-id': moment.id }, t.remove);
  remove.addEventListener('click', () => onRemove(moment.id));
  const item = el('li', { class: 'moment-row' }, el('span', {}, parts.join(' · ')), ' ', remove);
  if (moment.notes) item.append(el('span', { class: 'day-note' }, moment.notes));
  return item;
}

/**
 * @param {ReturnType<import('../domain/hour-history.js').hourHistory>} history
 * @param {{onRemove:(id:string)=>void}} handlers
 */
export function hoursSection(history, { onRemove }) {
  const section = el('section', { class: 'card', id: 'history-hours', 'aria-labelledby': 'history-hours-h' }, el('h3', { id: 'history-hours-h' }, t.heading));
  const { current, earlier, loose } = history;
  if (!current && earlier.length === 0 && loose.length === 0) {
    section.append(el('p', { class: 'muted', id: 'history-hours-empty' }, t.noAnchor));
    return section;
  }
  section.append(el('p', { class: 'muted' }, t.intro));

  if (current) {
    section.append(el('p', { id: 'history-run' }, `${t.runStart(formatDateTime(current.startMs))}, ${t.runHours(Math.floor(current.hours))}`));
    if (current.chapters.length > 0) {
      const list = el('ul', { class: 'plain-list', id: 'history-chapters' });
      for (const chapter of current.chapters) {
        list.append(el('li', { 'data-chapter': chapter.id }, t.chapterAt(msg.body.hours.chapters[chapter.id].name, formatDateTime(chapter.atMs))));
      }
      section.append(el('h4', {}, t.reached), list);
    }
    section.append(el('h4', {}, t.momentsHeading));
    if (current.moments.length === 0) {
      section.append(el('p', { class: 'muted', id: 'history-moments-empty' }, t.noMoments));
    } else {
      const list = el('ul', { class: 'plain-list', id: 'history-moments' });
      for (const moment of current.moments) list.append(momentItem(moment, onRemove));
      section.append(list);
    }
  }

  if (earlier.length > 0) {
    const list = el('ul', { class: 'plain-list', id: 'history-earlier' });
    for (const run of earlier) {
      const extra = run.moments > 0 ? `, ${t.earlierMoments(run.moments)}` : '';
      list.append(el('li', {}, `${t.earlierItem(formatDateTime(run.startMs), formatDateTime(run.endMs), Math.floor(run.hours))}${extra}`));
    }
    section.append(el('h4', {}, t.earlierHeading), list);
  }

  if (loose.length > 0) {
    const list = el('ul', { class: 'plain-list', id: 'history-loose' });
    for (const moment of loose) list.append(momentItem(moment, onRemove));
    section.append(el('h4', {}, t.looseHeading), list);
  }
  return section;
}
