// Pieces shared by the views that show hour chapters or body-system cards: Svět (src/ui/body.js) and
// Pokrok > Tělo (src/ui/body-systems.js). The disclaimer is a component so that no view can show such content
// without it (safety invariant of build 28, MRD 12.35): `#hours-card` or `.body-system` implies `#body-disclaimer`.

import { msg } from '../i18n/index.js';
import { EVIDENCE_LEVELS, REFERENCES } from '../domain/body.js';
import { el } from './dom.js';

const t = msg.body;
const h = msg.body.hours;

/** How often a body view looks whether a chapter, a mode or a day has changed (a cheap check, not a redraw). */
export const VIEW_TICK_MS = 30_000;

/** The permanent, non-dismissable and never collapsed notice about the unverified, qualitative content. */
export function bodyDisclaimer() {
  const disclaimer = el('section', { class: 'card notice', id: 'body-disclaimer', 'aria-labelledby': 'body-disclaimer-h' }, el('h3', { id: 'body-disclaimer-h' }, t.disclaimerHeading));
  for (const paragraph of t.disclaimer) disclaimer.append(el('p', {}, paragraph));
  return disclaimer;
}

/** "Varovné příznaky": 155 / 112, shown until 72 h after the last drink, in every view that shows the hours or the systems. */
export function safetyStrip() {
  return el(
    'section',
    { class: 'card notice', id: 'hours-safety', 'aria-labelledby': 'hours-safety-h' },
    el('h3', { id: 'hours-safety-h' }, h.safety.heading),
    el('p', {}, h.safety.text),
    el('p', {}, el('a', { href: '#/dotaznik', id: 'hours-risk-link' }, h.safety.questionnaire))
  );
}

export function doiLink(ref) {
  return el('a', { href: `https://doi.org/${ref.doi}`, rel: 'noopener noreferrer', target: '_blank' }, ref.citation);
}

/** The list of sources of a stage (or "no source"): a nested disclosure inside the row. */
function stageSources(stage) {
  const sources = el('details', {}, el('summary', {}, t.sourcesSummary));
  if (stage.refs.length === 0) {
    sources.append(el('p', { class: 'muted' }, t.noSources));
  } else {
    const list = el('ul', { class: 'plain-list' });
    for (const key of stage.refs) {
      const ref = REFERENCES[key];
      list.append(el('li', {}, doiLink(ref), ref.fullText ? '' : ` ${t.abstractOnly}`));
    }
    sources.append(list);
  }
  return sources;
}

/**
 * One body system at its stage as a row that opens in place (build 32): the name and the stage in the closed row;
 * the qualitative text, the caveat, the level of evidence and the sources when it is open. The texts are the ones the
 * card showed before; only the way they are laid out changed. The disclaimer stays outside the rows, always visible.
 */
export function systemRow({ id, stage }) {
  const system = t.systems[id];
  const text = system.stages[stage.id];
  const headingId = `body-${id}-h`;
  const row = el(
    'details',
    { class: 'card body-system body-row', id: `body-${id}`, 'data-stage': stage.id, 'data-evidence': stage.evidence },
    el(
      'summary',
      {},
      el('h3', { id: headingId, class: 'body-row-name' }, system.name),
      el('span', { class: 'body-row-stage muted' }, text.label),
      el('span', { class: 'row-chevron', 'aria-hidden': 'true' })
    ),
    el('p', { class: 'muted' }, `${t.stageLabel}: ${text.label}`),
    el('p', { class: 'body-text' }, text.text)
  );
  if (text.caveat) row.append(el('p', { class: 'muted body-caveat' }, text.caveat));
  row.append(el('p', { class: 'muted' }, el('span', { class: 'evidence' }, `${t.evidenceLabel}: ${t.evidence[stage.evidence]}`)), stageSources(stage));
  return row;
}

/**
 * "Zdroje a metodika": what the levels of evidence mean, every source the stages lean on, and how the stage is chosen.
 * The method note is working wording (MRD 12.3: no medical review yet).
 */
export function sourcesRow() {
  const legend = el('ul', { class: 'plain-list', id: 'body-evidence-legend' });
  for (const level of EVIDENCE_LEVELS) legend.append(el('li', { 'data-level': level }, t.evidence[level]));
  const list = el('ul', { class: 'plain-list', id: 'body-reference-list' });
  for (const ref of Object.values(REFERENCES)) list.append(el('li', {}, doiLink(ref), ref.fullText ? '' : ` ${t.abstractOnly}`));
  return el(
    'details',
    { class: 'card body-row', id: 'body-sources' },
    el('summary', {}, el('h3', { id: 'body-sources-h', class: 'body-row-name' }, t.sourcesRow.title), el('span', { class: 'row-chevron', 'aria-hidden': 'true' })),
    el('h4', {}, t.sourcesRow.legendHeading),
    legend,
    el('h4', {}, t.sourcesRow.referencesHeading),
    list,
    el('h4', {}, t.sourcesRow.methodHeading),
    el('p', { id: 'body-method' }, t.sourcesRow.method),
    el('p', { class: 'muted' }, t.sourcesRow.methodNote)
  );
}
