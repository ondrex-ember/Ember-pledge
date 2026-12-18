// The painted "Living Flame" as one SVG (assets/*.png): used by Svět (inside the home picture) and by Dnes (the hero flame,
// and, without a loop, the flame of the miniature of the world). No storage, no view logic: the caller says which tier,
// phase and mood to draw. The 8-frame loop is a timer owned here: `stopFlameLoops()` stops all of them and the view that
// drew a flame calls it when it is left, so switching tabs never leaves a timer behind (tests/browser/14_hours.py counts them).

import { msg } from '../i18n/index.js';
import { sparkCount } from '../domain/body-hours.js';
import { svg } from './dom.js';
import { keeperGroup } from './keeper.js';
import { ATLAS, BRAZIER_RECTS, EFFECT, EFFECT_RECTS, FLAME_FRAMES, GLOW_ART, SMOKE_ART, flameLayout, frameAt, hourSpriteScale } from '../domain/flame-art.js';

const t = msg.body;
const h = msg.body.hours;

// Painted "Living Flame" (assets/*.png). The geometry lives in src/domain/flame-art.js; the tier,
// phase, scale, sparks and mood come from the domain layer, this file only draws them.
const SPARKS = { spark: 0, ember: 1, flame: 2, steady: 3, bright: 4, beacon: 6 };
// Spark offsets: [share of the brazier width from the centre, share of the flame height above its foot].
const SPARK_SPOTS = [
  [-0.42, 0.55], [0.45, 0.7], [-0.62, 0.25], [0.62, 0.35], [-0.2, 0.95], [0.25, 1.0],
];
const FRAME_MS = { dim: 190, flicker: 110, rekindle: 140, days: 120 };

// Hourly mode: the flame grows and flickers by chapter (see HOUR_CHAPTERS.phase).
export const HOUR_TIER = { embers: 'spark', storm: 'ember', night: 'ember', peak: 'ember', turn: 'flame' };

let gradientCounter = 0;

/** A crop of an atlas, drawn at (x, y) with size (w, h): a nested <svg> whose viewBox is the cell. */
function sprite(atlas, rect, x, y, w, h, attributes = {}) {
  const [rx, ry, rw, rh] = rect;
  return svg(
    'svg',
    { x: x.toFixed(2), y: y.toFixed(2), width: w.toFixed(2), height: h.toFixed(2), viewBox: `${rx} ${ry} ${rw} ${rh}`, ...attributes },
    svg('image', { href: atlas.href, x: 0, y: 0, width: atlas.width, height: atlas.height })
  );
}

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// The frame loops that are running. A loop stops by itself when its avatar has left the page, and the view that
// made it stops all of them when it is left (stopFlameLoops), so switching tabs never leaves a timer behind.
const flameTimers = new Set();
/** An avatar that never got onto the page (its view was left first) stops after this many ticks. */
const FLAME_DETACHED_TICKS = 5;

export function stopFlameLoops() {
  for (const timer of flameTimers) clearInterval(timer);
  flameTimers.clear();
}

/** Plays the 8 flame frames on one avatar; stops by itself when the avatar leaves the page. */
function startFlameLoop(root, intervalMs) {
  const view = root.querySelector('.flame-sprite');
  if (!view || reducedMotion()) return;
  let step = 0;
  let detachedTicks = 0;
  const stop = () => {
    clearInterval(timer);
    flameTimers.delete(timer);
  };
  const timer = setInterval(() => {
    if (!root.isConnected) {
      // Not yet attached on the first ticks is fine; give up after it was attached once, or after a few ticks without it.
      detachedTicks += 1;
      if (root.dataset.attached === '1' || detachedTicks >= FLAME_DETACHED_TICKS) stop();
      return;
    }
    root.dataset.attached = '1';
    if (document.hidden) return;
    step += 1;
    view.setAttribute('viewBox', frameAt(step).join(' '));
  }, intervalMs);
  flameTimers.add(timer);
}

/**
 * `mode` 'hours' (first 48 h: `scale` from flameScale, `sparks` = one per 8 h, `mood` = light colour of the
 * newest logged mood) or 'days' (tier defaults). `fuel` lights that many of the six coals (done needs and a
 * logged feeling, game.js), `burst` plays the short spark burst on the newest one (only right after the person
 * ticked a need). `pose` ('sit' | 'refresh' | 'rest') adds the keeper of the fire at the left; null draws none.
 * `days` adds a caption under the flame (the constant part when the flame is smaller in daily mode).
 * `animate: false` draws the first frame and starts no frame loop (the miniature of the world on Dnes).
 */
export function avatarSvg(tierId, { mode = 'days', phase = null, label = null, scale: scaleOverride = null, sparks = null, mood = null, days = null, fuel = 0, burst = false, pose = null, animate = true } = {}) {
  const hourly = mode === 'hours';
  const layout = flameLayout(tierId, { mode: hourly ? 'hours' : 'days', spriteScale: hourly && scaleOverride !== null ? hourSpriteScale(scaleOverride) : null });
  const { view, brazier, flame, coals, glow } = layout;
  const sparkTotal = sparks ?? SPARKS[tierId];
  const base = label ?? t.avatar.alt(t.avatar.tiers[tierId].name);
  const withDays = days === null ? base : `${base}. ${t.avatar.daysLabel(days)}`;
  const text = pose === null ? withDays : `${withDays}. ${t.game.keeperAlt(pose)}`;
  const bottom = days === null ? view.ground + 18 : view.height;
  // Daily view: the frame starts just above the content (smoke included), so small tiers do not float in empty space.
  const top = hourly ? 0 : Math.max(0, Math.round(Math.min(layout.tipY - (layout.index <= 1 ? 100 : 30), brazier.y - 10)));
  const root = svg('svg', { class: 'avatar', viewBox: `0 ${top} ${view.width} ${bottom - top}`, role: 'img', 'aria-label': text, 'data-tier': tierId, 'data-phase': phase, 'data-mood': mood, 'data-days': days, 'data-mode': hourly ? 'hours' : 'days', 'data-pose': pose, 'data-brazier-w': brazier.w.toFixed(2), 'data-foot-x': (view.width / 2).toFixed(2), 'data-foot-y': view.ground + 2 });

  gradientCounter += 1;
  const gradientId = `coal-glow-${gradientCounter}`;
  root.append(
    svg('defs', {}, svg('radialGradient', { id: gradientId },
      svg('stop', { offset: 0, 'stop-color': '#fff3bf' }),
      svg('stop', { offset: 0.4, 'stop-color': '#ffa94d', 'stop-opacity': 0.9 }),
      svg('stop', { offset: 1, 'stop-color': '#e8590c', 'stop-opacity': 0 })))
  );

  if (mood !== null) root.append(svg('circle', { class: 'avatar-glow', cx: glow.cx, cy: glow.cy - 40, r: Math.round(view.width * 0.3) }));

  // Warm glow under the flame, smoke above the small tiers and while the flame is still dim.
  const glowSize = 512 * glow.scale;
  root.append(sprite(ATLAS.effects, EFFECT_RECTS[EFFECT.glow], glow.cx - GLOW_ART.cx * glow.scale, glow.cy - GLOW_ART.cy * glow.scale, glowSize, glowSize, { class: 'art-glow' }));
  if (layout.index <= 1 || phase === 'dim') {
    EFFECT.smoke.forEach((cell, i) => {
      const art = SMOKE_ART[i];
      const s = (layout.k * 0.45) * (layout.index === 0 ? 1 : 0.85);
      const x = glow.cx + (i === 0 ? -14 : 12) * layout.k - art.cx * s;
      root.append(svg('g', {}, svg('g', { class: `art-smoke art-smoke-${i + 1}` }, sprite(ATLAS.effects, EFFECT_RECTS[cell], x, layout.tipY - art.bottom * s, 512 * s, 512 * s))));
    });
  }

  const [bx, by, bw, bh] = BRAZIER_RECTS[layout.index];
  root.append(sprite(ATLAS.brazier, [bx, by, bw, bh], brazier.x, brazier.y, brazier.w, brazier.h, { class: 'art-brazier' }));
  root.append(svg('ellipse', { class: 'avatar-bed', cx: view.width / 2, cy: view.ground + 2, rx: brazier.w * 0.5, ry: 4 }));
  if (pose !== null) root.append(keeperGroup(pose, view));

  if (flame) {
    root.append(sprite(ATLAS.flame, FLAME_FRAMES[0], flame.x, flame.y, flame.w, flame.h, { class: 'flame-sprite', 'data-scale': flame.scale }));
  }

  // Fuel coals: lit ones glow, the rest stay as quiet dots. Each lit coal is one done need or the logged feeling.
  const lit = Math.min(Math.max(fuel, 0), coals.length);
  coals.forEach((coal, i) => {
    if (i < lit) {
      root.append(svg('circle', { class: 'coal coal-lit', cx: coal.x.toFixed(1), cy: coal.y.toFixed(1), r: (layout.coalRadius * 2.4).toFixed(1), fill: `url(#${gradientId})` }));
    } else {
      root.append(svg('circle', { class: 'coal coal-off', cx: coal.x.toFixed(1), cy: coal.y.toFixed(1), r: (layout.coalRadius * 0.55).toFixed(1) }));
    }
  });
  if (burst && lit > 0) {
    const coal = coals[lit - 1];
    EFFECT.spark.forEach((cell, i) => {
      const s = layout.k * 0.28;
      root.append(svg('g', { transform: `translate(${(coal.x - 256 * s).toFixed(1)} ${(coal.y - 256 * s).toFixed(1)})` }, svg('g', { class: `coal-burst coal-burst-${i + 1}` }, sprite(ATLAS.effects, EFFECT_RECTS[cell], 0, 0, 512 * s, 512 * s))));
    });
  }

  // Time sparks: exactly `sparkTotal`, procedural. The wrapper carries the position, only the inner group animates.
  const footHeight = Math.max(layout.baseY - layout.tipY, 40 * layout.k);
  for (const [dx, up] of SPARK_SPOTS.slice(0, sparkTotal)) {
    const x = (glow.cx + dx * brazier.w * 0.8).toFixed(1);
    const y = (layout.baseY - up * footHeight).toFixed(1);
    const index = SPARK_SPOTS.findIndex((spot) => spot[0] === dx && spot[1] === up) + 1;
    root.append(svg('g', { transform: `translate(${x} ${y})` }, svg('g', { class: `spark-fx spark-fx-${index}` }, svg('circle', { class: 'avatar-spark', cx: 0, cy: 0, r: 4 }))));
  }
  if (days !== null) root.append(svg('text', { class: 'avatar-days', x: view.width / 2, y: view.caption, 'text-anchor': 'middle' }, t.avatar.daysLabel(days)));

  if (animate) startFlameLoop(root, FRAME_MS[phase ?? 'days'] ?? FRAME_MS.days);
  return root;
}

/**
 * The flame of a run: in hours mode the tier of the chapter with the scale, sparks and mood of the hours; in daily
 * mode the tier of the days. `craving` makes it flicker (it never shrinks and nothing is taken away). One place for
 * Svět and Dnes, so both always show the same flame for the same moment.
 * @returns {{ tierId: string, avatar: SVGSVGElement }}
 */
export function runFlame({ state, game, tierId, mood = null, burst = false, animate = true }) {
  const craving = game.craving.state === 'active';
  if (state.mode === 'hours') {
    const hourTier = HOUR_TIER[state.chapter.id];
    return {
      tierId: hourTier,
      avatar: avatarSvg(hourTier, {
        mode: 'hours',
        phase: craving ? 'flicker' : state.chapter.phase,
        label: h.phases[state.chapter.phase],
        scale: game.scale,
        sparks: sparkCount(state.hours),
        mood,
        fuel: game.fuel,
        burst,
        animate,
      }),
    };
  }
  return { tierId, avatar: avatarSvg(tierId, { fuel: game.fuel, burst, phase: craving ? 'flicker' : null, animate }) };
}
