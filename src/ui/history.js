// Záznamy > Kalendář (formerly "Historie"): the month as a grid with a mark under each day, the list of the days with a
// filter, edit and back-fill of past days (MRD FR-17, 4.2, 12.38). Back-filling never assumes an answer: the form starts
// empty for an unrecorded day. The hourly history and the feeling form moved to Záznamy > Pocity (src/ui/feelings.js).

import { msg, formatDate, intlDateTime, MONTH_NAMES } from '../i18n/index.js';
import { STORE, getAll, getProfile, saveCheckin } from '../data/db.js';
import { buildCheckin, morningReview } from '../domain/today.js';
import { FILTERS, buildRows, countByStatus, filterRows, monthGrid, monthOf, shiftMonth } from '../domain/history.js';
import { localDate } from '../domain/streak.js';
import { checkinForm } from './checkin-form.js';
import { syncQuietly } from './achievements-sync.js';
import { glyph } from './icons.js';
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

// Monday first in every language; the names come from Intl (2024-01-01 was a Monday).
function weekdayHeads() {
  const short = intlDateTime({ weekday: 'short', timeZone: 'UTC' });
  const long = intlDateTime({ weekday: 'long', timeZone: 'UTC' });
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(Date.UTC(2024, 0, 1 + index));
    return el('th', { scope: 'col', abbr: long.format(day), class: 'cal-head' }, short.format(day));
  });
}

/** One cell of the grid. A day that can be recorded is a button; today (still open) and the future are plain cells. */
function dayCell(cell, { selected, onOpen }) {
  const name = `${formatDate(cell.date)}${cell.isToday && cell.status !== 'open' ? ` (${t.today})` : ''}: ${t.status[cell.status]}`;
  const classes = ['cal-day', cell.isToday ? 'cal-today' : ''].filter(Boolean).join(' ');
  const inner = [el('span', { class: 'cal-num', 'aria-hidden': 'true' }, String(cell.day)), el('span', { class: 'cal-mark', 'data-status': cell.status, 'aria-hidden': 'true' }), el('span', { class: 'sr-only' }, name)];
  if (cell.status === 'future' || cell.status === 'open') {
    return el('td', { class: 'cal-cell' }, el('span', { class: classes, 'data-status': cell.status }, ...inner));
  }
  const button = el('button', { type: 'button', class: classes, 'data-day': cell.date, 'data-status': cell.status, 'aria-pressed': String(selected === cell.date) }, ...inner);
  button.addEventListener('click', () => onOpen(cell.date));
  return el('td', { class: 'cal-cell' }, button);
}

function calendarGrid({ month, weeks, selected, onOpen }) {
  const table = el('table', { class: 'cal', id: 'cal-grid' }, el('caption', { class: 'sr-only' }, monthLabel(month)), el('thead', {}, el('tr', {}, ...weekdayHeads())));
  const bodyRows = weeks.map((week) => el('tr', {}, ...week.map((cell) => (cell ? dayCell(cell, { selected, onOpen }) : el('td', { class: 'cal-cell cal-pad' })))));
  table.append(el('tbody', {}, ...bodyRows));
  return el('div', { class: 'cal-card' }, table);
}

function legend() {
  const items = ['confirmed', 'lapse', 'open', 'unrecorded'].map((status) =>
    el('li', {}, el('span', { class: 'cal-mark cal-legend-mark', 'data-status': status, 'aria-hidden': 'true' }), ' ', t.status[status])
  );
  return el('ul', { class: 'cal-legend plain-list', 'aria-label': t.legendLabel }, ...items);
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
    const [checkins, relapses, profile] = await Promise.all([
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getProfile(db),
    ]);
    if (!body.isConnected) return;

    status.textContent = message;
    const rows = buildRows({ month: state.month, today, checkins, relapses });
    const counts = countByStatus(rows);
    const visible = filterRows(rows, state.filter);
    const weeks = monthGrid({ month: state.month, today, rows });
    const review = morningReview({ checkins, relapses, profile, today });

    // navigation: chevron buttons around the month name (the words stay for screen readers)
    const prev = el('button', { type: 'button', class: 'secondary month-step', id: 'history-prev' }, glyph('chevronLeft'), el('span', { class: 'sr-only' }, t.prevMonth));
    const next = el(
      'button',
      { type: 'button', class: 'secondary month-step', id: 'history-next', disabled: state.month >= monthOf(today) },
      glyph('chevronRight'),
      el('span', { class: 'sr-only' }, t.nextMonth)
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

    // Yesterday waits for an answer on Dnes (one tap there); this is only a way to it.
    const yesterday =
      review?.status === 'unrecorded'
        ? el('p', {}, el('a', { class: 'button-link yesterday-cta', id: 'history-yesterday', href: '#/dnes' }, t.yesterday, glyph('chevronRight')))
        : null;

    let form = null;
    const row = rows.find((candidate) => candidate.date === state.open);
    if (row) {
      const existing = row.checkin;
      const note = [row.hasRelapse && row.status === 'lapse' ? t.relapseNote : '', existing ? '' : t.backfillNote]
        .filter(Boolean)
        .join(' ');
      form = checkinForm({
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
      });
    }

    body.replaceChildren(
      el(
        'div',
        { class: 'month-nav' },
        prev,
        el('h3', { id: 'history-month', 'aria-live': 'polite' }, monthLabel(state.month)),
        next
      ),
      calendarGrid({ month: state.month, weeks, selected: state.open, onOpen: open }),
      legend(),
      el('p', { class: 'muted' }, t.gridHint),
      ...(yesterday ? [yesterday] : []),
      ...(form ? [form] : []),
      el('p', { class: 'muted', id: 'history-counts' }, t.counts(counts.confirmed, counts.lapse, counts.unrecorded)),
      el('h3', { id: 'history-list-h' }, t.listHeading),
      el('p', {}, el('label', { for: 'history-filter' }, `${t.filterLabel}: `), select),
      visible.length > 0 ? list : el('p', { id: 'history-empty' }, t.empty)
    );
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
