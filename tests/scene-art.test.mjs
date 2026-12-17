// The painted home (MRD 4.6f): which layers the room has on which day, where the keeper stands, which part of the
// room the picture shows, and that every file the picture needs is there and cached for offline use.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cs } from '../src/i18n/cs.js';
import { NEEDS } from '../src/domain/game.js';
import { SCENE_ITEMS } from '../src/domain/scene.js';
import { KEEPER_ASSET_SIZES, KEEPER_NEED, SCENE_ASSET_SIZES, FIRE_WIDTH } from '../src/domain/scene-art-data.js';
import {
  FULL_DAY, SCENE_CANVAS, SCENE_SLOTS, allArtFiles, fireSpot, idlePose, keeperLayer, objectLayers, sceneView, slotLook, viewBoxOf,
} from '../src/domain/scene-art.js';

const ids = (day) => objectLayers({ visualDay: day }).map((layer) => layer.id);
const signature = (day) => objectLayers({ visualDay: day }).map((layer) => `${layer.id}:${layer.asset}`).sort();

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
  assert.deepEqual(ids(1).sort(), ['bed', 'bench', 'dining_stool', 'dining_table', 'food_bowl', 'food_bread', 'water_cup', 'water_station']);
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

test('a layer keeps the proportions of its image and stands on its anchor', () => {
  const layer = objectLayers({ visualDay: 1 }).find((entry) => entry.id === 'bench');
  const size = SCENE_ASSET_SIZES.bench_plain;
  assert.equal(Math.round((layer.height / layer.width) * 1000), Math.round((size[1] / size[0]) * 1000));
  assert.equal(Math.round(layer.x + layer.width / 2), 580);
  assert.equal(Math.round(layer.y + layer.height), 792);
  assert.equal(slotLook(SCENE_SLOTS.find((slot) => slot.id === 'bench'), 27).asset, 'armchair');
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
  // sleeping happens in the bed, in front of it
  const sleep = keeperLayer({ visualDay: 1, lastNeed: 'rest' });
  const bed = objectLayers({ visualDay: 1 }).find((layer) => layer.id === 'bed');
  assert.ok(sleep.z > bed.z);
});

test('the fire stands on one spot and its brazier grows with the tier', () => {
  const tiers = ['spark', 'ember', 'flame', 'steady', 'bright', 'beacon'];
  const widths = tiers.map((tier) => fireSpot(tier).width);
  assert.deepEqual(widths, [...widths].sort((a, b) => a - b));
  assert.equal(new Set(tiers.map((tier) => fireSpot(tier).at.join())).size, 1);
  assert.deepEqual(Object.keys(FIRE_WIDTH), tiers);
  assert.equal(fireSpot('unknown').width, FIRE_WIDTH.spark);
});

test('the view: always 4:3 and inside the room, a close-up on day 1, the whole room on day 31', () => {
  for (let day = 1; day <= FULL_DAY + 3; day += 1) {
    const view = sceneView({ visualDay: day });
    assert.ok(Math.abs(view.width / view.height - SCENE_CANVAS.width / SCENE_CANVAS.height) < 0.01, `day ${day} is 4:3`);
    assert.ok(view.x >= 0 && view.y >= 0 && view.x + view.width <= SCENE_CANVAS.width && view.y + view.height <= SCENE_CANVAS.height, `day ${day} inside`);
  }
  assert.ok(SCENE_CANVAS.width / sceneView({ visualDay: 1 }).width >= 1.4, 'day 1 is a close-up');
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
  assert.ok(grew >= 25, `grew on ${grew} of 30 days`);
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
  const worker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const file of [...files, 'src/domain/scene-art.js', 'src/domain/scene-art-data.js', 'src/ui/scene-stage.js']) assert.ok(worker.includes(`'./${file}'`), `${file} is precached`);
});

test('the picture says nothing about the body and has a Czech description', () => {
  assert.equal(cs.scene.stageAlt(0, 30), 'Domov: zatím jen základní přístřešek');
  assert.equal(cs.scene.stageAlt(12, 30), 'Domov: v domě je 12 z 30 předmětů');
});
