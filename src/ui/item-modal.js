// Detail of one object of Můj svět (MRD 4.6g, build 25): a modal dialog with the name, the place, the day it arrived,
// the picture (the large detail where the package ships one), a short description and, for the objects the home
// draws, what they do there. Shows what the domain says (world.js itemInfo) and the working texts of msg.js; stores
// and sends nothing. A locked object has no detail (itemInfo gives null), so nothing is shown or fetched early.
//
// The dialog is the native <dialog> opened with showModal(): the page behind it is inert, Esc and the close button
// close it, and a click on the backdrop closes it too. Focus goes back to the object that opened it (or to the same
// object in a redrawn card). The large detail loads only now: the small picture is shown at once and swapped for the
// detail when that has loaded, so an offline start or a failed fetch simply keeps the small one. No inline styles (CSP).

import { itemName, msg } from '../i18n/index.js';
import { itemInfo } from '../domain/world.js';
import { el } from './dom.js';

const t = msg.world;

let dialog = null;
let current = null; // { id, opener } while the dialog is open
let detailToken = 0; // a detail that arrives after the dialog was closed or reopened for another object is ignored

function ensureDialog() {
  if (dialog) return dialog;
  dialog = el('dialog', { id: 'item-modal', class: 'item-modal', 'aria-labelledby': 'item-modal-h' });
  // The box fills the dialog, so a click whose target is the dialog itself is a click on the backdrop.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    detailToken += 1;
    const { id, opener } = current ?? {};
    current = null;
    const target = opener?.isConnected ? opener : id ? document.querySelector(`#world-card li[data-item="${id}"] .world-open`) : null;
    target?.focus();
  });
  window.addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
  });
  document.body.append(dialog);
  return dialog;
}

/**
 * Opens the detail of the catalog object `id` at `days` of progress. `opener` is the element to give focus back to.
 * Returns false (and opens nothing) for an unknown or locked object.
 */
export function openItemModal(id, { days, opener = null }) {
  const info = itemInfo(id, { days });
  if (!info) return false;
  const { entry } = info;
  const dlg = ensureDialog();
  const description = t.descriptions[entry.id] ?? '';
  const effect = info.home ? msg.scene.items[info.home.id].effect : '';

  const picture = el('img', { id: 'item-modal-img', src: entry.sprite, width: entry.width, height: entry.height, alt: '', decoding: 'async' });
  const closeButton = el('button', { type: 'button', class: 'secondary item-modal-close', id: 'item-modal-close' }, t.modal.close);
  closeButton.addEventListener('click', () => dlg.close());

  const box = el(
    'div',
    { class: 'item-modal-box' },
    el('div', { class: 'item-modal-head' }, el('h2', { id: 'item-modal-h' }, itemName(entry)), closeButton),
    el('p', { class: 'muted', id: 'item-modal-place' }, t.modal.place(t.zones[info.zone], t.groups[info.group])),
    el('div', { class: 'item-picture' }, picture),
    el('p', { id: 'item-modal-day' }, t.modal.day(entry.day)),
    ...(description ? [el('p', { id: 'item-modal-text' }, description)] : []),
    ...(info.drawn ? [el('p', { id: 'item-modal-drawn' }, t.modal.inPicture)] : []),
    ...(effect ? [el('h3', {}, t.modal.doesHeading), el('p', { id: 'item-modal-does' }, `${effect}.`)] : []),
    el('p', { class: 'muted', id: 'item-modal-note' }, t.modal.workingNote)
  );
  dlg.replaceChildren(box);
  dlg.dataset.item = entry.id;
  current = { id: entry.id, opener };

  const token = (detailToken += 1);
  if (entry.detail) {
    const probe = new Image();
    probe.onload = () => {
      if (token !== detailToken || !dlg.open) return;
      picture.src = entry.detail;
      picture.width = probe.naturalWidth;
      picture.height = probe.naturalHeight;
    };
    probe.onerror = () => {}; // offline or refused: the small picture stays
    probe.src = entry.detail;
  }

  if (!dlg.open) dlg.showModal();
  return true;
}
