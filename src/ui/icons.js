// Icons of the bottom navigation: inline SVG, stroke only, colour from `currentColor` (so the active tab and
// both themes need no extra file and the CSP stays `img-src 'self'`). The paths are the ones of the Atlas handoff.

import { svg } from './dom.js';

const ICONS = Object.freeze({
  flame: () => [svg('path', { d: 'M12 2c1 6-4 7-4 11a4 4 0 0 0 2 3c-1-3 2-5 3-7 2 3 6 5 6 9a7 7 0 0 1-14 0c0-5 4-8 7-16Z' })],
  castle: () => [svg('path', { d: 'M3 4h4v4h3V4h4v4h3V4h4v7l-3 2 2 8H4l2-8-3-2zm7 17v-6h4v6' })],
  calendar: () => [
    svg('rect', { x: 3, y: 5, width: 18, height: 16, rx: 2 }),
    svg('path', { d: 'M7 3v4m10-4v4M3 10h18m-14 4h2m4 0h2m-8 4h2m4 0h2' }),
  ],
  chart: () => [svg('path', { d: 'M4 20h17M6 17v-6m6 6V7m6 10V3' })],
  user: () => [svg('circle', { cx: 12, cy: 7, r: 4 }), svg('path', { d: 'M4 21v-2a8 8 0 0 1 16 0v2Z' })],
});

export const ICON_NAMES = Object.freeze(Object.keys(ICONS));

// Extra glyphs of the buttons and rows of Dnes (build 30) and of the Záznamy navigation (build 31): same style as the tabs, not tabs themselves.
const GLYPHS = Object.freeze({
  flame: ICONS.flame,
  edit: () => [svg('path', { d: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4' })],
  check: () => [svg('circle', { cx: 12, cy: 12, r: 9 }), svg('path', { d: 'm8 12.5 3 3 5-6' })],
  // Back and month navigation (build 31).
  chevronLeft: () => [svg('path', { d: 'm15 5-7 7 7 7' })],
  chevronRight: () => [svg('path', { d: 'm9 5 7 7-7 7' })],
});

/** A decorative 24 px glyph for a button or a row (aria-hidden: the text next to it is the name). */
export function glyph(name) {
  const build = GLYPHS[name];
  if (!build) throw new Error(`unknown glyph: ${name}`);
  return svg(
    'svg',
    { class: 'glyph', viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
    ...build()
  );
}

/** A 24 px decorative icon (aria-hidden: the tab's text label is its name). */
export function icon(name) {
  const build = ICONS[name];
  if (!build) throw new Error(`unknown icon: ${name}`);
  return svg(
    'svg',
    { class: 'nav-icon', viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' },
    ...build()
  );
}
