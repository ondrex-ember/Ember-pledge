// Layout of the painted "Living Flame" sprites (assets/*.png, coordinates mirror assets/atlas.json).
// Pure geometry only: it never computes abstinence progress. Tier, phase, scale and fuel come from
// src/domain/body.js and src/domain/body-hours.js; this module only turns them into positions.

export const ATLAS = Object.freeze({
  brazier: { href: 'assets/brazier-atlas.png', width: 2172, height: 724 },
  flame: { href: 'assets/flame-atlas.png', width: 1774, height: 887 },
  effects: { href: 'assets/effects-atlas.png', width: 1536, height: 1024 },
});

export const TIERS = ['spark', 'ember', 'flame', 'steady', 'bright', 'beacon'];

/** [x, y, w, h] of each brazier in brazier-atlas.png, in TIERS order. */
export const BRAZIER_RECTS = [
  [30, 533, 270, 142],
  [329, 548, 262, 117],
  [630, 554, 272, 111],
  [955, 514, 325, 151],
  [1344, 422, 315, 254],
  [1728, 324, 421, 367],
];

/** The 8 flame frames (4 x 2 grid in flame-atlas.png); played in this order as a loop. */
export const FLAME_FRAMES = [
  [0, 0, 444, 444], [444, 0, 443, 444], [887, 0, 443, 444], [1330, 0, 444, 444],
  [0, 444, 444, 443], [444, 444, 443, 443], [887, 444, 443, 443], [1330, 444, 444, 443],
];
/** Where the flame stands inside a frame: horizontal centre and the bottom of the visible flame. */
export const FLAME_ANCHOR = Object.freeze({ x: 222, y: 392 });

/** 6 cells of 512 x 512 in effects-atlas.png. */
export const EFFECT_RECTS = [
  [0, 0, 512, 512], [512, 0, 512, 512], [1024, 0, 512, 512],
  [0, 512, 512, 512], [512, 512, 512, 512], [1024, 512, 512, 512],
];
export const EFFECT = Object.freeze({ spark: [0, 1, 2], smoke: [3, 4], glow: 5 });
/** Visible part of the glow cell (centre and width), used to centre it on the flame base. */
export const GLOW_ART = Object.freeze({ cx: 232, cy: 310, width: 358 });
/** Bottom-centre of the two smoke wisps inside their cells, and their visible height. */
export const SMOKE_ART = [
  { cx: 270, bottom: 399, height: 316 },
  { cx: 243, bottom: 427, height: 396 },
];

/** Drawing scale of the flame sprite per tier in daily mode (spark has no tall flame). */
export const DAILY_FLAME_SCALE = [0, 0.29, 0.6, 0.62, 0.88, 1.04];
/** Where the flame foot sits below the brazier's top edge, as a fraction of the brazier height. */
export const BASE_FRAC = [0.42, 0.3, 0.32, 0.24, 0.22, 0.17];

/** Flame sprite scale in hourly mode: from a tiny dim flame to the "flame" tier size, driven by flameScale(). */
export const HOUR_SPRITE_MIN = 0.1;
export const HOUR_SPRITE_MAX = 0.62;
const HOUR_SCALE_LOW = 0.28;
const HOUR_SCALE_HIGH = 0.68; // FLAME_SCALE_END + FUEL_MAX_STEPS * FUEL_STEP

/** Normalised (u, v) of the six mission coals inside each brazier rectangle. */
export const COAL_SPOTS = [
  [[0.5, 0.45], [0.42, 0.58], [0.6, 0.52], [0.34, 0.5], [0.68, 0.64], [0.52, 0.72]],
  [[0.3, 0.45], [0.42, 0.38], [0.52, 0.5], [0.62, 0.4], [0.72, 0.52], [0.46, 0.62]],
  [[0.28, 0.45], [0.4, 0.36], [0.5, 0.48], [0.6, 0.38], [0.72, 0.48], [0.44, 0.6]],
  [[0.28, 0.26], [0.4, 0.2], [0.5, 0.3], [0.6, 0.2], [0.72, 0.27], [0.45, 0.36]],
  [[0.3, 0.18], [0.5, 0.14], [0.7, 0.18], [0.38, 0.45], [0.55, 0.52], [0.68, 0.42]],
  [[0.3, 0.14], [0.5, 0.11], [0.7, 0.14], [0.36, 0.55], [0.52, 0.62], [0.66, 0.52]],
];

/** Two stages: the first 48 hours (small tiers, large drawing) and the daily view (all six tiers). */
export const MODES = Object.freeze({
  hours: { k: 0.85, width: 340, ground: 290, caption: 335, height: 345 },
  days: { k: 0.58, width: 300, ground: 410, caption: 455, height: 470 },
});

export function tierIndex(tierId) {
  const index = TIERS.indexOf(tierId);
  if (index < 0) throw new Error(`unknown flame tier: ${tierId}`);
  return index;
}

/** Hourly sprite scale from the existing flameScale(hours, fuel). Clamped, monotonic. */
export function hourSpriteScale(scale) {
  const t = Math.min(Math.max((scale - HOUR_SCALE_LOW) / (HOUR_SCALE_HIGH - HOUR_SCALE_LOW), 0), 1);
  return Number((HOUR_SPRITE_MIN + t * (HOUR_SPRITE_MAX - HOUR_SPRITE_MIN)).toFixed(4));
}

/**
 * Everything the renderer needs, in viewBox units.
 * `spriteScale` null: take the tier's daily scale. `mode` is 'hours' or 'days'.
 */
export function flameLayout(tierId, { mode, spriteScale = null }) {
  const index = tierIndex(tierId);
  const m = MODES[mode];
  if (!m) throw new Error(`unknown mode: ${mode}`);
  const [, , bw, bh] = BRAZIER_RECTS[index];
  const k = m.k;
  const brazier = { x: m.width / 2 - (bw * k) / 2, y: m.ground - bh * k, w: bw * k, h: bh * k };
  const scale = spriteScale ?? DAILY_FLAME_SCALE[index];
  const baseX = m.width / 2;
  const baseY = brazier.y + BASE_FRAC[index] * brazier.h;
  const s = scale * k;
  const flame = scale > 0
    ? { x: baseX - FLAME_ANCHOR.x * s, y: baseY - FLAME_ANCHOR.y * s, w: 444 * s, h: 444 * s, scale }
    : null;
  const coals = COAL_SPOTS[index].map(([u, v]) => ({ x: brazier.x + u * brazier.w, y: brazier.y + v * brazier.h }));
  const glowScale = ((brazier.w * 1.25) / GLOW_ART.width);
  const glow = { cx: baseX, cy: baseY - 6 * k, scale: glowScale };
  const tipY = flame ? flame.y + 34 * s : baseY - 20 * k;
  return { index, mode, k, view: m, brazier, flame, coals, glow, baseX, baseY, tipY, coalRadius: Math.max(3, 9 * k) };
}

/** Frame order for the animation loop: natural order, the last frame is closest to the first. */
export function frameAt(step) {
  return FLAME_FRAMES[((step % FLAME_FRAMES.length) + FLAME_FRAMES.length) % FLAME_FRAMES.length];
}
