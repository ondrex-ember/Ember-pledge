// "Milníky" view (build 32): the number of confirmed days with the next milestone, a timeline of the unlocked ones (the latest
// five, the rest behind a toggle), links to the neighbouring Pokrok views and the visible rules (MRD FR-12, FR-13).
// Presentation only: which milestone exists and when it unlocks is decided in src/domain/achievements.js.

import { msg, formatDate } from '../i18n/index.js';
import { STORE, getAll } from '../data/db.js';
import { evaluate } from '../domain/achievements.js';
import { localDate, localDateFromTimestamp } from '../domain/streak.js';
import { syncQuietly } from './achievements-sync.js';
import { el } from './dom.js';
import { glyph } from './icons.js';

const t = msg.achievements;

/** How many of the unlocked milestones the timeline shows before "show all". */
export const TIMELINE_VISIBLE = 5;

/** Position of a milestone in the catalog for ordering: days as they are, calendar milestones after every day milestone. */
function rank(id) {
  const [kind, value] = id.split('-');
  return kind === 'days' ? Number(value) : 1000 + Number(value);
}

/** A row that links to a neighbouring view: the text and a chevron. */
function linkRow(href, text, id) {
  return el('a', { class: 'link-row', href, id }, el('span', { class: 'link-row-text' }, text), glyph('chevronRight'));
}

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

    const { confirmedDays, next, missed } = evaluate({
      checkins,
      relapses,
      unlockedIds: unlocked.map((item) => item.id),
      today: localDate(new Date()),
    });

    // Newest first; the stored record is the source of truth, not today's rules.
    // Milestones unlocked together (a first sync of many days) keep their natural order: day 10 after day 9, a month after the days.
    const sorted = [...unlocked].sort((a, b) => b.unlocked_at.localeCompare(a.unlocked_at) || rank(b.id) - rank(a.id) || b.id.localeCompare(a.id));
    const list = el('ol', { class: 'timeline', id: 'unlocked-list' });
    sorted.forEach((item, index) => {
      list.append(
        el(
          'li',
          { 'data-id': item.id, hidden: index >= TIMELINE_VISIBLE },
          el('span', { class: 'timeline-dot', 'aria-hidden': 'true' }, t.dotLabel(item.id)),
          el(
            'span',
            { class: 'timeline-text' },
            el('strong', {}, t.name(item.id)),
            el('span', { class: 'muted' }, t.unlockedAt(formatDate(localDateFromTimestamp(item.unlocked_at))))
          )
        )
      );
    });

    const timelineCard = el('section', { class: 'card', 'aria-labelledby': 'unlocked-h' }, el('h3', { id: 'unlocked-h' }, t.unlockedHeading));
    if (sorted.length === 0) {
      timelineCard.append(el('p', { id: 'unlocked-none' }, t.none));
    } else {
      timelineCard.append(list);
      if (sorted.length > TIMELINE_VISIBLE) {
        const toggle = el('button', { type: 'button', class: 'secondary', id: 'unlocked-toggle', 'aria-expanded': 'false', 'aria-controls': 'unlocked-list' }, t.showAll(sorted.length));
        toggle.addEventListener('click', () => {
          const expanded = toggle.getAttribute('aria-expanded') !== 'true';
          toggle.setAttribute('aria-expanded', String(expanded));
          toggle.textContent = expanded ? t.showLess : t.showAll(sorted.length);
          [...list.children].forEach((item, index) => {
            item.hidden = !expanded && index >= TIMELINE_VISIBLE;
          });
        });
        timelineCard.append(toggle);
      }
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

    const number = String(confirmedDays);
    const hero = el(
      'section',
      { class: 'card progress-hero', id: 'milestone-hero', 'aria-labelledby': 'next-h' },
      el(
        'div',
        { class: 'progress-hero-main' },
        el('span', { class: 'hero-number', id: 'milestone-confirmed-number', 'data-digits': String(number.length) }, number),
        el('span', { class: 'hero-label', id: 'milestone-confirmed-label' }, msg.today.confirmedLabel(confirmedDays))
      ),
      el('div', { class: 'progress-hero-next' }, el('h3', { id: 'next-h' }, t.nextHeading), upcoming)
    );

    const links = el(
      'nav',
      { class: 'link-rows', 'aria-label': t.linksLabel },
      linkRow('#/pokrok/telo', t.linkBody, 'milestone-link-body'),
      linkRow('#/pokrok/uspora', t.linkSavings, 'milestone-link-savings')
    );

    const rules = el('details', { class: 'card' }, el('summary', {}, t.rulesSummary));
    const rulesList = el('ul', {});
    for (const rule of t.rules) rulesList.append(el('li', {}, rule));
    rules.append(rulesList);

    body.replaceChildren(hero, timelineCard, links, rules);
  }

  load().catch(() => {
    if (body.isConnected) body.textContent = msg.today.loadFailed;
  });
}
