// Záznamy > Pocity (build 31, MRD 12.38): "Jak ti právě je?" and the hourly history. Before build 31 the history sat under
// Historie and the form on Svět only; both now live here (the form stays on Svět too, one shared module). A feeling is
// optional and stored in body_moments; it works without an anchor, in which case the entries are listed as "mimo běh".

import { msg } from '../i18n/index.js';
import { STORE, deleteById, getAll, getProfile, putRecord } from '../data/db.js';
import { hourHistory } from '../domain/hour-history.js';
import { hoursSection } from './history-hours.js';
import { momentForm } from './moment-form.js';
import { el } from './dom.js';

const t = msg.history.hours;

export function renderFeelings(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.feelings.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const status = el('p', { id: 'feelings-message', role: 'status' });
  const hoursHost = el('div', { id: 'feelings-history' });
  const body = el('div', { id: 'feelings-body' });
  container.append(status, body);

  // The form is built once and stays in place; only the history below it is rendered again after a save or a delete.
  async function refresh(message = '') {
    const [relapses, profile, moments] = await Promise.all([getAll(db, STORE.RELAPSE_EVENTS), getProfile(db), getAll(db, STORE.BODY_MOMENTS)]);
    if (!body.isConnected) return;
    status.textContent = message;
    hoursHost.replaceChildren(
      hoursSection(hourHistory({ profile, relapses, moments, nowMs: Date.now() }), {
        onRemove: async (id) => {
          try {
            await deleteById(db, STORE.BODY_MOMENTS, id);
            await refresh(t.removed);
          } catch {
            if (body.isConnected) status.textContent = t.removeFailed;
          }
        },
      })
    );
  }

  body.append(
    el('p', { class: 'muted' }, msg.feelings.intro),
    momentForm({
      nowMs: Date.now(),
      open: true,
      onSave: async (record) => {
        await putRecord(db, STORE.BODY_MOMENTS, record);
        await refresh();
      },
    }),
    hoursHost
  );
  refresh().catch(() => {
    if (body.isConnected) status.textContent = msg.today.loadFailed;
  });
}
