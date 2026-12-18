// "Úspěchy" view: unlocked milestones, the next ones and the visible rules (MRD FR-12, FR-13).

import { msg, formatDate } from '../i18n/index.js';
import { STORE, getAll } from '../data/db.js';
import { evaluate } from '../domain/achievements.js';
import { localDate, localDateFromTimestamp } from '../domain/streak.js';
import { syncQuietly } from './achievements-sync.js';
import { el } from './dom.js';

const t = msg.achievements;

export function renderAchievements(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.achievements.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }
  const body = el('div', { id: 'achievements-body' });
  container.append(body);

  async function load() {
    await syncQuietly(db);
    const [checkins, relapses, unlocked] = await Promise.all([
      getAll(db, STORE.DAILY_CHECKINS),
      getAll(db, STORE.RELAPSE_EVENTS),
      getAll(db, STORE.ACHIEVEMENTS_UNLOCKED),
    ]);
    if (!body.isConnected) return;

    const { next, missed } = evaluate({
      checkins,
      relapses,
      unlockedIds: unlocked.map((item) => item.id),
      today: localDate(new Date()),
    });

    // Newest first; the stored record is the source of truth, not today's rules.
    const sorted = [...unlocked].sort((a, b) => b.unlocked_at.localeCompare(a.unlocked_at) || b.id.localeCompare(a.id));
    const list = el('ul', { class: 'plain-list', id: 'unlocked-list' });
    for (const item of sorted) {
      list.append(
        el(
          'li',
          { 'data-id': item.id },
          el('strong', {}, t.name(item.id)),
          ' — ',
          t.description(item.id),
          ' ',
          el('span', { class: 'muted' }, t.unlockedAt(formatDate(localDateFromTimestamp(item.unlocked_at))))
        )
      );
    }

    const upcoming = el('ul', { class: 'plain-list', id: 'next-list' });
    if (next.days) upcoming.append(el('li', {}, t.nextDays(next.days.n, next.days.remaining)));
    if (next.months) {
      const name = t.name(next.months.id);
      upcoming.append(
        el(
          'li',
          {},
          next.months.date
            ? t.nextMonthsDated(name, formatDate(next.months.date), next.months.progress.confirmed, next.months.progress.needed)
            : t.nextMonthsUndated(name)
        )
      );
    }
    // Only the latest missed one is worth saying; it stays neutral and never blames.
    const lastMissed = missed.at(-1);
    if (lastMissed) {
      upcoming.append(
        el('li', { class: 'muted' }, t.missed(t.name(lastMissed.id), lastMissed.progress.confirmed, lastMissed.progress.needed))
      );
    }

    const rules = el('details', { class: 'card' }, el('summary', {}, t.rulesSummary));
    const rulesList = el('ul', {});
    for (const rule of t.rules) rulesList.append(el('li', {}, rule));
    rules.append(rulesList);

    body.replaceChildren(
      el(
        'section',
        { class: 'card', 'aria-labelledby': 'unlocked-h' },
        el('h3', { id: 'unlocked-h' }, t.unlockedHeading),
        sorted.length > 0 ? list : el('p', { id: 'unlocked-none' }, t.none)
      ),
      el('section', { class: 'card', 'aria-labelledby': 'next-h' }, el('h3', { id: 'next-h' }, t.nextHeading), upcoming),
      rules
    );
  }

  load().catch(() => {
    if (body.isConnected) body.textContent = msg.today.loadFailed;
  });
}
