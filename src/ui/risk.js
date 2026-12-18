// Risk-day questionnaire view (TEST WORDING, MRD 12.3). Every question needs an answer;
// "Nevím" is a valid answer and is never read as "no". The result is an orientation only.

import { intlDateTime, msg } from '../i18n/index.js';
import { STORE, deleteById, getAll, putRecord } from '../data/db.js';
import { ANSWERS, GROUPS, QUESTIONS, assess, buildRecord } from '../domain/risk.js';
import { el } from './dom.js';

const t = msg.risk;

function newId() {
  return globalThis.crypto.randomUUID();
}

function formatWhen(iso) {
  try {
    return intlDateTime({ dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function resultCard(record, level) {
  return el(
    'section',
    { class: `card result result-${level}`, id: 'risk-result', role: level === 'urgent' || level === 'contact' ? 'alert' : 'status', tabindex: '-1', 'aria-labelledby': 'risk-result-h' },
    el('h3', { id: 'risk-result-h' }, t.resultHeading),
    el('p', { id: 'risk-result-text' }, record.recommendation_text),
    el('p', { class: 'muted' }, record.disclaimer)
  );
}

export function renderRisk(container, ctx) {
  const { db } = ctx;
  container.append(
    el('h2', {}, msg.views.risk.title, ' ', el('span', { class: 'badge' }, t.badge)),
    el('p', { id: 'risk-emergency', class: 'notice-inline' }, t.emergency),
    el('p', {}, t.intro),
    el('p', { class: 'muted' }, t.testNote)
  );
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const message = el('p', { id: 'risk-message', role: 'status' });
  const resultSlot = el('div', { id: 'risk-result-slot' });
  const historySlot = el('div', { id: 'risk-history' });

  const form = el('form', { id: 'risk-form', novalidate: true });
  for (const group of GROUPS) {
    const fieldset = el('fieldset', { class: 'risk-group' }, el('legend', {}, t.groups[group]));
    for (const question of QUESTIONS.filter((q) => q.group === group)) {
      const row = el('div', { class: 'risk-question', role: 'radiogroup', 'aria-labelledby': `q-${question.id}` });
      row.append(el('p', { id: `q-${question.id}` }, t.questions[question.id]));
      const options = el('div', { class: 'risk-options' });
      for (const answer of ANSWERS) {
        options.append(
          el('label', { class: 'choice' }, el('input', { type: 'radio', name: question.id, value: answer }), ` ${t.answers[answer]}`)
        );
      }
      row.append(options);
      fieldset.append(row);
    }
    form.append(fieldset);
  }
  form.append(el('p', { class: 'actions' }, el('button', { type: 'submit', id: 'risk-submit' }, t.submit)));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const answers = {};
    for (const question of QUESTIONS) {
      const checked = form.querySelector(`input[name="${question.id}"]:checked`);
      if (checked) answers[question.id] = checked.value;
    }
    if (Object.keys(answers).length !== QUESTIONS.length) {
      message.textContent = t.missing;
      return;
    }
    try {
      const record = buildRecord(answers, { now: new Date(), newId });
      const level = assess(answers).level;
      await putRecord(db, STORE.RISK_DAY_QUESTIONNAIRES, record);
      if (!resultSlot.isConnected) return;
      message.textContent = t.saved;
      resultSlot.replaceChildren(resultCard(record, level));
      form.reset();
      resultSlot.firstChild.focus();
      await loadHistory();
    } catch {
      if (message.isConnected) message.textContent = t.failed; // never echo answers (MRD 6.2)
    }
  });

  function historyItem(record) {
    const item = el('li', { class: 'drink-row', 'data-id': record.id });
    const label = el('span', {}, t.historyRow(formatWhen(record.occurred_at), record.doctor_recommendation));
    const remove = el('button', { type: 'button', class: 'secondary', 'data-remove': record.id }, t.remove);
    remove.addEventListener('click', () => {
      const confirm = el('button', { type: 'button', 'data-confirm': record.id }, t.removeConfirm);
      const cancel = el('button', { type: 'button', class: 'secondary' }, t.removeCancel);
      cancel.addEventListener('click', () => item.replaceChildren(label, remove));
      confirm.addEventListener('click', async () => {
        confirm.disabled = true;
        try {
          await deleteById(db, STORE.RISK_DAY_QUESTIONNAIRES, record.id);
          if (message.isConnected) message.textContent = t.removed;
          await loadHistory();
        } catch {
          if (message.isConnected) message.textContent = t.failed;
        }
      });
      item.replaceChildren(label, el('span', { class: 'actions' }, confirm, cancel));
    });
    item.append(label, remove);
    return item;
  }

  async function loadHistory() {
    const records = (await getAll(db, STORE.RISK_DAY_QUESTIONNAIRES)).sort(
      (a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at)
    );
    if (!historySlot.isConnected) return;
    const list = records.length === 0
      ? el('p', { class: 'muted', id: 'risk-history-empty' }, t.historyEmpty)
      : el('ul', { class: 'plain-list', id: 'risk-history-list' },
          ...records.slice(0, 10).map(historyItem));
    historySlot.replaceChildren(el('h3', {}, t.historyHeading), list);
  }

  container.append(message, resultSlot, form, historySlot);
  loadHistory().catch(() => {});
}

