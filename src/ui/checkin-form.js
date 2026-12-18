// Shared check-in form (Dnes and Historie). Pure DOM: it only reads and writes form fields;
// saving is done by the caller through src/data/db.js.

import { msg } from '../i18n/index.js';
import { el } from './dom.js';

const t = msg.today;

function newId() {
  return globalThis.crypto.randomUUID();
}

function symptomRow(symptom = { name: '', severity: 1 }) {
  const nameId = `s-name-${newId()}`;
  const severityId = `s-sev-${newId()}`;
  const severity = el('select', { id: severityId, name: 'severity' });
  for (let n = 1; n <= 5; n += 1) {
    severity.append(el('option', { value: String(n), selected: n === symptom.severity }, String(n)));
  }
  const remove = el('button', { type: 'button', class: 'secondary' }, t.symptomRemove);
  const row = el(
    'div',
    { class: 'symptom-row' },
    el('label', { for: nameId }, t.symptomName),
    el('input', { id: nameId, name: 'name', type: 'text', maxlength: '80', value: symptom.name }),
    el('label', { for: severityId }, t.symptomSeverity),
    severity,
    remove
  );
  remove.addEventListener('click', () => row.remove());
  return row;
}

function readForm(form, date) {
  const answer = form.elements.abstinent.value;
  const mood = form.elements.mood.value;
  return {
    date,
    abstinent: answer === '' ? undefined : answer === 'yes',
    mood: mood === '' ? null : Number(mood),
    symptoms: [...form.querySelectorAll('.symptom-row')].map((row) => ({
      name: row.querySelector('[name="name"]').value,
      severity: Number(row.querySelector('[name="severity"]').value),
    })),
    notes: form.elements.notes.value,
  };
}

export function checkinForm({ existing, date, heading, onSubmit, onCancel = null, note = '', legend = t.abstinentLegend }) {
  const form = el('form', { class: 'card', 'aria-labelledby': 'checkin-heading' });
  form.append(el('h3', { id: 'checkin-heading' }, heading));
  if (note) form.append(el('p', { class: 'muted' }, note));

  const choice = existing ? (existing.abstinent ? 'yes' : 'no') : '';
  form.append(
    el(
      'fieldset',
      {},
      el('legend', {}, legend),
      el(
        'label',
        { class: 'choice' },
        el('input', { type: 'radio', name: 'abstinent', value: 'yes', required: true, checked: choice === 'yes' }),
        ` ${t.abstinentYes}`
      ),
      el(
        'label',
        { class: 'choice' },
        el('input', { type: 'radio', name: 'abstinent', value: 'no', required: true, checked: choice === 'no' }),
        ` ${t.abstinentNo}`
      )
    )
  );

  const mood = el('select', { id: 'mood', name: 'mood' }, el('option', { value: '' }, t.moodNone));
  for (let n = 1; n <= 5; n += 1) {
    mood.append(el('option', { value: String(n), selected: existing?.mood === n }, t.moodOption(n)));
  }
  form.append(el('p', {}, el('label', { for: 'mood' }, t.mood), el('br'), mood));

  const rows = el('div', { id: 'symptom-rows' });
  for (const symptom of existing?.symptoms ?? []) rows.append(symptomRow(symptom));
  const add = el('button', { type: 'button', class: 'secondary' }, t.symptomAdd);
  add.addEventListener('click', () => rows.append(symptomRow()));
  form.append(el('fieldset', {}, el('legend', {}, t.symptomsLegend), rows, add));

  form.append(
    el(
      'p',
      {},
      el('label', { for: 'notes' }, t.notes),
      el('br'),
      el('textarea', { id: 'notes', name: 'notes', rows: '3', maxlength: '2000' }, existing?.notes ?? '')
    )
  );
  const actions = el('p', { class: 'actions' }, el('button', { type: 'submit' }, existing ? t.saveEdit : t.save));
  if (onCancel) {
    const cancel = el('button', { type: 'button', class: 'secondary' }, t.cancel);
    cancel.addEventListener('click', onCancel);
    actions.append(cancel);
  }
  form.append(actions);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onSubmit(readForm(form, date));
  });
  return form;
}
