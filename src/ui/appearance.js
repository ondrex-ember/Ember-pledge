// Colour theme in the UI (MRD 12.34): apply, store and the "Vzhled" row of the profile view.
// theme-boot.js has already set the theme before the first paint; initTheme() only makes sure the document
// agrees with the stored choice (and covers a page that was opened without the boot script).

import { msg } from '../i18n/index.js';
import { DEFAULT_THEME, THEME_COLORS, THEME_KEY, THEMES, normalizeTheme } from '../domain/theme.js';
import { el } from './dom.js';

/** The stored choice; the default when nothing is stored or the storage is blocked. */
export function readTheme() {
  try {
    return normalizeTheme(window.localStorage.getItem(THEME_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

/** Show a theme now: the attribute on <html> (the CSS reacts to it) and the colour of the browser UI. No reload. */
export function applyTheme(theme) {
  const next = normalizeTheme(theme);
  document.documentElement.setAttribute('data-theme', next);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[next]);
  return next;
}

/** Remember the choice on this device. Returns false when the storage is blocked (the theme still applies until reload). */
export function storeTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, normalizeTheme(theme));
    return true;
  } catch {
    return false;
  }
}

/** Call once at start. */
export function initTheme() {
  return applyTheme(readTheme());
}

/**
 * The body of the "Vzhled" row: the explanation and two radio buttons, applied at once. `onTheme(theme)` is told the shown
 * choice now and after every change (the row shows it in its summary).
 */
export function mountAppearance(container, onTheme) {
  const t = msg.appearance;
  const current = document.documentElement.getAttribute('data-theme');
  const active = THEMES.includes(current) ? current : readTheme();
  const group = el('fieldset', { class: 'theme-choice', id: 'theme-choice' }, el('legend', {}, t.legend));
  for (const theme of THEMES) {
    const input = el('input', { type: 'radio', name: 'theme', value: theme, id: `theme-${theme}`, checked: theme === active });
    input.addEventListener('change', () => {
      if (!input.checked) return;
      applyTheme(theme);
      storeTheme(theme);
      onTheme?.(theme);
    });
    group.append(el('label', { class: 'theme-option', for: `theme-${theme}` }, input, ' ', t[theme]));
  }
  container.append(el('p', {}, t.intro), group);
  onTheme?.(active);
}
