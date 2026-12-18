// Pieces shared by the views that show hour chapters or body-system cards: Svět (src/ui/body.js) and
// Pokrok > Tělo (src/ui/body-systems.js). The disclaimer is a component so that no view can show such content
// without it (safety invariant of build 28, MRD 12.35): `#hours-card` or `.body-system` implies `#body-disclaimer`.

import { msg } from '../i18n/index.js';
import { REFERENCES } from '../domain/body.js';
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

/** One body system at its stage: the qualitative text, the level of evidence and the sources. */
export function systemCard({ id, stage }) {
  const system = t.systems[id];
  const text = system.stages[stage.id];
  const headingId = `body-${id}-h`;
  const card = el(
    'section',
    { class: 'card body-system', id: `body-${id}`, 'data-stage': stage.id, 'data-evidence': stage.evidence, 'aria-labelledby': headingId },
    el('h3', { id: headingId }, system.name),
    el('p', { class: 'muted' }, `${t.stageLabel}: ${text.label}`),
    el('p', { class: 'body-text' }, text.text)
  );
  if (text.caveat) card.append(el('p', { class: 'muted body-caveat' }, text.caveat));
  card.append(el('p', { class: 'muted' }, el('span', { class: 'evidence' }, `${t.evidenceLabel}: ${t.evidence[stage.evidence]}`)));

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
  card.append(sources);
  return card;
}
