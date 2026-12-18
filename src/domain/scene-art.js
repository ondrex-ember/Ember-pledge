// The painted home of the first month (docs/MRD.md 4.6f): which layers the room has on a given day, where
// the keeper sits and which part of the room the picture shows. Pure: no DOM, no storage, no clock.
// The calibration (floor geometry, footprints, slots, poses) is in scene-art-data.js.
//
// Rules (MRD 1.4 and 4.6e): objects only arrive, nothing is taken away; the picture says nothing about the
// body; basic care works from the first moment (every need has a place to happen on day 1).
//
// Floor model (build 21): the room picture is an isometric floor. Furniture is placed by its footprint on that
// floor, so it touches the floor and the walls; the drawing order of the pieces follows from their footprints
// (what stands further back is drawn first), and the keeper sits with his pelvis on the seat of his seat.
//
// Day numbering: `visualDay` is the pack's day, = scene days + 1 (day 1 is the plain shelter, day N is there
// after N-1 completed days, see scene.js).

import {
  CONTACTS, FIRE_HOUSING, FLAME_LEAN, FIRE_HOUSINGS, FIRE_WIDTH_ORIGINAL, BRAZIER_HULLS, FLAME_HULLS, EDGE_CONTACTS, WALL_AXES, FLOOR, FOOTPRINTS, SURFACES, KEEPER_ASSET_SIZES, KEEPER_IDLE, KEEPER_IDLE_STATION, KEEPER_NEED, KEEPER_POSES, KEEPER_SCALE,
  SCENE_ASSET_SIZES, SCENE_CANVAS, SCENE_ROOM, SCENE_SLOTS, SEATS,
} from './scene-art-data.js';
import { flameLayout, TIERS, HOUR_SPRITE_MAX } from './flame-art.js';

export { FLOOR, SCENE_CANVAS, SCENE_ROOM, SCENE_SLOTS };

export const OBJECT_DIR = 'assets/medieval/objects/';
export const KEEPER_DIR = 'assets/medieval/keeper/';

/** Day after which the whole room is shown (the pack's last day). */
export const FULL_DAY = 31;
/** Space kept around the visible things, in master pixels. */
const MARGIN = 36;
/** The room image is 4:3; the view keeps that shape so the picture is never stretched. */
const ASPECT = SCENE_CANVAS.width / SCENE_CANVAS.height;
/** Floor objects are drawn from this layer up (walls and flat things lie below), shadows between. */
export const FLOOR_Z = 100;
export const SHADOW_Z = 60;

const whole = (value) => (Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1);

// ---------------------------------------------------------------- floor geometry

/** Screen position (master pixels) of the floor point (s, t). */
export function project(s, t) {
  return [FLOOR.origin[0] + s - t, FLOOR.origin[1] + FLOOR.ku * s + FLOOR.kv * t];
}

/** The floor point (s, t) under the screen position (x, y): the inverse of `project`. */
export function unproject(x, y) {
  const dx = x - FLOOR.origin[0];
  const dy = y - FLOOR.origin[1];
  const k = FLOOR.ku + FLOOR.kv;
  return [(dy + FLOOR.kv * dx) / k, (dy - FLOOR.ku * dx) / k];
}

// ---------------------------------------------------------------- slots and looks

const SLOT_BY_ID = new Map(SCENE_SLOTS.map((slot) => [slot.id, slot]));

/** The variant of a slot that is valid on `day` (the newest one whose `fromDay` has come), as { asset, width }. */
export function slotLook(slot, day) {
  let look = { asset: slot.asset, width: slot.width };
  for (const variant of slot.variants ?? []) {
    if (variant.fromDay <= day) look = { asset: variant.asset, width: variant.width };
  }
  return look;
}

function imageSize(asset, width) {
  const size = SCENE_ASSET_SIZES[asset];
  return { scale: width / size[0], height: width * (size[1] / size[0]) };
}

/** A mirrored existing sprite follows the other wall; swap the footprint axes, not just its picture. */
function localFoot(slot, look) {
  const f = FOOTPRINTS[look.asset];
  return slot.flip ? { c: [SCENE_ASSET_SIZES[look.asset][0] - f.c[0], f.c[1]], ws: f.dt, dt: f.ws } : f;
}

/** Correct the visible raster edges, not just its notional footprint. Mirror first, then shear/scale about the actual contact or wall mount. */
function slope(p,q){ return (q[1]-p[1])/(q[0]-p[0]); }
export function calibration(slot, look) {
  let shear=slot.shearY ?? 0, stretch=slot.scaleY ?? 1;
  const e=EDGE_CONTACTS[look.asset];
  if(e){
    let ms=slope(e.minusS,e.front), mt=slope(e.front,e.minusT);
    if(slot.flip) [ms,mt]=[-mt,-ms];
    stretch=(FLOOR.ku+FLOOR.kv)/(ms-mt);
    shear=FLOOR.ku-stretch*ms;
  }
  if(slot.mount){
    const edge=slot.mount.edge;
    const source=slope(...edge)*(slot.flip?-1:1);
    shear=WALL_AXES[slot.mount.wall]-stretch*source;
  }
  return {shear,stretch};
}
function artMatrix(slot,rect,pivot,look){
  const [cx,cy]=pivot ?? [rect.x+rect.width/2,rect.y+rect.height/2];
  const a=slot.flip?-1:1,e=slot.flip?2*rect.x+rect.width:0;
  const {shear,stretch}=calibration(slot,look);
  return [a,shear*a,0,stretch,e,shear*(e-cx)+(1-stretch)*cy];
}
function matrixPoint(m,x,y){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
export function sourcePoint(layer,point){
  const scale=layer.width/SCENE_ASSET_SIZES[layer.asset][0];
  const m=layer.transform ? layer.transform.slice(7,-1).split(' ').map(Number):[1,0,0,1,0,0];
  return matrixPoint(m,layer.x+point[0]*scale,layer.y+point[1]*scale);
}
function transformedBounds(rect, matrix) {
  const points = [[rect.x,rect.y],[rect.x+rect.width,rect.y],[rect.x,rect.y+rect.height],[rect.x+rect.width,rect.y+rect.height]].map(p=>matrixPoint(matrix,...p));
  return {x0:Math.min(...points.map(p=>p[0])),y0:Math.min(...points.map(p=>p[1])),x1:Math.max(...points.map(p=>p[0])),y1:Math.max(...points.map(p=>p[1]))};
}

/**
 * The footprint of a floor or flat slot in the look it has: centre (sc, tc), lengths S (along s) and T (along t)
 * and the edges s0..s1, t0..t1, all in floor pixels, plus the image `scale`. A slot that `snap`s is pushed
 * against the left wall (s) and/or the right wall (t), leaving the small gap of the floor.
 */
export function footprintOf(slot, look) {
  const foot = localFoot(slot, look);
  const { scale } = imageSize(look.asset, look.width);
  const S = foot.ws * scale;
  const T = foot.dt * scale;
  let [sc, tc] = slot.at;
  if (slot.snap?.includes('left')) sc = FLOOR.gap + S / 2;
  if (slot.snap?.includes('right')) tc = FLOOR.gap + T / 2;
  if (slot.snap?.includes('front')) tc = FLOOR.size[1] - (slot.frontInset ?? FLOOR.gap) - T / 2;
  return { sc, tc, S, T, s0: sc - S / 2, s1: sc + S / 2, t0: tc - T / 2, t1: tc + T / 2, scale };
}

/** The picture rectangle (master pixels) of a floor or flat slot in a look: the image's footprint centre lands on the floor centre. */
function floorRect(slot, look) {
  const fp = footprintOf(slot, look);
  const [px, py] = project(fp.sc, fp.tc);
  const foot = localFoot(slot, look);
  const { height } = imageSize(look.asset, look.width);
  return { fp, centre: [px, py], x: px - foot.c[0] * fp.scale, y: py - foot.c[1] * fp.scale, width: look.width, height };
}

const looksOf = (slot) => [{ asset: slot.asset, width: slot.width }, ...(slot.variants ?? []).map((v) => ({ asset: v.asset, width: v.width }))];

// ---------------------------------------------------------------- tabletops

/** A point of the top face of a carrier (a floor slot in a look): (u, v) in 0..1 as in SURFACES, in master pixels. */
export function surfacePoint(parent, look, [u, v]) {
  const [left, back, , front] = SURFACES[look.asset];
  const rect = floorRect(parent, look);
  const m = artMatrix(parent, rect, rect.centre, look);
  const px = left[0] + u * (back[0] - left[0]) + v * (front[0] - left[0]);
  const py = left[1] + u * (back[1] - left[1]) + v * (front[1] - left[1]);
  return matrixPoint(m, rect.x + px * rect.fp.scale, rect.y + py * rect.fp.scale);
}

/** The usable top face of a carrier in a look, as four corners in master pixels (mirrored and calibrated like its picture). */
export function surfaceQuad(parent, look) {
  return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => surfacePoint(parent, look, [u, v]));
}

/** The outline (master pixels) of what of a small object touches the surface: an ellipse, or the corners of a flat cloth. */
export function contactOutline(asset, x, y, width, steps = 16) {
  const contact = CONTACTS[asset];
  if (contact.poly) return contact.poly.map(([cx, cy]) => [x + cx * width, y + cy * width]);
  const [cx, cy] = contact.c;
  const [rx, ry] = contact.r;
  return Array.from({ length: steps }, (_, i) => {
    const a = (2 * Math.PI * i) / steps;
    return [x + (cx + rx * Math.cos(a)) * width, y + (cy + ry * Math.sin(a)) * width];
  });
}

/** How far (master pixels) the point lies inside the convex quad: the distance to its nearest edge, negative outside. */
export function insetOf(quad, point) {
  let area = 0;
  for (let i = 0; i < 4; i += 1) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const orient = area > 0 ? 1 : -1;
  let inset = Infinity;
  for (let i = 0; i < 4; i += 1) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    const edge = Math.hypot(b[0] - a[0], b[1] - a[1]);
    inset = Math.min(inset, (orient * ((b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]))) / edge);
  }
  return inset;
}

// ---------------------------------------------------------------- drawing order

const EPSILON = 0.5;

function keeperImage(pose, anchor) {
  const info = KEEPER_POSES[pose];
  const scale = info.scale ?? KEEPER_SCALE;
  const size = KEEPER_ASSET_SIZES[pose];
  return { x: anchor[0] - info.ref[0] * scale, y: anchor[1] - info.ref[1] * scale, width: size[0] * scale, height: size[1] * scale };
}

/** The SVG transform of a pose that is mirrored and/or turned around its reference point (null when it is drawn as it is). */
function poseTransform(info, anchor) {
  const [ax, ay] = anchor.map((value) => Number(value.toFixed(1)));
  const parts = [];
  if (info.rotate) parts.push(`rotate(${info.rotate} ${ax} ${ay})`);
  if (info.flip) parts.push(`translate(${ax} ${ay}) scale(-1 1) translate(${-ax} ${-ay})`);
  return parts.length > 0 ? parts.join(' ') : null;
}

/** The nodes of the drawing order: every floor slot (all its looks together), the fire and the places the keeper stands. */
function orderNodes() {
  const nodes = [];
  for (const slot of SCENE_SLOTS) {
    if (slot.kind !== 'floor') continue;
    let node = null;
    for (const look of looksOf(slot)) {
      const rect = floorRect(slot, look);
      const part = { s0: rect.fp.s0, s1: rect.fp.s1, t0: rect.fp.t0, t1: rect.fp.t1, ...transformedBounds(rect,artMatrix(slot,rect,rect.centre,look)) };
      node = node === null
        ? part
        : { s0: Math.min(node.s0, part.s0), s1: Math.max(node.s1, part.s1), t0: Math.min(node.t0, part.t0), t1: Math.max(node.t1, part.t1), x0: Math.min(node.x0, part.x0), y0: Math.min(node.y0, part.y0), x1: Math.max(node.x1, part.x1), y1: Math.max(node.y1, part.y1) };
    }
    nodes.push({ id: slot.id, ...node });
  }
  for (const [need, place] of Object.entries(KEEPER_NEED)) {
    if (!place.stand) continue;
    const [s, t] = place.stand;
    const image = keeperImage(place.pose, project(s, t));
    nodes.push({ id: `keeper:${need}`, s0: s - 14, s1: s + 14, t0: t - 14, t1: t + 14, x0: image.x, y0: image.y, x1: image.x + image.width, y1: image.y + image.height });
  }
  return nodes;
}

/** `a` is further from the viewer than `b` (the viewer is at the large s and t): `a` lies wholly on the smaller side of `b` along s or t. */
const isBehind = (a, b) => a.s1 <= b.s0 + EPSILON || a.t1 <= b.t0 + EPSILON;
const overlapOnScreen = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Back-to-front order of the nodes (a painter's order): where two pieces overlap on the screen, the one that lies
 * on the smaller side of the other along s or t goes first; otherwise the nearer to the back corner goes first.
 */
function depthOrder(nodes) {
  const key = (node) => node.s0 + node.s1 + node.t0 + node.t1;
  const before = new Map(nodes.map((node) => [node.id, new Set()]));
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      if (!overlapOnScreen(a, b)) continue;
      const ab = isBehind(a, b);
      const ba = isBehind(b, a);
      if (ab && !ba) before.get(b.id).add(a.id);
      else if (ba && !ab) before.get(a.id).add(b.id);
    }
  }
  const left = [...nodes].sort((a, b) => key(a) - key(b) || a.id.localeCompare(b.id));
  const order = [];
  while (left.length > 0) {
    let index = left.findIndex((node) => [...before.get(node.id)].every((id) => order.includes(id)));
    if (index < 0) index = 0;
    order.push(left.splice(index, 1)[0].id);
  }
  return order.map((id) => id);
}

const DEPTH = new Map(depthOrder(orderNodes()).map((id, rank) => [id, FLOOR_Z + 2 * rank]));

/** The layer of a floor slot, of the fire (`fire`) or of a standing keeper (`keeper:<need>`) in the drawing order. */
export function depthOf(id) {
  return id === 'fire' ? DEPTH.get(FIRE_HOUSING.slot) + 1 : DEPTH.get(id);
}

/** The order of the pieces that have a place in the drawing order, back to front. */
export function drawingOrder() {
  return [...DEPTH.keys()];
}

// A child is drawn just above its parent, in the order of the pack's layers.
const CHILD_Z = new Map();
for (const parent of SCENE_SLOTS) {
  const children = SCENE_SLOTS.filter((slot) => slot.kind === 'child' && slot.on === parent.id).sort((a, b) => a.z - b.z);
  children.forEach((child, index) => CHILD_Z.set(child.id, DEPTH.get(parent.id) + 0.1 * (index + 1)));
}

// ---------------------------------------------------------------- objects

function parentOf(slot, day) {
  const parent = SLOT_BY_ID.get(slot.on);
  const look = slotLook(parent, day);
  return { parent, look, rect: floorRect(parent, look) };
}

/**
 * The objects of the room on `visualDay`, back to front. Each: { id, kind, asset, href, x, y, width, height, z },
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
    const { height } = imageSize(look.asset, look.width);
    let x;
    let y;
    let z;
    let pivot;
    if (slot.kind === 'floor' || slot.kind === 'flat') {
      const rect = floorRect(slot, look);
      ({ x, y } = rect);
      pivot = rect.centre;
      z = slot.kind === 'floor' ? DEPTH.get(slot.id) : slot.z;
    } else if (slot.kind === 'child') {
      const { parent, look: parentLook, rect } = parentOf(slot, day);
      if (slot.surface) {
        // Placed by its contact: the centre of what touches the tabletop lands on the point (u, v) of the top face.
        const point = surfacePoint(parent, parentLook, slot.surface);
        const contact = CONTACTS[look.asset];
        x = point[0] - contact.c[0] * look.width;
        y = point[1] - contact.c[1] * look.width;
        z = CHILD_Z.get(slot.id);
        const box = { x, y, width: look.width, height };
        layers.push({ id: slot.id, kind: slot.kind, asset: look.asset, href: `${OBJECT_DIR}${look.asset}.webp`, ...box, z, transform: null, bounds: { x0: x, y0: y, x1: x + look.width, y1: y + height } });
        continue;
      }
      const rel = slot.relFor?.[parentLook.asset] ?? slot.rel;
      const anchor=slot.atSource?matrixPoint(artMatrix(parent,rect,rect.centre,parentLook),rect.x+slot.atSource[0]*rect.fp.scale,rect.y+slot.atSource[1]*rect.fp.scale):[rect.centre[0]+rel[0],rect.centre[1]+rel[1]];
      x=anchor[0]-look.width/2;
      y=anchor[1]-height;
      z = CHILD_Z.get(slot.id);
    } else if(slot.onWall){
      const parent=layers.find(l=>l.id===slot.onWall);
      const anchor=sourcePoint(parent,slot.atSource);
      x=anchor[0]-look.width/2;
      y=anchor[1]-(slot.align==='top'?0:height);
      z=slot.z;
    } else if (slot.mount){
      const {wall,along,height:mountHeight,ref}=slot.mount;
      const anchor=wall==='left'?project(0,along):project(along,0);
      anchor[1]-=mountHeight;
      const k=look.width/SCENE_ASSET_SIZES[look.asset][0];
      x=anchor[0]-(slot.flip?SCENE_ASSET_SIZES[look.asset][0]-ref[0]:ref[0])*k;
      y=anchor[1]-ref[1]*k;
      pivot=anchor;
      z=slot.z;
    } else {
      x = slot.at[0] - look.width / 2;
      y = slot.at[1] - height;
      z = slot.z;
    }
    const box = {x, y, width:look.width, height};
    const matrix = artMatrix(slot, box, pivot, look);
    const transform = slot.flip || slot.shearY || slot.scaleY || slot.mount || EDGE_CONTACTS[look.asset] ? `matrix(${matrix.join(' ')})` : null;
    layers.push({ id: slot.id, kind: slot.kind, asset: look.asset, href: `${OBJECT_DIR}${look.asset}.webp`, ...box, z, transform, bounds: transformedBounds(box,matrix) });
  }
  return layers.sort((a, b) => a.z - b.z || a.id.localeCompare(b.id));
}

/**
 * The soft contact shadows on the floor on `visualDay`: ellipses in floor coordinates { id, s, t, rs, rt }, one
 * under every piece that stands on the floor, the keeper standing on it and what stands on the floor by itself.
 */
export function shadowLayers({ visualDay, lastNeed = null }) {
  const day = whole(visualDay);
  const shadows = [];
  const GROW = 10;
  for (const slot of SCENE_SLOTS) {
    if (slot.fromDay > day) continue;
    if (slot.untilDay !== undefined && day >= slot.untilDay) continue;
    const look = slotLook(slot, day);
    if (slot.kind === 'floor') {
      const fp = footprintOf(slot, look);
      shadows.push({ id: slot.id, s: fp.sc, t: fp.tc, rs: fp.S / 2 + GROW, rt: fp.T / 2 + GROW });
    } else if (slot.kind === 'child' && slot.onFloor) {
      const { rect } = parentOf(slot, day);
      const [s, t] = unproject(rect.centre[0] + slot.rel[0], rect.centre[1] + slot.rel[1]);
      shadows.push({ id: slot.id, s, t, rs: 13, rt: 13 });
    }
  }
  const keeper = keeperLayer({ visualDay: day, lastNeed });
  if (keeper.stand) shadows.push({ id: 'keeper', s: keeper.stand[0], t: keeper.stand[1], rs: 17, rt: 17 });
  return shadows;
}

// ---------------------------------------------------------------- the keeper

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
 * The keeper: sitting on the bench (the armchair from day 27) after nothing, or where the newest done need puts
 * him (`lastNeed`, see game.js). His pelvis rests on the seat of the piece he sits on; a standing keeper stands on
 * a floor point. Returns { pose, href, x, y, width, height, z, seat, stand, transform }.
 */
export function keeperLayer({ visualDay, lastNeed = null }) {
  const day = whole(visualDay);
  const place = lastNeed !== null && Object.hasOwn(KEEPER_NEED, lastNeed) ? KEEPER_NEED[lastNeed] : null;
  const pose = place ? place.pose : idlePose(day);
  const station = place ?? KEEPER_IDLE_STATION;
  let anchor;
  let z;
  let seat = null;
  let stand = null;
  if (station.stand) {
    stand = station.stand;
    anchor = project(stand[0], stand[1]);
    z = DEPTH.get(`keeper:${lastNeed}`);
  } else {
    const slot = SLOT_BY_ID.get(station.on);
    const look = slotLook(slot, day);
    const rect = floorRect(slot, look);
    const offset = SEATS[look.asset];
    anchor = [rect.centre[0] + (slot.flip ? -offset[0] : offset[0]) * rect.fp.scale, rect.centre[1] + offset[1] * rect.fp.scale];
    z = DEPTH.get(slot.id) + 1;
    seat = slot.id;
  }
  const image = keeperImage(pose, anchor);
  return { pose, href: `${KEEPER_DIR}${pose}.webp`, ...image, z, seat, stand, transform: poseTransform(KEEPER_POSES[pose], anchor) };
}

/**
 * Where the animated flame is drawn: the bottom centre of its brazier and the width the brazier should have
 * on this tier (the owner's fire widths). The flame itself is the existing renderer, see ui/scene-stage.js.
 */
// The fire core is fitted from measured alpha envelopes (entire brazier and all eight frames, not a width-only test), after the lean of the flame towards the flue (FLAME_LEAN).
export function fireCoreVectors(tierId,mode='days'){
  const tier=TIERS.includes(tierId)?tierId:'spark';
  const l=flameLayout(tier,{mode,spriteScale:mode==='hours'?HOUR_SPRITE_MAX:null});
  const foot=[l.view.width/2,l.view.ground+2], result=[];
  const append=(rect,points)=>{for(const [u,v] of points){const dy=(rect.y+v*rect.h-foot[1])/l.brazier.w;result.push([(rect.x+u*rect.w-foot[0])/l.brazier.w-FLAME_LEAN*dy,dy]);}};
  append(l.brazier,BRAZIER_HULLS[l.index]);
  if(l.flame)for(const hull of FLAME_HULLS)append(l.flame,hull);
  return result;
}
function fitCoreWidth(at,polygon,vectors,desired){
  let limit=desired;
  // Clockwise on screen. Every vector must be on the inside of each edge, with a 1px clearance.
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dy=b[1]-a[1];
    const clearance=dx*(at[1]-a[1])-dy*(at[0]-a[0])-Math.hypot(dx,dy);
    for(const v of vectors){
      const cross=dx*v[1]-dy*v[0];
      if(cross<0)limit=Math.min(limit,clearance/-cross);
    }
  }
  return Math.max(0,limit);
}
export function fireSpot(tierId,visualDay=1,mode='days'){
  const slot=SLOT_BY_ID.get(FIRE_HOUSING.slot),look=slotLook(slot,whole(visualDay));
  const rect=floorRect(slot,look),m=artMatrix(slot,rect,rect.centre,look);
  const h=FIRE_HOUSINGS[look.asset],toStage=([x,y])=>matrixPoint(m,rect.x+x*rect.fp.scale,rect.y+y*rect.fp.scale);
  const aperture=h.aperture.map(toStage),at=toStage(h.foot);
  const core=fireCoreVectors(tierId,mode),desired=(FIRE_WIDTH_ORIGINAL[tierId]??FIRE_WIDTH_ORIGINAL.spark)*h.fitScale;
  return {at,width:fitCoreWidth(at,aperture,core,desired),z:depthOf('fire'),aperture,housing:look.asset};
}

// ---------------------------------------------------------------- the view

function union(a, b) {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

/** Everything the picture can show on `day`: objects, the fire and every place the keeper may be. */
function contentBox(day) {
  let result = null;
  const add = (rect) => {
    result = result === null ? rect : union(result, rect);
  };
  for (const layer of objectLayers({ visualDay: day })) add(layer.bounds);
  // The clipped fire is fully inside its housing, already included in the box.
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
