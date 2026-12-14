// "Uklouzl/a jsem": records a relapse event at the time it really happened, also hours
// back (a slip at night reported in the morning). Pure DOM; saving is done by the caller.

import { cs } from '../i18n/cs.js';
import { hoursAgo, lastClockTime } from '../domain/anchor.js';
import { buildRelapseEvent } from '../domain/today.js';
import { el } from './dom.js';

const t = cs.today.slip;
const CHOICES = ['h1', 'h3', 'h6', 'night', 'exact'];
const NIGHT_HOUR = 2;

function newId() {
  return globalThis.crypto.randomUUID();
}

/** `YYYY-MM-DDTHH:MM` in local time, the value format of <input type="datetime-local">. */
function localInputValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * @param {{anchorMs:number|null, now?:()=>number, onSave:(event:object)=>Promise<void>}} options
 */
export function slipSection({ anchorMs, now = () => Date.now(), onSave }) {
  const details = el('details', { class: 'card', id: 'slip-card' }, el('summary', {}, t.summary), el('p', {}, t.intro));
  const form = el('form', { id: 'slip-form', 'aria-labelledby': 'slip-legend' });

  const exact = el('input', { id: 'slip-exact', type: 'datetime-local', name: 'exact', max: localInputValue(now()) });
  const exactRow = el('p', { id: 'slip-exact-row', hidden: true }, el('label', { for: 'slip-exact' }, `${t.exactLabel} `), exact);
  const fieldset = el('fieldset', {}, el('legend', { id: 'slip-legend' }, t.whenLegend));
  for (const value of CHOICES) {
    const input = el('input', { type: 'radio', name: 'when', value });
    input.addEventListener('change', () => {
      exactRow.hidden = value !== 'exact';
      resetWarning();
    });
    fieldset.append(el('label', { class: 'choice' }, input, ` ${t.choices[value]}`));
  }
  const note = el('textarea', { id: 'slip-note', name: 'note', rows: '2', maxlength: '500' });
  const message = el('p', { id: 'slip-error', role: 'alert' });
  const warning = el('p', { id: 'slip-warning', class: 'notice-soft', hidden: true }, t.beforeAnchor);
  const submit = el('button', { type: 'submit', id: 'slip-save' }, t.save);
  let confirmed = false;

  function resetWarning() {
    confirmed = false;
    warning.hidden = true;
    submit.textContent = t.save;
    message.textContent = '';
  }

  form.append(
    fieldset,
    exactRow,
    el('p', {}, el('label', { for: 'slip-note' }, t.noteLabel), el('br'), note),
    message,
    warning,
    el('p', { class: 'actions' }, submit)
  );

  function atMsOf(nowMs) {
    switch (form.elements.when.value) {
      case 'h1': return hoursAgo(nowMs, 1);
      case 'h3': return hoursAgo(nowMs, 3);
      case 'h6': return hoursAgo(nowMs, 6);
      case 'night': return lastClockTime(nowMs, NIGHT_HOUR);
      case 'exact': return exact.value === '' ? Number.NaN : new Date(exact.value).getTime();
      default: return null;
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const nowMs = now();
    const atMs = atMsOf(nowMs);
    if (atMs === null) {
      message.textContent = t.errors.needChoice;
      return;
    }
    let built;
    try {
      built = buildRelapseEvent({ atMs, nowMs, anchorMs, note: note.value, confirmedBeforeAnchor: confirmed }, { newId });
    } catch (error) {
      message.textContent = t.errors[error.code] ?? t.errors.invalid;
      return;
    }
    if (built.warning) {
      confirmed = true;
      warning.hidden = false;
      submit.textContent = t.saveAnyway;
      return;
    }
    submit.disabled = true;
    try {
      await onSave(built.event);
    } finally {
      submit.disabled = false;
    }
  });
  exact.addEventListener('input', resetWarning);

  details.append(form);
  return details;
}
