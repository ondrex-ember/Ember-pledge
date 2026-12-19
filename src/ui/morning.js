// Morning card for yesterday on Dnes (MRD 4.2a): a day is confirmed only after it is over,
// so the user says how yesterday really was. Pure DOM; saving is done by the caller.
//   "Bez alkoholu" – one tap saves an abstinent check-in for yesterday;
//   "Pil/a jsem"   – opens the drink form for yesterday (a relapse event with drinks).
// A yesterday that is already confirmed or already a lapse (logged in the evening or at
// night) is only shown; nothing is asked again. Mood, symptoms and a note stay optional.

import { msg, formatDate } from '../i18n/index.js';
import { checkinForm } from './checkin-form.js';
import { slipForm } from './slip.js';
import { el } from './dom.js';
import { glyph } from './icons.js';

const t = msg.today.morning;

/**
 * @param {{review: object, anchorMs: number|null, catalog: object[], system: string,
 *          now?: () => number,
 *          onConfirm: () => Promise<void>,
 *          onRelapse: (event: object) => Promise<void>,
 *          onDetails: (values: object) => Promise<void>}} options
 *   `review` is the result of morningReview() (src/domain/today.js), never null here.
 */
export function morningCard({ review, anchorMs, catalog, system, now, onConfirm, onRelapse, onDetails }) {
  const card = el('section', { class: 'card morning-card', id: 'morning-card', 'data-status': review.status, 'aria-labelledby': 'morning-row-name' });
  // The card is one row, "Včerejší záznam" (build 30). It is open while yesterday still waits for an answer (one tap
  // away, as before) and closed once it is answered, showing only the short state.
  const body = el('div', { class: 'morning-body' }, el('h3', { id: 'morning-h' }, t.heading(formatDate(review.date))));
  const message = el('p', { id: 'morning-error', role: 'alert' });

  if (review.status === 'unrecorded') {
    body.append(el('p', {}, t.intro));
    const yes = el('button', { type: 'button', id: 'morning-yes', class: 'big-button' }, t.yes);
    const no = el('button', { type: 'button', id: 'morning-no', class: 'big-button secondary', 'aria-expanded': 'false' }, t.no);
    const drinkPanel = el('div', { id: 'morning-drinks', hidden: true });
    drinkPanel.append(slipForm({ day: review.date, anchorMs, catalog, system, now, onSave: onRelapse }));

    yes.addEventListener('click', async () => {
      yes.disabled = true;
      message.textContent = '';
      try {
        await onConfirm();
      } catch {
        message.textContent = t.failed;
        yes.disabled = false;
      }
    });
    no.addEventListener('click', () => {
      drinkPanel.hidden = !drinkPanel.hidden;
      no.setAttribute('aria-expanded', String(!drinkPanel.hidden));
      if (!drinkPanel.hidden) drinkPanel.querySelector('input, select')?.focus();
    });
    body.append(el('p', { class: 'actions' }, yes, no), drinkPanel, message);
  } else {
    body.append(el('p', { id: 'morning-state' }, t.state[review.status]));
    if (review.portions > 0) body.append(el('p', { class: 'muted' }, t.portions(review.portions)));
  }

  // Mood, symptoms and a note for yesterday (also the place to correct the answer).
  const details = el('details', { id: 'morning-details' }, el('summary', {}, t.detailsSummary));
  details.append(
    checkinForm({
      existing: review.checkin,
      date: review.date,
      heading: t.detailsSummary,
      legend: msg.today.morning.heading(formatDate(review.date)),
      note: review.hasRelapse && review.status === 'lapse' ? msg.history.relapseNote : '',
      onSubmit: (values) => onDetails(values),
    })
  );
  body.append(details);

  if (review.olderUnrecorded > 0) {
    body.append(
      el('p', { class: 'muted', id: 'morning-older' }, `${t.older(review.olderUnrecorded)} `, el('a', { href: '#/zaznamy' }, t.olderLink))
    );
  }
  card.append(
    el(
      'details',
      { class: 'morning-row', id: 'morning-row', open: review.status === 'unrecorded' },
      el(
        'summary',
        {},
        glyph('edit'),
        el('span', { class: 'morning-row-name', id: 'morning-row-name' }, t.row),
        el('span', { class: 'morning-row-state muted' }, t.rowState[review.status]),
        el('span', { class: 'row-chevron', 'aria-hidden': 'true' })
      ),
      body
    )
  );
  return card;
}
