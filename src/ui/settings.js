// "Profil a nastavení" view: backup (export), restore (import), delete all data, storage.
// Every destructive step needs an explicit in-page confirmation (no window.confirm: blocking
// dialogs are unreliable in installed PWAs). Messages never echo file contents (MRD 6.2).

import { msg } from '../i18n/index.js';
import { clearAllData, requestPersistentStorage } from '../data/db.js';
import { buildExport, importExport, serializeExport } from '../data/export.js';
import { localDate } from '../domain/streak.js';
import { mountDisclaimer } from './disclaimer.js';
import { mountAppearance } from './appearance.js';
import { el } from './dom.js';
import { mountProfile, mountUnits, mountWarnings } from './profile.js';
import { APP_VERSION, BUILD } from '../version.js';

const t = msg.settings;
const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = el('a', { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function renderSettings(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.settings.title));
  mountAppearance(container); // the theme lives in localStorage, so it works without the database too
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const message = el('p', { id: 'settings-message', role: 'status' });
  const say = (text) => {
    if (message.isConnected) message.textContent = text;
  };

  // ---- backup
  const exportButton = el('button', { type: 'button', id: 'export-button' }, t.exportAction);
  exportButton.addEventListener('click', async () => {
    try {
      const text = serializeExport(await buildExport(db));
      download(`pledge-export-${localDate(new Date())}.json`, text);
      say(t.exportDone);
    } catch {
      say(t.exportFailed);
    }
  });
  const backup = el(
    'section',
    { class: 'card', 'aria-labelledby': 'backup-h' },
    el('h3', { id: 'backup-h' }, t.backupHeading),
    el('p', {}, t.backupIntro),
    exportButton
  );

  // ---- import
  const fileInput = el('input', { type: 'file', id: 'import-file', accept: '.json,application/json' });
  const importPanel = el('div', { id: 'import-panel' });
  fileInput.addEventListener('change', async () => {
    importPanel.replaceChildren();
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      say(`${t.importTooLarge}`);
      fileInput.value = '';
      return;
    }
    const text = await file.text();
    const confirm = el('button', { type: 'button', id: 'import-confirm' }, t.importAction);
    const cancel = el('button', { type: 'button', class: 'secondary' }, t.cancel);
    cancel.addEventListener('click', () => {
      importPanel.replaceChildren();
      fileInput.value = '';
    });
    confirm.addEventListener('click', async () => {
      confirm.disabled = true;
      try {
        await importExport(db, text);
        say(t.importDone);
      } catch (error) {
        const known = t.importErrors[error?.code] ?? t.importErrors.other;
        say(`${known} ${t.importUnchanged}`);
      } finally {
        importPanel.replaceChildren();
        fileInput.value = '';
      }
    });
    importPanel.replaceChildren(
      el('p', { role: 'alert' }, t.importConfirm),
      el('p', { class: 'actions' }, confirm, cancel)
    );
  });
  const restore = el(
    'section',
    { class: 'card', 'aria-labelledby': 'import-h' },
    el('h3', { id: 'import-h' }, t.importHeading),
    el('p', {}, t.importIntro),
    el('p', {}, el('label', { for: 'import-file' }, t.importFileLabel), el('br'), fileInput),
    importPanel
  );

  // ---- delete
  const deletePanel = el('div', { id: 'delete-panel' });
  const deleteStart = el('button', { type: 'button', id: 'delete-start', class: 'secondary' }, t.deleteStart);
  deleteStart.addEventListener('click', () => {
    const ack = el('input', { type: 'checkbox', id: 'delete-ack' });
    const confirm = el('button', { type: 'button', id: 'delete-confirm', disabled: true }, t.deleteAction);
    const cancel = el('button', { type: 'button', class: 'secondary' }, t.cancel);
    ack.addEventListener('change', () => {
      confirm.disabled = !ack.checked;
    });
    cancel.addEventListener('click', () => deletePanel.replaceChildren());
    confirm.addEventListener('click', async () => {
      confirm.disabled = true;
      try {
        await clearAllData(db);
        say(t.deleteDone);
      } catch {
        say(t.deleteFailed);
      } finally {
        deletePanel.replaceChildren();
      }
    });
    deletePanel.replaceChildren(
      el('label', { class: 'choice' }, ack, ` ${t.deleteAck}`),
      el('p', { class: 'actions' }, confirm, cancel)
    );
    ack.focus();
  });
  const remove = el(
    'section',
    { class: 'card', 'aria-labelledby': 'delete-h' },
    el('h3', { id: 'delete-h' }, t.deleteHeading),
    el('p', {}, t.deleteIntro),
    deleteStart,
    deletePanel
  );

  // ---- storage
  const storageInfo = el('p', { id: 'storage-status' });
  const storageButton = el('button', { type: 'button', class: 'secondary', id: 'storage-button' }, t.storageAction);
  const showStorage = (state) => {
    storageInfo.textContent = !state.supported
      ? t.storageStatus.unsupported
      : state.persisted
        ? t.storageStatus.persisted
        : t.storageStatus.notPersisted;
  };
  if (navigator.storage?.persisted) {
    navigator.storage.persisted().then(
      (persisted) => showStorage({ supported: true, persisted }),
      () => showStorage({ supported: false, persisted: false })
    );
  } else {
    showStorage({ supported: false, persisted: false });
    storageButton.disabled = true;
  }
  storageButton.addEventListener('click', async () => {
    const state = await requestPersistentStorage();
    showStorage(state);
    if (state.supported && !state.persisted) say(t.storageDenied);
  });
  const storage = el(
    'section',
    { class: 'card', 'aria-labelledby': 'storage-h' },
    el('h3', { id: 'storage-h' }, t.storageHeading),
    storageInfo,
    storageButton
  );

  const unitsSlot = el('div', { id: 'units-slot' });
  const profileSlot = el('div', { id: 'profile-slot' });
  const warningsSlot = el('div', { id: 'warnings-slot' });
  const disclaimerSlot = el('div', { id: 'disclaimer-settings-slot' });
  container.append(el('p', { class: 'muted' }, t.relapseModeNote), message, unitsSlot, profileSlot, warningsSlot, disclaimerSlot, backup, restore, remove, storage, el('p', {}, el('a', { id: 'about-link', href: '#/o-aplikaci' }, t.aboutLink(APP_VERSION, BUILD))));
  const profileForm = mountProfile(profileSlot, ctx, say);
  mountUnits(unitsSlot, ctx, say, (system) => profileForm.setUnits(system));
  mountWarnings(warningsSlot, ctx, say);
  mountDisclaimer(disclaimerSlot, ctx, { always: true });
}
