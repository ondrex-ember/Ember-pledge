// A row that opens in place (build 33): `<details class="card fold-row">` with the name, an optional short current value and
// a chevron in the summary. Used by the sections of the profile form and the settings rows of Profil. No sub-pages: the
// route table has at most two segments, and a row keeps the user on the same page.

import { el } from './dom.js';

/**
 * @param {{ id: string, title: string, titleId?: string, value?: string, open?: boolean, onToggle?: (open: boolean) => void }} options
 * @returns {{ node: HTMLDetailsElement, summary: HTMLElement, body: HTMLElement, setValue: (text: string) => void, open: () => void }}
 */
export function foldRow({ id, title, titleId, value = '', open = false, onToggle }) {
  const valueNode = el('span', { class: 'fold-row-value muted' }, value);
  const summary = el(
    'summary', {},
    el('h3', { class: 'fold-row-name', ...(titleId ? { id: titleId } : {}) }, title),
    valueNode,
    el('span', { class: 'row-chevron', 'aria-hidden': 'true' })
  );
  const body = el('div', { class: 'fold-row-body' });
  const node = el('details', { class: 'card fold-row', id, open }, summary, body);
  node.addEventListener('toggle', () => onToggle?.(node.open));
  return {
    node,
    summary,
    body,
    setValue(text) {
      valueNode.textContent = text;
    },
    open() {
      node.open = true;
    },
  };
}
