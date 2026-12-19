import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { DEFAULT_THEME, THEMES, THEME_COLORS, THEME_KEY, normalizeTheme } from '../src/domain/theme.js';

// Colour theme (MRD 12.34): the pure logic, the boot script, the manifest and index.html, and the contrast of the tokens.

const root = new URL('..', import.meta.url).pathname;
const read = (path) => readFileSync(join(root, path), 'utf8');

test('two themes, dark by default, and an unknown stored value gives the default', () => {
  assert.deepEqual([...THEMES], ['dark', 'light']);
  assert.equal(DEFAULT_THEME, 'dark');
  assert.equal(THEME_KEY, 'ember.theme');
  for (const value of ['dark', 'light']) assert.equal(normalizeTheme(value), value);
  for (const value of [undefined, null, '', 'Light', 'auto', 'system', 42, {}]) assert.equal(normalizeTheme(value), DEFAULT_THEME, String(value));
});

// ---- the boot script (a classic script that runs before the first paint)

function runBoot({ stored, throws = false, withMeta = true } = {}) {
  const attributes = {};
  const meta = { content: '#111513', setAttribute(name, value) { if (name === 'content') this.content = value; } };
  const context = {
    window: { localStorage: { getItem(key) { if (throws) throw new Error('blocked'); return key === THEME_KEY ? (stored ?? null) : 'wrong key'; } } },
    document: {
      documentElement: { setAttribute(name, value) { attributes[name] = value; } },
      querySelector(selector) { return selector === 'meta[name="theme-color"]' && withMeta ? meta : null; },
    },
  };
  vm.runInNewContext(read('theme-boot.js'), context);
  return { theme: attributes['data-theme'], color: meta.content };
}

test('theme-boot.js sets the stored theme and the browser colour, and agrees with the module', () => {
  assert.deepEqual(runBoot({ stored: 'light' }), { theme: 'light', color: THEME_COLORS.light });
  assert.deepEqual(runBoot({ stored: 'dark' }), { theme: 'dark', color: THEME_COLORS.dark });
  for (const stored of [undefined, 'sepia', '', 'LIGHT']) {
    const result = runBoot({ stored });
    assert.equal(result.theme, DEFAULT_THEME, String(stored));
    assert.equal(result.color, THEME_COLORS[DEFAULT_THEME], String(stored));
  }
  assert.equal(runBoot({ throws: true }).theme, DEFAULT_THEME, 'blocked storage');
  assert.equal(runBoot({ stored: 'light', withMeta: false }).theme, 'light', 'no meta element is no error');
});

test('index.html loads the boot script before the stylesheets and carries the default theme colour; the CSP allows own fonts only', () => {
  const html = read('index.html');
  const boot = html.indexOf('<script src="theme-boot.js"></script>');
  assert.ok(boot > 0, 'boot script is a classic script of our own origin');
  assert.ok(boot < html.indexOf('href="tokens.css"') && html.indexOf('href="tokens.css"') < html.indexOf('href="styles.css"'));
  assert.ok(html.indexOf('name="theme-color"') < boot, 'the meta element exists before the script that changes it');
  assert.ok(html.includes(`<meta name="theme-color" content="${THEME_COLORS[DEFAULT_THEME]}">`));
  assert.ok(html.includes("font-src 'self';"));
  assert.ok(html.includes('viewport-fit=cover'));
  assert.ok(!/unsafe-inline|unsafe-eval|https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'CSP stays own-origin only');
});

test('the manifest carries the colours of the default theme', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.theme_color, THEME_COLORS[DEFAULT_THEME]);
  assert.equal(manifest.background_color.toLowerCase(), '#151918');
});

test('the fonts are local files, precached, with their licences', () => {
  const css = read('styles.css');
  const sw = read('sw.js');
  for (const file of ['dm-sans-400', 'dm-sans-700', 'lora-400', 'lora-700']) {
    assert.ok(css.includes(`assets/fonts/${file}.woff2`), `${file} is declared`);
    assert.ok(sw.includes(`'./assets/fonts/${file}.woff2'`), `${file} is precached`);
  }
  assert.equal((css.match(/font-display: swap/g) ?? []).length, 4);
  assert.ok(!/@import|url\(["']?https?:/.test(css), 'no network fonts');
  assert.ok(read('assets/fonts/dm-sans-OFL.txt').includes('SIL OPEN FONT LICENSE'));
  assert.ok(read('assets/fonts/lora-OFL.txt').includes('SIL OPEN FONT LICENSE'));
});

// ---- tokens.css: every theme sets every semantic token; contrast of the pairs the app uses (WCAG 2.2 AA)

function parseTokens() {
  const css = read('tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim().replace(/\s+/g, ' '), body: m[2] }));
  const declarations = (body) => Object.fromEntries([...body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const find = (selector) => blocks.filter((b) => b.selector === selector).map((b) => declarations(b.body));
  const raw = Object.assign({}, ...find(':root'));
  const dark = Object.assign({}, ...find(':root, :root[data-theme="dark"]'));
  const light = Object.assign({}, ...find(':root[data-theme="light"]'));
  return { raw, dark, light };
}

function resolveToken(name, theme, raw, depth = 0) {
  const value = theme[name] ?? raw[name];
  assert.ok(value !== undefined, `token ${name} is not defined`);
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  if (ref) {
    assert.ok(depth < 5, `token ${name}: reference loop`);
    return resolveToken(ref[1], theme, raw, depth + 1);
  }
  return value;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [foreground token, background token] of text (4.5 : 1) and of controls / indicators (3 : 1).
const TEXT_PAIRS = [
  ['fg', 'bg'], ['fg', 'surface'], ['fg', 'tint'], ['fg', 'tint-2'], ['fg', 'warn-bg'], ['fg', 'notice-bg'], ['fg', 'danger-bg'], ['fg', 'nav-bg'],
  ['muted', 'bg'], ['muted', 'surface'], ['muted', 'tint'], ['muted', 'tint-2'], ['muted', 'nav-bg'],
  ['accent', 'bg'], ['accent', 'surface'], ['accent', 'nav-bg'], ['accent', 'tint'],
  ['accent-fg', 'accent'],
  ['link', 'bg'], ['link', 'surface'], ['link', 'tint'], ['link', 'tint-2'],
  ['header-fg', 'header-bg'], ['badge-fg', 'badge-bg'],
  // Dnes (build 30): the hero card and the two big action buttons (both ends of their gradients).
  ['fg', 'hero-from'], ['fg', 'hero-to'], ['muted', 'hero-from'], ['muted', 'hero-to'],
  ['action-craving-fg', 'action-craving-from'], ['action-craving-fg', 'action-craving-to'],
  ['action-done-fg', 'action-done-from'], ['action-done-fg', 'action-done-to'],
];
const CONTROL_PAIRS = [
  ['focus', 'bg'], ['focus', 'surface'], ['focus', 'nav-bg'], ['header-fg', 'header-bg'],
  ['input-border', 'surface'], ['input-border', 'bg'],
  ['accent', 'nav-bg'], ['accent', 'bg'],
  ['danger-border', 'danger-bg'],
  ['flame', 'surface'], ['flame', 'bg'],
  ['action-craving-edge', 'bg'], ['action-done-edge', 'bg'],
  // Záznamy (build 31): the day marks of the calendar sit on the surface of its card; the muted ring and dash are text-grade.
  ['action-done-edge', 'surface'], ['accent', 'surface'], ['muted', 'surface'],
];

test('tokens.css: both themes define every semantic token, as plain hex colours after resolving references', () => {
  const { raw, dark, light } = parseTokens();
  const semantic = Object.keys(dark).sort();
  assert.ok(semantic.length >= 25, 'the dark theme defines the tokens');
  assert.deepEqual(Object.keys(light).sort(), semantic, 'light defines exactly the tokens that dark does');
  assert.ok(Object.keys(raw).every((name) => name.startsWith('--atlas-')), 'the raw palette lives in the --atlas- namespace');
  for (const [label, theme] of [['dark', dark], ['light', light]]) {
    for (const name of semantic) {
      const value = resolveToken(name, theme, raw);
      if (name === '--color-scheme') continue;
      if (name === '--scrim') assert.match(value, /^rgba\(/, `${label} ${name}`);
      else assert.match(value, /^#[0-9a-f]{6}$/i, `${label} ${name} = ${value}`);
    }
  }
});

test('contrast (WCAG AA): text pairs 4.5 : 1 and control pairs 3 : 1 in both themes', () => {
  const { raw, dark, light } = parseTokens();
  const failures = [];
  for (const [label, theme] of [['dark', dark], ['light', light]]) {
    const colour = (name) => resolveToken(`--${name}`, theme, raw);
    for (const [fg, bg] of TEXT_PAIRS) {
      const value = ratio(colour(fg), colour(bg));
      if (value < 4.5) failures.push(`${label} text ${fg} on ${bg}: ${value.toFixed(2)}`);
    }
    for (const [fg, bg] of CONTROL_PAIRS) {
      const value = ratio(colour(fg), colour(bg));
      if (value < 3) failures.push(`${label} control ${fg} on ${bg}: ${value.toFixed(2)}`);
    }
  }
  assert.deepEqual(failures, []);
});

test('the dark theme is the Atlas palette and the light theme is the palette the app had before the themes', () => {
  const { raw, dark, light } = parseTokens();
  const get = (theme, name) => resolveToken(`--${name}`, theme, raw).toLowerCase();
  assert.deepEqual(['bg', 'fg', 'accent', 'accent-fg'].map((n) => get(dark, n)), ['#151918', '#efe4d1', '#f3a35b', '#1c160e']);
  assert.deepEqual(['bg', 'fg', 'muted', 'accent', 'accent-fg', 'border', 'focus'].map((n) => get(light, n)), ['#f6f7f5', '#1d2523', '#55625f', '#1f5f5b', '#ffffff', '#cdd5d2', '#b45309']);
});

test('styles.css takes its colours from the tokens (no new hard-coded colour outside the painted scenes)', () => {
  const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const painted = /^\.(avatar|coal|keeper|scene-stage|hs-done|hs-current|art-)/;
  const offenders = [];
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = rule[1].trim();
    if (painted.test(selectors) || selectors.startsWith('@')) continue;
    if (/#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(rule[2])) offenders.push(selectors.slice(0, 60));
  }
  assert.deepEqual(offenders, []);
});
