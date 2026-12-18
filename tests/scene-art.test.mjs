// The painted home (MRD 4.6f): which layers the room has on which day, that everything stands on the floor and
// against the walls (floor model, build 21), where the keeper sits, which part of the room the picture shows,
// and that every file the picture needs is there and cached for offline use.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cs } from '../src/i18n/cs.js';
import { NEEDS } from '../src/domain/game.js';
import { SCENE_ITEMS } from '../src/domain/scene.js';
import {
  CONTACTS, DOOR_POSTS, FIRE_HOUSING, FIRE_HOUSINGS, EDGE_CONTACTS, WALL_AXES, FIRE_WIDTH, FIRE_WIDTH_ORIGINAL, FLOOR, FOOTPRINTS, KEEPER_ASSET_SIZES, KEEPER_NEED, KEEPER_POSES, KEEPER_SCALE, SCENE_ASSET_SIZES, SEATS, SURFACES,
} from '../src/domain/scene-art-data.js';
import {
  FULL_DAY, SCENE_CANVAS, SCENE_SLOTS, allArtFiles, contactOutline, insetOf, surfaceQuad, sourcePoint, fireCoreVectors, depthOf, drawingOrder, fireSpot, footprintOf, idlePose, keeperLayer, objectLayers, project, sceneView,
  shadowLayers, slotLook, unproject, viewBoxOf,
} from '../src/domain/scene-art.js';

const ids = (day) => objectLayers({ visualDay: day }).map((layer) => layer.id);
const signature = (day) => objectLayers({ visualDay: day }).map((layer) => `${layer.id}:${layer.asset}`).sort();
const floorSlots = SCENE_SLOTS.filter((slot) => slot.kind === 'floor');
const looksOf = (slot) => [{ asset: slot.asset, width: slot.width }, ...(slot.variants ?? []).map((variant) => ({ asset: variant.asset, width: variant.width }))];
const rectOf = (layer) => ({ x0: layer.x, y0: layer.y, x1: layer.x + layer.width, y1: layer.y + layer.height });
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const overlapArea = (a, b) => Math.max(0, Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0)) * Math.max(0, Math.min(a.t1, b.t1) - Math.max(a.t0, b.t0));

/** Width and height of a WebP file from its header (lossy, lossless and extended). */
function webpSize(path) {
  const b = readFileSync(path);
  assert.equal(b.toString('ascii', 0, 4), 'RIFF', path);
  assert.equal(b.toString('ascii', 8, 12), 'WEBP', path);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test('day 1 is the plain shelter with everything basic care needs', () => {
  assert.deepEqual(ids(1).sort(), ['bed', 'bench', 'dining_stool', 'dining_table', 'door_mat', 'fireplace', 'food_bowl', 'food_bread', 'water_cup', 'water_station']);
  assert.equal(signature(1).includes('bench:bench_plain'), true);
});

test('objects arrive by day and variants replace their base (bench, bed, table, armchair)', () => {
  assert.ok(signature(2).includes('bench:bench_blanket'), 'day 2: the woollen blanket on the bench');
  assert.equal(ids(2).length, ids(1).length, 'the blanket is a variant, not a new slot');
  assert.ok(ids(3).includes('cushion'));
  assert.ok(signature(6).includes('bed:straw_bed') && signature(7).includes('bed:bed'), 'day 7: the wooden bed');
  assert.ok(signature(11).includes('dining_table:table_plain') && signature(12).includes('dining_table:table'), 'day 12: the dining table');
  assert.ok(signature(26).includes('bench:bench_blanket') && signature(27).includes('bench:armchair'), 'day 27: the armchair');
  assert.ok(ids(26).includes('cushion') && !ids(27).includes('cushion'), 'the armchair has its own cushion');
  assert.ok(!ids(29).includes('hearth_base') && ids(30).includes('hearth_base'), 'day 30: the stone hearth platform');
});

test('nothing in the room disappears as the days pass (only the cushion, which the armchair replaces)', () => {
  for (let day = 1; day < FULL_DAY; day += 1) {
    const now = new Set(ids(day + 1));
    for (const id of ids(day)) {
      if (id === 'cushion' && day + 1 >= 27) continue;
      assert.ok(now.has(id), `${id} is still there on day ${day + 1}`);
    }
  }
  assert.equal(ids(FULL_DAY).length, SCENE_SLOTS.length - 1, 'on day 31 every slot but the cushion is there');
  assert.deepEqual(ids(400), ids(FULL_DAY), 'later days add nothing');
});

test('every day of the catalogue changes the picture, but the fire\'s own day (31), which the flame tier shows', () => {
  for (const entry of SCENE_ITEMS) {
    if (entry.day === 31) continue;
    const changed = signature(entry.day).join() !== signature(entry.day - 1).join() || idlePose(entry.day) !== idlePose(entry.day - 1);
    assert.ok(changed, `day ${entry.day} (${entry.id}) is visible`);
  }
});

test('layers are drawn back to front and bad days are read as day 1', () => {
  for (const day of [1, 8, 31]) {
    const z = objectLayers({ visualDay: day }).map((layer) => layer.z);
    assert.deepEqual(z, [...z].sort((a, b) => a - b), `day ${day}`);
  }
  for (const day of [undefined, null, NaN, 0, -2, 'x']) assert.deepEqual(ids(day), ids(1), String(day));
});

test('the floor projection and its inverse agree', () => {
  for (const [s, t] of [[0, 0], [100, 40], [680, 785], [250.5, 611.25]]) {
    const [x, y] = project(s, t);
    const [s2, t2] = unproject(x, y);
    assert.ok(Math.abs(s2 - s) < 1e-9 && Math.abs(t2 - t) < 1e-9, `${s},${t}`);
  }
  assert.deepEqual(project(0, 0), [...FLOOR.origin], 'the back corner of the room');
});

test('a layer keeps the proportions of its image, and a floor piece stands with its footprint centre on its floor point', () => {
  for (const layer of objectLayers({ visualDay: FULL_DAY })) {
    const size = SCENE_ASSET_SIZES[layer.asset];
    assert.equal(Math.round((layer.height / layer.width) * 1000), Math.round((size[1] / size[0]) * 1000), layer.id);
  }
  const layer = objectLayers({ visualDay: 1 }).find((entry) => entry.id === 'bench');
  const slot = SCENE_SLOTS.find((entry) => entry.id === 'bench');
  const look = slotLook(slot, 1);
  assert.equal(look.asset, 'bench_plain');
  const fp = footprintOf(slot, look);
  const [x, y] = project(fp.sc, fp.tc);
  const foot = FOOTPRINTS.bench_plain;
  assert.ok(Math.abs(layer.x + foot.c[0] * fp.scale - x) < 1e-6 && Math.abs(layer.y + foot.c[1] * fp.scale - y) < 1e-6);
  assert.equal(slotLook(slot, 27).asset, 'armchair');
});

test('everything that stands has a footprint, and it lies on the floor (inside the room, in every look)', () => {
  const [width, depth] = FLOOR.size;
  for (const slot of SCENE_SLOTS.filter((entry) => entry.kind === 'floor' || entry.kind === 'flat')) {
    for (const look of looksOf(slot)) {
      assert.ok(FOOTPRINTS[look.asset], `${look.asset} has a footprint`);
      const fp = footprintOf(slot, look);
      assert.ok(fp.s0 >= 0 && fp.t0 >= 0, `${slot.id} (${look.asset}) is not inside a wall: s0 ${fp.s0.toFixed(1)}, t0 ${fp.t0.toFixed(1)}`);
      assert.ok(fp.s1 <= width && fp.t1 <= depth, `${slot.id} (${look.asset}) is not over the edge: s1 ${fp.s1.toFixed(1)}, t1 ${fp.t1.toFixed(1)}`);
    }
  }
});

test('what is set against a wall touches it (the small gap), whatever its look', () => {
  for (const slot of floorSlots.filter((entry) => entry.snap)) {
    for (const look of looksOf(slot)) {
      const fp = footprintOf(slot, look);
      if (slot.snap.includes('left')) assert.ok(Math.abs(fp.s0 - FLOOR.gap) < 1e-9, `${slot.id} touches the left wall`);
      if (slot.snap.includes('right')) assert.ok(Math.abs(fp.t0 - FLOOR.gap) < 1e-9, `${slot.id} touches the right wall`);
      if (slot.snap.includes('front')) assert.ok(Math.abs(fp.t1-(FLOOR.size[1]-slot.frontInset))<1e-9, 'along the south cutaway edge, inside its floor');
    }
  }
  const touching = floorSlots.filter((entry) => entry.snap).map((entry) => entry.id).sort();
  assert.deepEqual(touching, ['bed', 'bookcase', 'chest', 'dining_table', 'fireplace', 'firewood', 'storage_shelf', 'water_station', 'writing_desk']);
});

test('no two things on the floor overlap (in any look), nor the fire or the place where the keeper stands', () => {
  const pieces = [];
  for (const slot of floorSlots) for (const look of looksOf(slot)) pieces.push({ id: `${slot.id}/${look.asset}`, slot: slot.id, ...footprintOf(slot, look) });
  for (let i = 0; i < pieces.length; i += 1) {
    for (let j = i + 1; j < pieces.length; j += 1) {
      if (pieces[i].slot === pieces[j].slot) continue;
      assert.ok(overlapArea(pieces[i], pieces[j]) < 1, `${pieces[i].id} and ${pieces[j].id} do not overlap`);
    }
  }
  // The brazier is intentionally inside its fireplace. It may overlap only this housing.
  const [fs, ft] = unproject(...fireSpot('beacon').at);
  const fire = { s0: fs - 12, s1: fs + 12, t0: ft - 12, t1: ft + 12 };
  for (const piece of pieces.filter(p=>p.slot!=='fireplace')) assert.ok(overlapArea(piece, fire) < 1, `${piece.id} is not in the fire`);
  const housing = pieces.find(p=>p.slot==='fireplace');
  assert.ok(fs>=housing.s0 && fs<=housing.s1 && ft>=housing.t0 && ft<=housing.t1, 'fire foot inside masonry footprint');
  for (const place of Object.values(KEEPER_NEED).filter((entry) => entry.stand)) {
    const [s, t] = place.stand;
    const spot = { s0: s - 14, s1: s + 14, t0: t - 14, t1: t + 14 };
    assert.ok(s >= 0 && t >= 0 && s <= FLOOR.size[0] && t <= FLOOR.size[1], 'the standing keeper is in the room');
    for (const piece of pieces) assert.ok(overlapArea(piece, spot) < 1, `${piece.id} is not where the keeper stands`);
    assert.ok(overlapArea(fire, spot) < 1);
  }
});

test('nothing that stands on the floor is drawn over the door posts (they are part of the room picture and stand in front)', () => {
  for (const day of [1, 8, 12, 20, 31]) {
    const layers = objectLayers({ visualDay: day }).filter((layer) => layer.kind === 'floor' || layer.kind === 'child');
    for (const post of DOOR_POSTS) {
      const rect = { x0: post[0], y0: post[1], x1: post[2], y1: post[3] };
      for (const layer of layers) assert.ok(!overlap(rectOf(layer), rect), `day ${day}: ${layer.id} is clear of the door posts`);
      for (const need of [null, ...NEEDS]) assert.ok(!overlap(rectOf(keeperLayer({ visualDay: day, lastNeed: need })), rect), `day ${day}: keeper (${need}) is clear of the door posts`);
    }
  }
});

test('the drawing order follows the floor: what lies further back (smaller s or t) is drawn first', () => {
  const pieces = floorSlots.map((slot) => {
    const parts = looksOf(slot).map((look) => {
      const fp = footprintOf(slot, look);
      const [x,y] = project(fp.sc,fp.tc);
      const foot = FOOTPRINTS[look.asset];
      const size = SCENE_ASSET_SIZES[look.asset];
      const left = x - (slot.flip ? size[0]-foot.c[0]:foot.c[0])*fp.scale;
      const top = y-foot.c[1]*fp.scale;
      return {fp, rect:{x0:left,y0:top,x1:left+look.width,y1:top+look.width*size[1]/size[0]}};
    });
    return {id:slot.id,parts};
  });
  let checked = 0;
  for (const a of pieces) {
    for (const b of pieces) {
      if (a.id === b.id) continue;
      for (const pa of a.parts) {
        for (const pb of b.parts) {
          if (!overlap(pa.rect, pb.rect)) continue;
          const aBehind = pa.fp.s1 <= pb.fp.s0 + 0.5 || pa.fp.t1 <= pb.fp.t0 + 0.5;
          const bBehind = pb.fp.s1 <= pa.fp.s0 + 0.5 || pb.fp.t1 <= pa.fp.t0 + 0.5;
          if (aBehind && !bBehind) {
            assert.ok(depthOf(a.id) < depthOf(b.id), `${a.id} is behind ${b.id}`);
            checked += 1;
          }
        }
      }
    }
  }
  assert.ok(checked >= 10, `checked ${checked} pairs`);
  const order = drawingOrder();
  assert.deepEqual(order.map((id) => depthOf(id)), [...order.map((id) => depthOf(id))].sort((a, b) => a - b));
  assert.ok(depthOf('fire') > depthOf('bed') && depthOf('fire') > depthOf('desk_stool'), 'the fire stands in front of what is further back');
});

test('layers lie in bands: the room, the walls, flat things, shadows, then what stands, children just above their parent', () => {
  for (const layer of objectLayers({ visualDay: FULL_DAY })) {
    if (layer.kind === 'wall') assert.ok(layer.z > 0 && layer.z < 50, layer.id);
    if (layer.kind === 'flat') assert.ok(layer.z >= 50 && layer.z < 60, layer.id);
    if (layer.kind === 'floor') assert.ok(layer.z >= 100, layer.id);
  }
  for (const child of SCENE_SLOTS.filter((slot) => slot.kind === 'child')) {
    const z = objectLayers({ visualDay: FULL_DAY }).find((layer) => layer.id === child.id)?.z;
    const parent = depthOf(child.on);
    if (z === undefined) continue;
    assert.ok(z > parent && z < parent + 1, `${child.id} is just above ${child.on}`);
    const first = Math.min(child.fromDay, ...SCENE_SLOTS.filter((slot) => slot.id === child.on).map((slot) => slot.fromDay));
    assert.equal(first, SCENE_SLOTS.find((slot) => slot.id === child.on).fromDay, `${child.on} is there before ${child.id}`);
  }
});

test('the keeper\'s clothes follow the days; a done need puts him at its place', () => {
  assert.equal(idlePose(1), 'sit_linen');
  assert.equal(idlePose(10), 'sit_linen');
  assert.equal(idlePose(11), 'sit_vest');
  assert.equal(idlePose(20), 'sit_cloak');
  assert.equal(idlePose(25), 'sit_jacket');
  assert.equal(idlePose(31), 'sit_jacket');
  assert.equal(keeperLayer({ visualDay: 1 }).pose, 'sit_linen');
  assert.deepEqual(Object.keys(KEEPER_NEED).sort(), [...NEEDS].sort(), 'every need has a place from day 1');
  const poses = { water: 'drink', food: 'eat', breath: 'breathe', rest: 'sleep', connection: 'offer_mug' };
  for (const need of NEEDS) assert.equal(keeperLayer({ visualDay: 1, lastNeed: need }).pose, poses[need], need);
  assert.equal(keeperLayer({ visualDay: 12, lastNeed: 'nonsense' }).pose, 'sit_vest', 'an unknown need is read as none');
  assert.equal(keeperLayer({ visualDay: 12, lastNeed: 'toString' }).pose, 'sit_vest', 'a name of Object is no need either');
});

test('the keeper sits ON something: on the bench (the armchair from day 27), the stool, or lies in the bed', () => {
  assert.equal(keeperLayer({ visualDay: 1 }).seat, 'bench');
  assert.equal(keeperLayer({ visualDay: 31 }).seat, 'bench');
  assert.equal(keeperLayer({ visualDay: 1, lastNeed: 'water' }).seat, 'bench');
  assert.equal(keeperLayer({ visualDay: 1, lastNeed: 'breath' }).seat, 'bench');
  assert.equal(keeperLayer({ visualDay: 1, lastNeed: 'food' }).seat, 'dining_stool');
  assert.equal(keeperLayer({ visualDay: 1, lastNeed: 'rest' }).seat, 'bed');
  assert.equal(keeperLayer({ visualDay: 1, lastNeed: 'connection' }).seat, null);
  for (const day of [1, 2, 7, 12, 27, 31]) {
    for (const need of [null, ...NEEDS]) {
      const keeper = keeperLayer({ visualDay: day, lastNeed: need });
      if (keeper.seat === null) continue;
      assert.ok(ids(day).includes(keeper.seat), `day ${day}, ${need}: the seat ${keeper.seat} is in the room`);
      assert.equal(keeper.z, depthOf(keeper.seat) + 1, 'drawn just over what he sits on');
      // the reference point of the pose (pelvis, or the middle of the body in bed) is the seat point of the object
      const slot = SCENE_SLOTS.find((entry) => entry.id === keeper.seat);
      const look = slotLook(slot, day);
      const fp = footprintOf(slot, look);
      const [cx, cy] = project(fp.sc, fp.tc);
      const seat = SEATS[look.asset];
      const pose = KEEPER_POSES[keeper.pose];
      const scale = pose.scale ?? KEEPER_SCALE;
      assert.ok(Math.abs(keeper.x + pose.ref[0] * scale - (cx + (slot.flip ? -seat[0] : seat[0]) * fp.scale)) < 1e-6, `day ${day}, ${need}: pelvis over the seat (x)`);
      assert.ok(Math.abs(keeper.y + pose.ref[1] * scale - (cy + seat[1] * fp.scale)) < 1e-6, `day ${day}, ${need}: pelvis on the seat (y)`);
    }
  }
});

test('the keeper has the same size in every sitting pose (the clothes change, not him), and lies along the bed', () => {
  const sitting = ['sit_linen', 'sit_vest', 'sit_cloak', 'sit_jacket', 'drink', 'eat', 'breathe'];
  for (const pose of sitting) {
    const layer = keeperLayer({ visualDay: 1, lastNeed: { drink: 'water', eat: 'food', breathe: 'breath' }[pose] ?? null });
    const expected = (KEEPER_POSES[pose].scale ?? KEEPER_SCALE) * KEEPER_ASSET_SIZES[pose][0];
    if (layer.pose === pose) assert.ok(Math.abs(layer.width - expected) < 1e-6, pose);
    assert.equal(KEEPER_POSES[pose].scale, undefined, `${pose} uses the common scale`);
  }
  for (const day of [1, 11, 20, 25]) assert.ok(Math.abs(keeperLayer({ visualDay: day }).width / KEEPER_ASSET_SIZES[idlePose(day)][0] - KEEPER_SCALE) < 1e-9, `day ${day}`);
  const sleep = keeperLayer({ visualDay: 1, lastNeed: 'rest' });
  assert.match(sleep.transform, /rotate\(18 /, 'turned to lie along the right-wall bed');
  assert.ok(!sleep.transform.includes('scale(-1 1)'), 'head at the pillow on the mirrored bed');
  assert.equal(keeperLayer({ visualDay: 1 }).transform, null, 'sitting poses are drawn as they are');
});

test('a standing keeper is at his floor point, in the drawing order, and no seat is in the way', () => {
  const keeper = keeperLayer({ visualDay: 12, lastNeed: 'connection' });
  const place = KEEPER_NEED.connection;
  assert.equal(keeper.stand.join(), place.stand.join());
  const [x, y] = project(place.stand[0], place.stand[1]);
  const pose = KEEPER_POSES.offer_mug;
  const scale = pose.scale ?? KEEPER_SCALE;
  assert.ok(Math.abs(keeper.x + pose.ref[0] * scale - x) < 1e-6 && Math.abs(keeper.y + pose.ref[1] * scale - y) < 1e-6, 'his feet are on the point');
  assert.equal(keeper.z, depthOf('keeper:connection'));
  assert.ok(keeper.z > depthOf('dining_table') && keeper.z > depthOf('guest_stool'), 'in front of the table and the stool');
});

test('every piece that stands has a soft shadow on the floor, and so has a standing keeper', () => {
  for (const day of [1, 8, 20, 31]) {
    const shadows = shadowLayers({ visualDay: day });
    const standing = objectLayers({ visualDay: day }).filter((layer) => layer.kind === 'floor').map((layer) => layer.id);
    for (const id of standing) assert.ok(shadows.some((shadow) => shadow.id === id), `day ${day}: shadow of ${id}`);
    assert.ok(shadows.every((shadow) => shadow.rs > 0 && shadow.rt > 0));
    assert.equal(shadows.some((shadow) => shadow.id === 'keeper'), false, 'a seated keeper has no shadow of his own (the seat has)');
  }
  assert.equal(shadowLayers({ visualDay: 9 }).some((shadow) => shadow.id === 'water_jug'), false, 'pitcher sits on the washstand, not the floor');
  const standing = shadowLayers({ visualDay: 12, lastNeed: 'connection' }).find((shadow) => shadow.id === 'keeper');
  assert.deepEqual([standing.s, standing.t], [...KEEPER_NEED.connection.stand]);
});

test('all six tiers grow in grand fireplace; small hearth fits every tier even in impossible debug combinations',()=>{
  const tiers=Object.keys(FIRE_WIDTH_ORIGINAL);
  const widths=tiers.map(t=>fireSpot(t,14).width);
  assert.deepEqual(widths,[...widths].sort((a,b)=>a-b));
  assert.equal(new Set(tiers.map(t=>fireSpot(t,14).at.join())).size,1);
  assert.equal(fireSpot('unknown').width,fireSpot('spark').width);
  assert.equal(fireSpot('spark').z,depthOf('fire'));
  assert.equal(fireSpot('beacon',13).housing,'fireplace_masonry');
  assert.equal(fireSpot('beacon',14).housing,'fireplace_grand');
  assert.ok(fireSpot('beacon',14).width>fireSpot('beacon',13).width*1.5);
  const early=tiers.slice(0,4).map(t=>fireSpot(t,1).width);
  assert.deepEqual(early,[...early].sort((a,b)=>a-b));
});
test('the view: always 4:3 and inside the room, a close-up on day 1, the whole room on day 31', () => {
  for (let day = 1; day <= FULL_DAY + 3; day += 1) {
    const view = sceneView({ visualDay: day });
    assert.ok(Math.abs(view.width / view.height - SCENE_CANVAS.width / SCENE_CANVAS.height) < 0.01, `day ${day} is 4:3`);
    assert.ok(view.x >= 0 && view.y >= 0 && view.x + view.width <= SCENE_CANVAS.width && view.y + view.height <= SCENE_CANVAS.height, `day ${day} inside`);
  }
  assert.ok(sceneView({ visualDay: 1 }).width < SCENE_CANVAS.width, 'day 1 is a close-up that also fits the chimney');
  assert.deepEqual(sceneView({ visualDay: FULL_DAY }), { x: 0, y: 0, width: SCENE_CANVAS.width, height: SCENE_CANVAS.height });
  assert.deepEqual(sceneView({ visualDay: 99 }), sceneView({ visualDay: FULL_DAY }));
  assert.equal(viewBoxOf(sceneView({ visualDay: FULL_DAY })), `0 0 ${SCENE_CANVAS.width} ${SCENE_CANVAS.height}`);
});

test('the view only widens: the room never zooms back in, and nothing is cut off', () => {
  let previous = sceneView({ visualDay: 1 });
  for (let day = 2; day <= FULL_DAY; day += 1) {
    const view = sceneView({ visualDay: day });
    assert.ok(view.width >= previous.width, `day ${day} is not narrower than day ${day - 1}`);
    previous = view;
  }
  for (let day = 1; day <= FULL_DAY; day += 1) {
    const view = sceneView({ visualDay: day });
    const within = (rect) => rect.x >= view.x - 1 && rect.y >= view.y - 1 && rect.x + rect.width <= view.x + view.width + 1 && rect.y + rect.height <= view.y + view.height + 1;
    for (const layer of objectLayers({ visualDay: day })) assert.ok(within(layer), `day ${day}: ${layer.id} is in the view`);
    for (const need of [null, ...NEEDS]) assert.ok(within(keeperLayer({ visualDay: day, lastNeed: need })), `day ${day}: keeper (${need}) is in the view`);
  }
});

test('the widening is gradual: the view grows on most days, never by a huge step', () => {
  let grew = 0;
  let biggest = 0;
  for (let day = 2; day <= FULL_DAY; day += 1) {
    const step = sceneView({ visualDay: day }).width - sceneView({ visualDay: day - 1 }).width;
    if (step > 0) grew += 1;
    biggest = Math.max(biggest, step);
  }
  assert.ok(grew >= 20, `grew on ${grew} of 30 days (wider initial frame fits chimney)`);
  assert.ok(biggest < 0.3 * SCENE_CANVAS.width, `biggest step ${biggest}px`);
});

test('every image of the picture exists, has the size the data says and is cached for offline use', () => {
  const files = allArtFiles();
  assert.ok(files.length > 40);
  for (const file of files) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), file);
  const room = webpSize(new URL('../assets/medieval/room.webp', import.meta.url));
  assert.deepEqual(room, [SCENE_CANVAS.width, SCENE_CANVAS.height], 'room image');
  for (const [asset, size] of Object.entries(SCENE_ASSET_SIZES)) assert.deepEqual(webpSize(new URL(`../assets/medieval/objects/${asset}.webp`, import.meta.url)), [...size], asset);
  for (const [pose, size] of Object.entries(KEEPER_ASSET_SIZES)) assert.deepEqual(webpSize(new URL(`../assets/medieval/keeper/${pose}.webp`, import.meta.url)), [...size], pose);
  // every asset a slot or a pose names has a size entry, and none is left over
  const named = new Set(SCENE_SLOTS.flatMap((slot) => [slot.asset, ...(slot.variants ?? []).map((variant) => variant.asset)]));
  assert.deepEqual([...named].sort(), Object.keys(SCENE_ASSET_SIZES).sort());
  assert.deepEqual(Object.keys(KEEPER_POSES).sort(), Object.keys(KEEPER_ASSET_SIZES).sort(), 'every pose has its reference point');
  const worker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const file of [...files, 'src/domain/scene-art.js', 'src/domain/scene-art-data.js', 'src/ui/scene-stage.js']) assert.ok(worker.includes(`'./${file}'`), `${file} is precached`);
});

test('the picture says nothing about the body and has a Czech description', () => {
  assert.equal(cs.scene.stageAlt(0, 30), 'Domov: zatím jen základní přístřešek');
  assert.equal(cs.scene.stageAlt(12, 30), 'Domov: v domě je 12 z 30 předmětů');
});

// Additional geometry regression cases for the fireplace upgrade.
test('entire alpha core of all eight flame frames and brazier fits inside aperture, across all days and modes',()=>{
  let checked=0;
  for(let day=1;day<=31;day++)for(const tier of Object.keys(FIRE_WIDTH_ORIGINAL))for(const mode of ['days','hours']){
    const spot=fireSpot(tier,day,mode);assert.ok(spot.width>0);assert.equal(spot.z,depthOf('fireplace')+1);
    const poly=spot.aperture;
    for(const v of fireCoreVectors(tier,mode)){
      const p=[spot.at[0]+spot.width*v[0],spot.at[1]+spot.width*v[1]];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length];
        const d=((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1]);
        assert.ok(d>=0.99999,`${day} ${tier} ${mode} edge ${i} clearance ${d}`);
        checked++;
      }
    }
  }
  assert.ok(checked>100000);
});
test('true measured raster contact points map to the projected footprint corners, including both masonry variants',()=>{
  for(const slot of SCENE_SLOTS.filter(s=>s.kind==='floor')){
    for(const day of [1,14,31]){
      const look=slotLook(slot,day),e=EDGE_CONTACTS[look.asset];
      if(!e)continue;
      const layer=objectLayers({visualDay:day}).find(l=>l.id===slot.id);
      if(!layer)continue;
      const fp=footprintOf(slot,look);
      const points=[[e.front,project(fp.s1,fp.t1)],[e.minusS,slot.flip?project(fp.s1,fp.t0):project(fp.s0,fp.t1)],[e.minusT,slot.flip?project(fp.s0,fp.t1):project(fp.s1,fp.t0)]];
      for(const [src,expected] of points){const p=sourcePoint(layer,src);assert.ok(Math.hypot(p[0]-expected[0],p[1]-expected[1])<1e-6,`${slot.id} ${look.asset} measured corner`)}
    }
  }
});
test('wall rod and shutter edges follow the same measured wall slope, not a second frame',()=>{
  for(const slot of SCENE_SLOTS.filter(s=>s.mount)){
    const layer=objectLayers({visualDay:31}).find(l=>l.id===slot.id);
    const [a,b]=slot.mount.edge.map(p=>sourcePoint(layer,p));
    assert.ok(Math.abs((b[1]-a[1])/(b[0]-a[0])-WALL_AXES[slot.mount.wall])<1e-9,slot.id);
    const [refX,refY]=sourcePoint(layer,slot.mount.ref);
    const [x,y]=slot.mount.wall==='left'?project(0,slot.mount.along):project(slot.mount.along,0);
    assert.ok(Math.hypot(refX-x,refY-y+slot.mount.height)<1e-6,slot.id);
  }
  const slots=SCENE_SLOTS.filter(s=>s.semantic==='ambient.window');assert.equal(slots.length,2);
  assert.equal(slots[0].mount.height,slots[1].mount.height);
  assert.ok(slots.every(s=>s.asset==='shutter_leaf'&&s.fromDay===22));
});
test('jug base is attached to the measured tabletop after mirroring',()=>{
  const layers=objectLayers({visualDay:31}),j=layers.find(l=>l.id==='water_jug'),table=layers.find(l=>l.id==='water_station');
  const target=sourcePoint(table,SCENE_SLOTS.find(s=>s.id==='water_jug').atSource);
  assert.ok(Math.hypot(j.x+j.width/2-target[0],j.y+j.height-target[1])<1e-6);
});
test('new artwork is architecture and visual decoration only, not additional unlocks', () => {
  assert.equal(SCENE_SLOTS.find(s=>s.id==='fireplace').fromDay,1);
  const jug=SCENE_SLOTS.find(s=>s.id==='water_jug'); assert.equal(jug.on,'water_station');assert.ok(!jug.onFloor);assert.equal(jug.fromDay,9);
  for(let day=1;day<=FULL_DAY;day++){const view=sceneView({visualDay:day});for(const l of objectLayers({visualDay:day})){const b=l.bounds;assert.ok(b.x0>=view.x-1&&b.y0>=view.y-1&&b.x1<=view.x+view.width+1&&b.y1<=view.y+view.height+1,l.id)}}
});

test('everything that stands on a table or desk lies wholly on its top, on every day and in every look of the table', () => {
  const byId = new Map(SCENE_SLOTS.map((slot) => [slot.id, slot]));
  let checked = 0;
  for (const day of [1, 2, 5, 11, 12, 14, 17, 18, 21, 23, 26, 29, 31, 60, 366]) {
    for (const layer of objectLayers({ visualDay: day }).filter((l) => l.kind === 'child')) {
      const slot = byId.get(layer.id);
      const parent = byId.get(slot.on);
      const look = slotLook(parent, day);
      if (!SURFACES[look.asset]) continue;
      const quad = surfaceQuad(parent, look);
      for (const point of contactOutline(layer.asset, layer.x, layer.y, layer.width)) {
        assert.ok(insetOf(quad, point) >= 1, `${layer.id} stays on the ${look.asset} on day ${day} (${insetOf(quad, point).toFixed(1)} px inside)`);
      }
      checked += 1;
    }
  }
  assert.ok(checked > 100, 'the table, the desk and the wash stand all carry something');
});
test('the tabletops are data of the pictures: every carrier look has its top face, every small thing its contact', () => {
  for (const slot of SCENE_SLOTS.filter((s) => s.kind === 'floor')) {
    const carries = SCENE_SLOTS.some((s) => s.kind === 'child' && s.on === slot.id && (s.surface || slot.id === 'water_station'));
    if (!carries) continue;
    for (const look of looksOf(slot)) {
      assert.ok(SURFACES[look.asset], `${slot.id}: ${look.asset} has a top face`);
      assert.equal(SURFACES[look.asset].length, 4);
    }
  }
  for (const slot of SCENE_SLOTS.filter((s) => s.kind === 'child' && SURFACES[SCENE_SLOTS.find((p) => p.id === s.on).asset])) {
    assert.ok(CONTACTS[slot.asset], `${slot.id}: ${slot.asset} has a contact`);
    if (slot.surface) assert.ok(slot.surface.every((value) => value > 0 && value < 1), `${slot.id}: surface inside the top`);
  }
  // the check itself bites: a mug moved past the front edge is reported as outside
  const table = SCENE_SLOTS.find((s) => s.id === 'dining_table');
  const quad = surfaceQuad(table, slotLook(table, 12));
  const mug = SCENE_SLOTS.find((s) => s.id === 'water_cup');
  const here = objectLayers({ visualDay: 12 }).find((l) => l.id === 'water_cup');
  const worst = (dy) => Math.min(...contactOutline('mug', here.x, here.y + dy, mug.width).map((p) => insetOf(quad, p)));
  assert.ok(worst(0) >= 1);
  assert.ok(worst(40) < 0, 'a mug 40 px further forward hangs over the edge');
});
