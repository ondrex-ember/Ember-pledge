// The keeper of the fire: an abstract silhouette (no face, no gender, no age) that sits at the
// left of the fire and faces it. Pure data and placement, no DOM. Three poses (GAME_DESIGN.md 4):
// 'sit' (default), 'refresh' (after water or food: a cup raised) and 'rest' (after breathing or
// rest: leaning back under a blanket). Drawn in a 64 x 64 box, feet on y = 64, facing right.

export const KEEPER_BOX = Object.freeze({ w: 64, h: 64 });

const SEATED_BODY =
  'M15 25 C19 20 30 20 33 26 L36 37 L46 41 C50 43 49 48 45 48 L42 48 L42 58 L50 58 C53 58 53 64 50 64 L10 64 C6 64 6 58 10 56 C9 44 10 33 15 25 Z';

export const KEEPER_POSES = Object.freeze({
  sit: Object.freeze({ head: { cx: 24, cy: 14, r: 8 }, body: SEATED_BODY, arm: null, cup: null, blanket: null, lean: 0 }),
  refresh: Object.freeze({
    head: { cx: 26, cy: 13, r: 8 },
    body: SEATED_BODY,
    arm: 'M31 28 C37 29 42 24 44 17',
    cup: { x: 41, y: 9, w: 8, h: 9, r: 2 },
    blanket: null,
    lean: 0,
  }),
  rest: Object.freeze({
    head: { cx: 22, cy: 15, r: 8 },
    body: SEATED_BODY,
    arm: null,
    cup: null,
    blanket: 'M18 47 C28 41 46 44 56 55 L56 63 C56 64 55 64 54 64 L16 64 C14 64 14 62 15 60 Z',
    lean: -12,
  }),
});

/**
 * Where the keeper stands in an avatar view: bottom-left, feet on the ground line, a little
 * in front of the brazier. `s` is the scale of the 64-unit box.
 */
export function keeperPlacement(view) {
  const s = view.k * 1.6;
  const h = KEEPER_BOX.h * s;
  return { x: 2, y: view.ground + 6 - h, s };
}
