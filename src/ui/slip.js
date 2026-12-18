// "Dal/a jsem si": records a relapse event at the time it really happened, also hours back
// (a drink at night reported in the morning), optionally with the drinks (MRD 4.2a, 4.4b).
// Two modes of the same form:
//   now  – the card on Dnes: choices like "před hodinou", "v noci", or an exact date and time;
//   day  – "Pil/a jsem" in the morning card for yesterday: a time on that day.
// Pure DOM; saving is done by the caller.

import { msg } from '../i18n/index.js';
import { hoursAgo, lastClockTime } from '../domain/anchor.js';
import { buildDrinks } from '../domain/drinks.js';
import { buildDayRelapseEvent, buildRelapseEvent } from '../domain/today.js';
import { drinkRows } from './drink-rows.js';
import { el } from './dom.js';

const t = msg.today.slip;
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
 * The form alone (no card around it).
 * @param {{day?: string|null, anchorMs: number|null, catalog?: object[], system?: string,
 *          now?: () => number, onSave: (event: object) => Promise<void>}} options
 *   `day`: 'YYYY-MM-DD' of the closed day the drink belongs to (day mode), else now mode.
 */
export function slipForm({ day = null, anchorMs, catalog = [], system = 'metric', now = () => Date.now(), onSave }) {
  const prefix = day ? 'day-slip' : 'slip';
  const form = el('form', { id: `${prefix}-form`, 'aria-labelledby': `${prefix}-legend` });
  const message = el('p', { id: `${prefix}-error`, role: 'alert' });
  const warning = el('p', { id: `${prefix}-warning`, class: 'notice-soft', hidden: true }, t.beforeAnchor);
  const submit = el('button', { type: 'submit', id: `${prefix}-save` }, day ? t.saveDay : t.save);
  let confirmed = false;

  function resetWarning() {
    confirmed = false;
    warning.hidden = true;
    submit.textContent = day ? t.saveDay : t.save;
    message.textContent = '';
  }

  // when: choices or an exact moment (now mode), a time of day (day mode)
  let whenFields;
  let atMsOf;
  if (day) {
    const time = el('input', { id: 'day-slip-time', type: 'time', name: 'time', required: true });
    time.addEventListener('input', resetWarning);
    whenFields = el('p', {}, el('label', { for: 'day-slip-time' }, `${msg.today.morning.timeLabel} `), time);
    atMsOf = () => time.value;
  } else {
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
    exact.addEventListener('input', resetWarning);
    whenFields = [fieldset, exactRow];
    atMsOf = (nowMs) => {
      switch (form.elements.when.value) {
        case 'h1': return hoursAgo(nowMs, 1);
        case 'h3': return hoursAgo(nowMs, 3);
        case 'h6': return hoursAgo(nowMs, 6);
        case 'night': return lastClockTime(nowMs, NIGHT_HOUR);
        case 'exact': return exact.value === '' ? Number.NaN : new Date(exact.value).getTime();
        default: return null;
      }
    };
  }

  const drinks = drinkRows({ catalog, system, id: `${prefix}-drinks` });
  const note = el('textarea', { id: `${prefix}-note`, name: 'note', rows: '2', maxlength: '500' });

  if (day) form.append(el('p', { id: 'day-slip-legend', class: 'muted' }, msg.today.morning.drinkHeading));
  form.append(
    ...[whenFields].flat(),
    drinks.element,
    el('p', {}, el('label', { for: `${prefix}-note` }, t.noteLabel), el('br'), note),
    message,
    warning,
    el('p', { class: 'actions' }, submit)
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const nowMs = now();
    const when = atMsOf(nowMs);
    if (when === null) {
      message.textContent = t.errors.needChoice;
      return;
    }
    if (day && when === '') {
      message.textContent = t.errors.needTime;
      return;
    }
    let built;
    try {
      const common = {
        nowMs,
        anchorMs,
        note: note.value,
        confirmedBeforeAnchor: confirmed,
        drinks: buildDrinks(drinks.read(), { catalog }),
      };
      built = day
        ? buildDayRelapseEvent({ date: day, time: when, ...common }, { newId })
        : buildRelapseEvent({ atMs: when, ...common }, { newId });
    } catch (error) {
      message.textContent = t.errors[error.code] ?? msg.today.drinks.errors[error.code] ?? t.errors.invalid;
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

  return form;
}

/**
 * The collapsed card on Dnes (now mode).
 * @param {{anchorMs:number|null, catalog?:object[], system?:string, now?:()=>number, onSave:(event:object)=>Promise<void>}} options
 */
export function slipSection(options) {
  return el(
    'details',
    { class: 'card', id: 'slip-card' },
    el('summary', {}, t.summary),
    el('p', {}, t.intro),
    slipForm(options)
  );
}
