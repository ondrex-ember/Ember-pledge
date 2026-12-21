// "O aplikaci" view: current version and build, and the version history (src/changelog.js).
// Reached from the version link in the header and from Profil a nastavení; not a tab.

import { CHANGELOG } from '../changelog.js';
import { describeEntry, isIsoDate, sortedEntries } from '../domain/changelog.js';
import { formatDate, localized, msg } from '../i18n/index.js';
import { APP_VERSION, BUILD, BUILD_DATE, RELEASED } from '../version.js';
import { el } from './dom.js';

const t = msg.about;

function buildText({ first, last, isRange }) {
  return isRange ? t.buildRange(first, last) : t.build(first);
}

function entryMeta(entry) {
  const info = describeEntry(entry, formatDate);
  const state = info.released ? t.releasedOn(info.dateText ?? t.dateUnknown) : t.working;
  return `${state} · ${buildText(info)}`;
}

export function renderAbout(container) {
  container.append(
    el('h2', {}, msg.views.about.title),
    el(
      'section',
      { class: 'card', 'aria-labelledby': 'about-current-h' },
      el('h3', { id: 'about-current-h' }, t.currentHeading),
      el(
        'dl',
        { class: 'about-facts' },
        el('dt', {}, t.versionLabel), el('dd', { id: 'about-version' }, APP_VERSION),
        el('dt', {}, t.buildLabel), el('dd', { id: 'about-build' }, String(BUILD)),
        el('dt', {}, t.buildDateLabel), el('dd', {}, isIsoDate(BUILD_DATE) ? formatDate(BUILD_DATE) : BUILD_DATE),
        el('dt', {}, t.stateLabel), el('dd', {}, RELEASED ? t.stateReleased : t.stateWorking)
      ),
      el('p', { class: 'muted' }, t.testNote)
    ),
    el('h3', { id: 'about-history-h' }, t.historyHeading)
  );

  const list = el('ol', { class: 'about-history', 'aria-labelledby': 'about-history-h' });
  for (const entry of sortedEntries(CHANGELOG)) {
    const item = el(
      'li',
      { class: 'card about-entry', 'data-version': entry.version },
      el('h4', {}, t.entryTitle(entry.version, localized(entry.title))),
      el('p', { class: 'muted' }, entryMeta(entry)),
      el('ul', {}, ...localized(entry.features).map((feature) => el('li', {}, feature)))
    );
    if (entry.buildNote) item.append(el('p', { class: 'muted' }, localized(entry.buildNote)));
    if (entry.mrd?.length) item.append(el('p', { class: 'muted' }, t.mrdRefs(entry.mrd.map((ref) => (ref === 'appendix-a' ? t.mrdAppendix : ref)).join(', '))));
    list.append(item);
  }
  container.append(list);
}
