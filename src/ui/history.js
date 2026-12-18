// "Historie" view: month list with filter, edit and back-fill of past days (MRD FR-17, 4.2).
// Back-filling never assumes an answer: the form starts empty for an unrecorded day.

import { msg, formatDate, intlDateTime, MONTH_NAMES } from '../i18n/index.js';
import { STORE, deleteById, getAll, getProfile, saveCheckin } from '../data/db.js';
import { hourHistory } from '../domain/hour-history.js';
import { buildCheckin } from '../domain/today.js';
import { FILTERS, buildRows, countByStatus, filterRows, monthOf, shiftMonth } from '../domain/history.js';
import { localDate } from '../domain/streak.js';
import { checkinForm } from './checkin-form.js';
import { syncQuietly } from './achievements-sync.js';
import { hoursSection } from './history-hours.js';
import { el } from './dom.js';

const t = msg.history;

function newId() {
  return globalThis.crypto.randomUUID();
}

function monthLabel(month) {
  const [year, number] = month.split('-').map(Number);
  return `${MONTH_NAMES[number - 1]} ${year}`;
}

function weekday(date) {
  const [year, month, day] = date.split('-').map(Number);
  return intlDateTime({ weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
}

function excerpt(text, length = 80) {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > length ? `${flat.slice(0, length)}…` : flat;
}

function rowItem(row, onOpen) {
  const details = [t.status[row.status]];
  if (row.checkin?.mood != null) details.push(t.mood(row.checkin.mood));
  if (row.checkin?.symptoms.length) details.push(t.symptoms(row.checkin.symptoms.length));

  // Today is open until midnight: it is confirmed tomorrow morning (Dnes), so there is
  // nothing to fill in here; a lapse of today can still be edited.
  let button = null;
  if (row.status !== 'open') {
    button = el('button', { type: 'button', class: 'secondary', 'data-date': row.date }, row.checkin ? t.edit : t.add);
    button.addEventListener('click', () => onOpen(row.date));
  }

  const item = el(
    'li',
    { class: 'day-row', 'data-status': row.status },
    el('span', { class: 'day-date' }, `${weekday(row.date)} ${formatDate(row.date)}`),
    el('span', { class: 'day-info' }, details.join(' · ')),
    ...(button ? [button] : [])
  );
  if (row.checkin?.notes) item.append(el('span', { class: 'day-note' }, excerpt(row.checkin.notes)));
  return item;
}

export function renderHistory(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.history.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const status = el('p', { id: 'history-message', role: 'status' });
  const body = el('div', { id: 'history-body' });
  container.append(status, body);

  const state = { month: monthOf(localDate(new Date())), filter: 'all', open: null };

  async function refresh(message = '') {
    const today = localDate(new Date());
    const [checkins, relapses, profile, moments] = await Promise.all([
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getProfile(db),
      getAll(db, STORE.BODY_MOMENTS),
    ]);
    if (!body.isConnected) return;

    status.textContent = message;
    const rows = buildRows({ month: state.month, today, checkins, relapses });
    const counts = countByStatus(rows);
    const visible = filterRows(rows, state.filter);

    // navigation
    const prev = el('button', { type: 'button', class: 'secondary' }, `← ${t.prevMonth}`);
    const next = el(
      'button',
      { type: 'button', class: 'secondary', disabled: state.month >= monthOf(today) },
      `${t.nextMonth} →`
    );
    prev.addEventListener('click', () => go(shiftMonth(state.month, -1)));
    next.addEventListener('click', () => go(shiftMonth(state.month, 1)));

    const select = el('select', { id: 'history-filter' });
    for (const value of FILTERS) {
      select.append(el('option', { value, selected: value === state.filter }, t.filters[value]));
    }
    select.addEventListener('change', () => {
      state.filter = select.value;
      refresh().catch(fail);
    });

    const list = el('ul', { class: 'day-list' });
    for (const row of visible) list.append(rowItem(row, open));

    body.replaceChildren(
      el(
        'div',
        { class: 'month-nav' },
        prev,
        el('h3', { id: 'history-month', 'aria-live': 'polite' }, monthLabel(state.month)),
        next
      ),
      el('p', { class: 'muted', id: 'history-counts' }, t.counts(counts.confirmed, counts.lapse, counts.unrecorded)),
      el('p', {}, el('label', { for: 'history-filter' }, `${t.filterLabel}: `), select),
      visible.length > 0 ? list : el('p', { id: 'history-empty' }, t.empty),
      hoursSection(hourHistory({ profile, relapses, moments, nowMs: Date.now() }), {
        onRemove: async (id) => {
          try {
            await deleteById(db, STORE.BODY_MOMENTS, id);
            await refresh(t.hours.removed);
          } catch {
            if (body.isConnected) status.textContent = t.hours.removeFailed;
          }
        },
      })
    );

    const row = rows.find((candidate) => candidate.date === state.open);
    if (row) {
      const existing = row.checkin;
      const note = [row.hasRelapse && row.status === 'lapse' ? t.relapseNote : '', existing ? '' : t.backfillNote]
        .filter(Boolean)
        .join(' ');
      body.append(
        checkinForm({
          existing,
          date: row.date,
          heading: t.editHeading(formatDate(row.date)),
          note: row.date === today ? `${t.notClosed} ${note}`.trim() : note,
          onCancel: () => {
            state.open = null;
            refresh().catch(fail);
          },
          onSubmit: async (values) => {
            try {
              await saveCheckin(db, buildCheckin(values, { existing, newId, today }));
              state.open = null;
              const fresh = await syncQuietly(db);
              const note = fresh.length > 0 ? ` ${msg.achievements.newlyUnlocked(fresh.map(msg.achievements.name))}` : '';
              await refresh(msg.today.saved + note);
            } catch (error) {
              if (body.isConnected) status.textContent = error?.code === 'not_closed' ? t.notClosed : msg.today.saveFailed;
            }
          },
        })
      );
    }
  }

  function go(month) {
    state.month = month;
    state.open = null;
    refresh().catch(fail);
  }

  function open(date) {
    state.open = date;
    refresh()
      .then(() => body.querySelector('form')?.scrollIntoView?.({ block: 'nearest' }))
      .catch(fail);
  }

  function fail() {
    if (body.isConnected) status.textContent = msg.today.loadFailed;
  }

  refresh().catch(fail);
}
