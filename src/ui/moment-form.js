// The "Jak ti právě je?" form: one moment entry (mood, one symptom, note, time) saved into body_moments. Shared by Svět
// (collapsed, under the world card) and Záznamy > Pocity (open, build 31). The caller saves the record; this module owns
// the markup, the validation messages and the reset after a save. Rules live in src/domain/body-hours.js.

import { msg } from '../i18n/index.js';
import { buildMoment } from '../domain/body-hours.js';
import { el } from './dom.js';

const h = msg.body.hours;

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
 * @param {{nowMs:number, onSave:(record:object)=>Promise<void>, open?:boolean}} options
 *   `open` renders the card expanded (Pocity); Svět keeps it collapsed.
 */
export function momentForm({ nowMs, onSave, open = false }) {
  const mood = el('select', { id: 'moment-mood', name: 'mood' }, el('option', { value: '' }, h.moment.moodNone));
  for (let n = 1; n <= 5; n += 1) mood.append(el('option', { value: String(n) }, msg.today.moodOption(n)));
  const severity = el('select', { id: 'moment-severity', name: 'severity' });
  for (let n = 1; n <= 5; n += 1) severity.append(el('option', { value: String(n) }, String(n)));
  const at = el('input', { id: 'moment-at', name: 'at', type: 'datetime-local', max: localInputValue(nowMs) });
  const message = el('p', { id: 'moment-message', role: 'status' });
  const form = el(
    'form',
    { id: 'moment-form' },
    el('p', {}, h.moment.intro),
    el('p', {}, el('label', { for: 'moment-mood' }, `${h.moment.mood} `), mood),
    el('p', {}, el('label', { for: 'moment-symptom' }, `${h.moment.symptom} `), el('input', { id: 'moment-symptom', name: 'symptom', type: 'text', maxlength: '80' })),
    el('p', {}, el('label', { for: 'moment-severity' }, `${h.moment.severity} `), severity),
    el('p', {}, el('label', { for: 'moment-notes' }, h.moment.notes), el('br'), el('textarea', { id: 'moment-notes', name: 'notes', rows: '2', maxlength: '2000' })),
    el('p', {}, el('label', { for: 'moment-at' }, `${h.moment.when} `), at),
    message,
    el('p', { class: 'actions' }, el('button', { type: 'submit', id: 'moment-save' }, h.moment.save))
  );
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const moodValue = form.elements.mood.value;
    try {
      const nowAtSubmit = Date.now();
      const record = buildMoment(
        {
          atMs: at.value === '' ? nowAtSubmit : new Date(at.value).getTime(),
          nowMs: nowAtSubmit,
          mood: moodValue === '' ? null : Number(moodValue),
          symptoms: [{ name: form.elements.symptom.value, severity: Number(severity.value) }],
          notes: form.elements.notes.value,
        },
        { newId }
      );
      await onSave(record);
      form.reset();
      message.textContent = h.moment.saved;
    } catch (error) {
      message.textContent = error?.code === 'empty' ? h.moment.empty : (h.moment.errors[error?.code] ?? h.moment.failed);
    }
  });
  return el('details', { class: 'card', id: 'moment-card', open }, el('summary', {}, h.moment.heading), form);
}
