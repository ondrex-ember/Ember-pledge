// The painted home of the first month (docs/MRD.md 4.6f): which layers the room has on a given day, where
// the keeper stands and which part of the room the picture shows. Pure: no DOM, no storage, no clock.
// The artwork data (positions, sizes, days) is in scene-art-data.js, taken from the owner's asset pack.
//
// Rules (MRD 1.4 and 4.6e): objects only arrive, nothing is taken away; the picture says nothing about the
// body; basic care works from the first moment (every need has a place to happen on day 1).
//
// Day numbering: `visualDay` is the pack's day, = scene days + 1 (day 1 is the plain shelter, day N is there
// after N-1 completed days, see scene.js).

import {
  FIRE_AT, FIRE_WIDTH, FIRE_Z, KEEPER_ASSET_SIZES, KEEPER_AT, KEEPER_IDLE, KEEPER_NEED, KEEPER_WIDTH, KEEPER_Z, SCENE_ASSET_SIZES, SCENE_CANVAS, SCENE_ROOM, SCENE_SLOTS,
} from './scene-art-data.js';

export { SCENE_CANVAS, SCENE_ROOM, SCENE_SLOTS };

export const OBJECT_DIR = 'assets/medieval/objects/';
export const KEEPER_DIR = 'assets/medieval/keeper/';

/** Day after which the whole room is shown (the pack's last day). */
export const FULL_DAY = 31;
/** Space kept around the visible things, in master pixels. */
const MARGIN = 36;
/** The room image is 4:3; the view keeps that shape so the picture is never stretched. */
const ASPECT = SCENE_CANVAS.width / SCENE_CANVAS.height;

const whole = (value) => (Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1);

/** The variant of a slot that is valid on `day` (the newest one whose `fromDay` has come), as { asset, width, at }. */
export function slotLook(slot, day) {
  let look = { asset: slot.asset, width: slot.width, at: slot.at };
  for (const variant of slot.variants ?? []) {
    if (variant.fromDay <= day) look = { asset: variant.asset, width: variant.width, at: variant.at };
  }
  return look;
}

function heightOf(sizes, asset, width) {
  const size = sizes[asset];
  return width * (size[1] / size[0]);
}

/** Bounding box of a bottom-centre anchored picture. */
function box(at, width, height) {
  return { x0: at[0] - width / 2, y0: at[1] - height, x1: at[0] + width / 2, y1: at[1] };
}

/**
 * The objects of the room on `visualDay`, back to front. Each: { id, asset, href, x, y, width, height, z },
 * where (x, y) is the top left corner in master pixels. A slot is there from its `fromDay`; an object that has
 * been replaced for good (the cushion once the armchair stands) is no longer listed.
 */
export function objectLayers({ visualDay }) {
  const day = whole(visualDay);
  const layers = [];
  for (const slot of SCENE_SLOTS) {
    if (slot.fromDay > day) continue;
    if (slot.untilDay !== undefined && day >= slot.untilDay) continue;
    const look = slotLook(slot, day);
    const height = heightOf(SCENE_ASSET_SIZES, look.asset, look.width);
    layers.push({
      id: slot.id,
      asset: look.asset,
      href: `${OBJECT_DIR}${look.asset}.webp`,
      x: look.at[0] - look.width / 2,
      y: look.at[1] - height,
      width: look.width,
      height,
      z: slot.z,
    });
  }
  return layers.sort((a, b) => a.z - b.z || a.id.localeCompare(b.id));
}

/** The idle pose of the keeper on `visualDay`: the clothes follow the days (linen, vest, cloak, jacket). */
export function idlePose(visualDay) {
  const day = whole(visualDay);
  let pose = null;
  for (const [from, name] of Object.entries(KEEPER_IDLE)) {
    if (Number(from) <= day) pose = name;
  }
  return pose;
}

/**
 * The keeper: standing by the fire after nothing, or where the newest done need puts him (`lastNeed`, see
 * game.js). Returns { pose, href, x, y, width, height, z }.
 */
export function keeperLayer({ visualDay, lastNeed = null }) {
  const action = lastNeed !== null && KEEPER_NEED[lastNeed] ? KEEPER_NEED[lastNeed] : null;
  const pose = action ? action.pose : idlePose(visualDay);
  const at = action ? action.at : KEEPER_AT;
  const width = action ? action.width : KEEPER_WIDTH;
  const z = action ? action.z : KEEPER_Z;
  const height = heightOf(KEEPER_ASSET_SIZES, pose, width);
  return { pose, href: `${KEEPER_DIR}${pose}.webp`, x: at[0] - width / 2, y: at[1] - height, width, height, z };
}

/**
 * Where the animated flame is drawn: the bottom centre of its brazier and the width the brazier should have
 * on this tier (the owner's fire widths). The flame itself is the existing renderer, see ui/scene-stage.js.
 */
export function fireSpot(tierId) {
  return { at: FIRE_AT, width: FIRE_WIDTH[tierId] ?? FIRE_WIDTH.spark, z: FIRE_Z };
}

// The fire reaches up about this much beyond its width (flame and glow), used for the view only.
const FIRE_REACH = 1.25;

function union(a, b) {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

/** Everything the picture can show on `day`: objects, the fire and every place the keeper may stand. */
function contentBox(day) {
  let result = null;
  const add = (rect) => {
    result = result === null ? rect : union(result, rect);
  };
  for (const layer of objectLayers({ visualDay: day })) add({ x0: layer.x, y0: layer.y, x1: layer.x + layer.width, y1: layer.y + layer.height });
  const fireWidth = Math.max(...Object.values(FIRE_WIDTH).slice(0, 3));
  add(box(FIRE_AT, fireWidth, fireWidth * FIRE_REACH));
  const places = [{ visualDay: day, lastNeed: null }, ...Object.keys(KEEPER_NEED).map((need) => ({ visualDay: day, lastNeed: need }))];
  for (const place of places) {
    const keeper = keeperLayer(place);
    add({ x0: keeper.x, y0: keeper.y, x1: keeper.x + keeper.width, y1: keeper.y + keeper.height });
  }
  return result;
}

function pad(rect, margin) {
  return { x0: rect.x0 - margin, y0: rect.y0 - margin, x1: rect.x1 + margin, y1: rect.y1 + margin };
}

function clampToCanvas(rect) {
  return {
    x0: Math.max(0, rect.x0),
    y0: Math.max(0, rect.y0),
    x1: Math.min(SCENE_CANVAS.width, rect.x1),
    y1: Math.min(SCENE_CANVAS.height, rect.y1),
  };
}

/** Widens the box to the 4:3 of the room image, around its centre, and slides it back into the picture. */
function fitAspect(rect) {
  let w = rect.x1 - rect.x0;
  let h = rect.y1 - rect.y0;
  const cx = (rect.x0 + rect.x1) / 2;
  const cy = (rect.y0 + rect.y1) / 2;
  if (w / h < ASPECT) w = h * ASPECT;
  else h = w / ASPECT;
  w = Math.min(w, SCENE_CANVAS.width);
  h = Math.min(h, SCENE_CANVAS.height);
  const x = Math.min(Math.max(cx - w / 2, 0), SCENE_CANVAS.width - w);
  const y = Math.min(Math.max(cy - h / 2, 0), SCENE_CANVAS.height - h);
  return { x, y, width: w, height: h };
}

/**
 * Which part of the room image the picture shows on `visualDay` (master pixels): { x, y, width, height }, always
 * 4:3. Day 1 is a close-up of the shelter and the fire with the keeper; the view then widens day by day towards
 * the whole room on day 31, and is never narrower than what the room holds so far (nothing is cut off, and the
 * room never zooms back in, also after a lapse, because the progress only grows).
 */
export function sceneView({ visualDay }) {
  const day = Math.min(whole(visualDay), FULL_DAY);
  const canvas = { x0: 0, y0: 0, x1: SCENE_CANVAS.width, y1: SCENE_CANVAS.height };
  const first = pad(contentBox(1), MARGIN);
  // What the room holds, accumulated over the days (a piece of furniture replaced by a smaller one never shrinks the view).
  let holds = first;
  for (let d = 2; d <= day; d += 1) holds = union(holds, pad(contentBox(d), MARGIN));
  // The widening: a straight line from the first close-up to the whole room, a little every day.
  const t = (day - 1) / (FULL_DAY - 1);
  const lerp = (a, b) => a + (b - a) * t;
  const plan = { x0: lerp(first.x0, canvas.x0), y0: lerp(first.y0, canvas.y0), x1: lerp(first.x1, canvas.x1), y1: lerp(first.y1, canvas.y1) };
  const view = fitAspect(clampToCanvas(union(holds, plan)));
  return { x: Math.round(view.x), y: Math.round(view.y), width: Math.round(view.width), height: Math.round(view.height) };
}

/** The viewBox string for `sceneView`. */
export function viewBoxOf(view) {
  return `${view.x} ${view.y} ${view.width} ${view.height}`;
}

/** Every file of the artwork that can appear on some day (for the offline cache). */
export function allArtFiles() {
  const files = new Set([SCENE_ROOM]);
  for (const asset of Object.keys(SCENE_ASSET_SIZES)) files.add(`${OBJECT_DIR}${asset}.webp`);
  for (const pose of Object.keys(KEEPER_ASSET_SIZES)) files.add(`${KEEPER_DIR}${pose}.webp`);
  return [...files].sort();
}
