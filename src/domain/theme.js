// Colour theme (MRD 12.34): the pure part. The choice lives in localStorage on this device only (never in the
// export or the database), like the language. Nothing here touches the DOM or the storage; src/ui/appearance.js does.
// `theme-boot.js` (a classic script that must run before the first paint) repeats these constants by necessity;
// tests/theme.test.mjs fails if the two drift apart.

export const THEME_KEY = 'ember.theme';
export const THEMES = Object.freeze(['dark', 'light']);
/** The theme of a first visit (and of an unreadable choice): one constant, change it here and in theme-boot.js. */
export const DEFAULT_THEME = 'dark';
/** Colour of the browser UI (`meta theme-color`) per theme; the manifest carries the one of the default theme. */
export const THEME_COLORS = Object.freeze({ dark: '#111513', light: '#1f5f5b' });

/** A stored value to a theme; anything unknown gives the default. */
export function normalizeTheme(value) {
  return THEMES.includes(value) ? value : DEFAULT_THEME;
}
