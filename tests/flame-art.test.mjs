import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATLAS, BRAZIER_RECTS, COAL_SPOTS, DAILY_FLAME_SCALE, EFFECT_RECTS, FLAME_FRAMES, HOUR_SPRITE_MAX, HOUR_SPRITE_MIN, MODES, TIERS, flameLayout, frameAt, hourSpriteScale } from '../src/domain/flame-art.js';
import { flameScale } from '../src/domain/body-hours.js';

const atlas = JSON.parse(readFileSync(new URL('../assets/atlas.json', import.meta.url), 'utf8'));

test('constants mirror assets/atlas.json', () => {
  assert.deepEqual(BRAZIER_RECTS, atlas.brazierRects);
  assert.deepEqual(FLAME_FRAMES, atlas.flameFrames);
  assert.deepEqual(EFFECT_RECTS, atlas.effectsRects);
});

test('every rectangle lies inside its atlas', () => {
  const inside = (rect, a) => rect[0] >= 0 && rect[1] >= 0 && rect[0] + rect[2] <= a.width && rect[1] + rect[3] <= a.height;
  for (const r of BRAZIER_RECTS) assert.ok(inside(r, ATLAS.brazier), String(r));
  for (const r of FLAME_FRAMES) assert.ok(inside(r, ATLAS.flame), String(r));
  for (const r of EFFECT_RECTS) assert.ok(inside(r, ATLAS.effects), String(r));
});

test('six tiers, six coals each, all coals inside their brazier', () => {
  assert.equal(TIERS.length, 6);
  for (const [i, tier] of TIERS.entries()) {
    const l = flameLayout(tier, { mode: 'days' });
    assert.equal(l.coals.length, 6);
    for (const c of l.coals) {
      assert.ok(c.x > l.brazier.x && c.x < l.brazier.x + l.brazier.w, `${tier} x`);
      assert.ok(c.y > l.brazier.y && c.y < l.brazier.y + l.brazier.h, `${tier} y`);
    }
    assert.equal(COAL_SPOTS[i].length, 6);
  }
});

test('daily layouts fit the viewBox and the flame grows with the tier', () => {
  let previous = 0;
  for (const tier of TIERS) {
    const l = flameLayout(tier, { mode: 'days' });
    const m = MODES.days;
    assert.ok(l.brazier.x >= 0 && l.brazier.x + l.brazier.w <= m.width, `${tier} width`);
    assert.ok(l.brazier.y + l.brazier.h <= m.ground + 0.01);
    if (l.flame) assert.ok(l.tipY >= 0 && l.flame.x + (105 / 444) * l.flame.w >= 0 && l.flame.x + (344 / 444) * l.flame.w <= m.width, `${tier} visible flame inside`);
    const size = l.flame ? l.flame.h : 0;
    assert.ok(size >= previous, `${tier} not smaller than the previous tier`);
    previous = size;
  }
  assert.equal(flameLayout('spark', { mode: 'days' }).flame, null);
});

test('hourly layouts fit the viewBox for the whole 48 hours and every fuel level', () => {
  const tiers = [[0, 'spark'], [5, 'spark'], [6, 'ember'], [35, 'ember'], [36, 'flame'], [48, 'flame']];
  for (const [hours, tier] of tiers) {
    for (const fuel of [0, 6]) {
      const l = flameLayout(tier, { mode: 'hours', spriteScale: hourSpriteScale(flameScale(hours, fuel)) });
      assert.ok(l.tipY >= 0, `${hours} h fuel ${fuel}: tip ${l.tipY}`);
      assert.ok(l.flame.x + (105 / 444) * l.flame.w >= 0 && l.flame.x + (344 / 444) * l.flame.w <= MODES.hours.width);
    }
  }
});

test('hour sprite scale is clamped and never decreases with hours or fuel', () => {
  assert.equal(hourSpriteScale(-5), HOUR_SPRITE_MIN);
  assert.equal(hourSpriteScale(5), HOUR_SPRITE_MAX);
  let last = 0;
  for (let h = 0; h <= 48; h += 0.5) {
    const s = hourSpriteScale(flameScale(h, 0));
    assert.ok(s >= last);
    last = s;
  }
  assert.ok(hourSpriteScale(flameScale(20, 6)) > hourSpriteScale(flameScale(20, 0)));
  assert.equal(DAILY_FLAME_SCALE.length, 6);
});

test('frames loop and unknown tier or mode throws', () => {
  assert.deepEqual(frameAt(0), frameAt(8));
  assert.deepEqual(frameAt(-1), FLAME_FRAMES[7]);
  assert.throws(() => flameLayout('nope', { mode: 'days' }));
  assert.throws(() => flameLayout('spark', { mode: 'nope' }));
});
