// "Série a hodiny" card on Dnes: shows since when the hours run and offers "Začít novou
// sérii" (MRD 4.2a). The button only moves the hour anchor to now; it confirms no day.
// With a series already running it asks first, because the hours start again.

import { msg, formatDateTime } from '../i18n/index.js';
import { el } from './dom.js';

const t = msg.today.series;

/**
 * @param {{anchorMs:number|null, nowMs:number, onStart:()=>Promise<void>}} options
 */
export function seriesCard({ anchorMs, nowMs, onStart }) {
  const card = el('section', { class: 'card', id: 'series-card', 'aria-labelledby': 'series-h' }, el('h3', { id: 'series-h' }, t.heading));
  const hours = anchorMs === null ? null : Math.floor(Math.max(0, nowMs - anchorMs) / 3_600_000);
  card.append(
    el(
      'p',
      { id: 'series-state' },
      anchorMs === null ? t.none : `${t.running(formatDateTime(anchorMs))} ${msg.body.hours.elapsedShort(hours)}`
    ),
    el('p', { class: 'muted' }, t.note)
  );
  if (anchorMs !== null) card.append(el('p', {}, el('a', { href: '#/svet', id: 'series-body-link' }, msg.nav.body)));

  const message = el('p', { id: 'series-error', role: 'alert' });
  const start = el('button', { type: 'button', id: 'series-start' }, t.start);
  const confirm = el('div', { id: 'series-confirm', hidden: true });

  async function run() {
    start.disabled = true;
    try {
      await onStart();
    } catch {
      message.textContent = t.failed;
      start.disabled = false;
    }
  }

  if (anchorMs === null) {
    start.addEventListener('click', run);
  } else {
    const yes = el('button', { type: 'button', id: 'series-confirm-yes' }, t.confirm);
    const no = el('button', { type: 'button', class: 'secondary', id: 'series-confirm-no' }, t.cancel);
    confirm.append(el('p', { class: 'notice-soft' }, t.confirmText), el('p', { class: 'actions' }, yes, no));
    start.addEventListener('click', () => {
      confirm.hidden = false;
      start.hidden = true;
      yes.focus();
    });
    no.addEventListener('click', () => {
      confirm.hidden = true;
      start.hidden = false;
      start.focus();
    });
    yes.addEventListener('click', run);
  }
  card.append(el('p', { class: 'actions' }, start), confirm, message);
  return card;
}
