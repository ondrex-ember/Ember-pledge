// Sets the colour theme before the first paint (MRD 12.34), so a stored light theme never flashes dark.
// A classic script from our own origin (CSP script-src 'self'), loaded in <head> before the stylesheet.
// It repeats src/domain/theme.js on purpose (a classic script cannot import a module without waiting);
// tests/theme.test.mjs runs this file and compares it with the module.
(function () {
  'use strict';
  var theme = 'dark';
  try {
    var stored = window.localStorage.getItem('ember.theme');
    if (stored === 'dark' || stored === 'light') theme = stored;
  } catch (error) {
    // blocked storage: the default theme
  }
  document.documentElement.setAttribute('data-theme', theme);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#1f5f5b' : '#111513');
})();
