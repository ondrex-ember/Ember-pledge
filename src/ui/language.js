// Language of the app in the UI (MRD 8.4, 12.42): the "Jazyk · Language" row of the profile view. The choice is stored on this
// device only (`localStorage` key `ember.lang`, outside the export and the database); texts are bound when the modules are
// evaluated, so a change is stored and the page is reloaded. Only languages that are complete are offered.

import { LANG, LOCALES, msg, storeLanguage } from '../i18n/index.js';
import { el } from './dom.js';

/** Codes of the languages the UI offers, in the order of the catalog. */
export function offeredLanguages() {
  return Object.keys(LOCALES).filter((code) => LOCALES[code].complete);
}

/** The name of a language in that language (an endonym), the same text in every UI language. */
export function languageName(code) {
  return msg.settings.languageOptions[code] ?? code;
}

/**
 * The body of the "Language" row: the explanation, one radio button for each language and a note. A new choice is stored and
 * the page reloads; when the storage is blocked nothing changes and the message says so.
 * @param {HTMLElement} container
 * @param {{ reload?: () => void }} [options] `reload` is replaceable for tests (default: reload the page).
 */
export function mountLanguage(container, { reload = () => window.location.reload() } = {}) {
  const t = msg.settings;
  const message = el('p', { id: 'language-message', role: 'status' });
  const group = el('fieldset', { class: 'theme-choice', id: 'language-choice' }, el('legend', {}, t.languageLegend));
  for (const code of offeredLanguages()) {
    const input = el('input', { type: 'radio', name: 'language', value: code, id: `language-${code}`, checked: code === LANG, lang: code });
    input.addEventListener('change', () => {
      if (!input.checked || code === LANG) return;
      if (storeLanguage(code)) {
        reload();
        return;
      }
      message.textContent = t.languageFailed;
      const current = group.querySelector(`#language-${LANG}`);
      if (current) current.checked = true;
    });
    group.append(el('label', { class: 'theme-option', for: `language-${code}` }, input, ' ', el('span', { lang: code }, languageName(code))));
  }
  container.append(el('p', {}, t.languageIntro), group, message, el('p', { class: 'muted' }, t.languageNote));
}
