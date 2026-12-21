// "Profil" view (route `profil`): a header with the avatar and name, the profile form (rows that open in place, one save),
// then the settings as rows: Vzhled, Jednotky a měna, Upozornění, Záloha a obnova, Soukromí a úložiště; the full text of the
// disclaimer stays visible below them and the last row opens the About view. Backup (export), restore (import), delete all data
// and storage keep their ids. Every destructive step needs an explicit in-page confirmation (no window.confirm: blocking
// dialogs are unreliable in installed PWAs). Messages never echo file contents (MRD 6.2).

import { LANG, msg } from '../i18n/index.js';
import { clearAllData, getProfile, requestPersistentStorage } from '../data/db.js';
import { buildExport, importExport, serializeExport } from '../data/export.js';
import { localDate } from '../domain/streak.js';
import { mountDisclaimer } from './disclaimer.js';
import { mountAppearance } from './appearance.js';
import { languageName, mountLanguage } from './language.js';
import { el } from './dom.js';
import { foldRow } from './fold-row.js';
import { glyph } from './icons.js';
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

/** The first letter of the name (a whole character, also outside the BMP), or null for no name. */
function initialOf(name) {
  const first = [...String(name ?? '').trim()][0];
  return first ? first.toLocaleUpperCase() : null;
}

/** Header card: round avatar mark (the initial, or the flame while there is no name), the name and the world label. */
function mountHead(slot, { db }) {
  const h = msg.profile.head;
  async function render() {
    const name = (db ? (await getProfile(db))?.avatar_name : null) ?? '';
    if (!slot.isConnected) return;
    const initial = initialOf(name);
    slot.replaceChildren(
      el('span', { class: 'profile-avatar', 'aria-hidden': 'true' }, initial ?? glyph('flame')),
      el(
        'div', { class: 'profile-head-text' },
        el('p', { class: initial ? 'profile-name' : 'profile-name muted', id: 'profile-name' }, initial ? name.trim() : h.noName),
        el('p', { class: 'muted' }, `${h.world}: `, el('span', { class: 'badge', id: 'profile-mode' }, h.mode))
      )
    );
  }
  render().catch(() => {});
  return render;
}

export function renderSettings(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.settings.title));
  // The language and the theme live in localStorage, so they work without the database too.
  const languageRow = foldRow({ id: 'set-language', titleId: 'language-h', title: t.rowLanguage, value: languageName(LANG) });
  mountLanguage(languageRow.body);
  const appearanceRow = foldRow({ id: 'set-appearance', titleId: 'appearance-h', title: msg.appearance.heading, open: !db });
  const showTheme = (theme) => appearanceRow.setValue(msg.appearance[theme]);
  mountAppearance(appearanceRow.body, showTheme);
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage), languageRow.node, appearanceRow.node);
    return;
  }

  const message = el('p', { id: 'settings-message', role: 'status' });
  const say = (text) => {
    if (message.isConnected) message.textContent = text;
  };

  // ---- backup (export) and restore (import)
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
  const backupRow = foldRow({ id: 'set-backup', titleId: 'backup-row-h', title: t.rowBackup });
  backupRow.body.append(
    el('h4', { id: 'backup-h' }, t.backupHeading),
    el('p', {}, t.backupIntro),
    exportButton,
    el('h4', { id: 'import-h' }, t.importHeading),
    el('p', {}, t.importIntro),
    el('p', {}, el('label', { for: 'import-file' }, t.importFileLabel), el('br'), fileInput),
    importPanel
  );

  // ---- storage and delete all data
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
  const privacyRow = foldRow({ id: 'set-privacy', titleId: 'privacy-h', title: t.rowPrivacy });
  privacyRow.body.append(
    el('p', {}, t.privacyIntro),
    el('h4', { id: 'storage-h' }, t.storageHeading),
    storageInfo,
    storageButton,
    el('h4', { id: 'delete-h' }, t.deleteHeading),
    el('p', {}, t.deleteIntro),
    deleteStart,
    deletePanel
  );

  // ---- the rest of the rows: units and currency, warnings
  const unitsRow = foldRow({ id: 'set-units', titleId: 'units-h', title: t.rowUnits });
  const warningsRow = foldRow({ id: 'set-warnings', titleId: 'warn-h', title: msg.risk.warnings.heading });

  const headSlot = el('section', { class: 'card profile-head', id: 'profile-head', 'aria-label': msg.profile.heading });
  const refreshHead = mountHead(headSlot, ctx);
  const profileSlot = el('div', { id: 'profile-slot' });
  const disclaimerSlot = el('div', { id: 'disclaimer-settings-slot' });
  const about = el(
    'div', { class: 'link-rows' },
    el('a', { class: 'link-row', id: 'about-link', href: '#/o-aplikaci' }, el('span', { class: 'link-row-text' }, t.aboutLink(APP_VERSION, BUILD)), glyph('chevronRight'))
  );
  container.append(
    headSlot, message, profileSlot,
    el('h3', { id: 'settings-heading', class: 'settings-heading' }, t.settingsHeading),
    el('p', { class: 'muted' }, t.relapseModeNote),
    languageRow.node, appearanceRow.node, unitsRow.node, warningsRow.node, backupRow.node, privacyRow.node,
    disclaimerSlot, about
  );

  const profileForm = mountProfile(profileSlot, ctx, say, { onChange: refreshHead });
  mountUnits(unitsRow.body, ctx, say, {
    onUnits: (system) => profileForm.setUnits(system),
    onCurrency: (code) => profileForm.setCurrency(code),
    onState: ({ system, currency }) => unitsRow.setValue(`${msg.profile.unitNames[system]} · ${currency}`),
  });
  mountWarnings(warningsRow.body, ctx, say);
  mountDisclaimer(disclaimerSlot, ctx, { always: true });
}
