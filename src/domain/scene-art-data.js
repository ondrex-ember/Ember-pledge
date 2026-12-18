// The painted home (docs/MRD.md 4.6f): the calibration of the room, hand-maintained since build 21.
// The room picture is an isometric floor. Everything that stands on it is placed by its FOOTPRINT on that floor
// (floor coordinates s, t), not by the bottom centre of its image, so it touches the floor and the walls.
// The first version of this data came from the owner's asset pack v0.1 (data/scene.json); its positions were
// approximate (several pieces stood partly inside the walls), the floor model replaces them.
//
// Floor coordinates (in master pixels of the 1448 x 1086 room image):
//   screen = FLOOR.origin + ( s - t,  ku * s + kv * t )
// s runs along the right wall (down to the right), t along the left wall (down to the left). The back corner of the
// room is s = t = 0. The right wall is the plane t = 0, the left wall the plane s = 0. The doorway is on the edge
// t = FLOOR.size[1], the open front of the room is at the large s and t.

export const SCENE_CANVAS = Object.freeze({ width: 1448, height: 1086 });
export const SCENE_ROOM = 'assets/medieval/room.webp';

export const FLOOR = Object.freeze({ origin: Object.freeze([735, 283]), ku: 0.55, kv: 0.58, size: Object.freeze([680, 785]), gap: 2 });

/**
 * The two posts of the doorway in the front-left wall, as screen rectangles [x0, y0, x1, y1]. They are part of
 * the room image and stand in front of everything behind them, so nothing that stands on the floor may overlap them.
 */
export const DOOR_POSTS = Object.freeze([Object.freeze([50, 560, 100, 800]), Object.freeze([183, 600, 236, 890])]);

/** Pixel size of each image file: [width, height]. Files: assets/medieval/objects/<id>.webp and keeper/<id>.webp. */
export const SCENE_ASSET_SIZES = Object.freeze({
  straw_bed: Object.freeze([331, 209]),
  bed: Object.freeze([285, 243]),
  wall_shelf: Object.freeze([262, 147]),
  lantern: Object.freeze([109, 199]),
  herb_pot: Object.freeze([188, 204]),
  chest: Object.freeze([239, 196]),
  bookcase: Object.freeze([177, 236]),
  dried_herbs: Object.freeze([154, 216]),
  tapestry: Object.freeze([195, 242]),
  shutters_open: Object.freeze([225, 216]),
  storage_shelf: Object.freeze([173, 257]),
  cloak_rack: Object.freeze([214, 215]),
  rug: Object.freeze([368, 201]),
  water_stand: Object.freeze([238, 190]),
  pitcher: Object.freeze([150, 194]),
  mug: Object.freeze([153, 142]),
  table_plain: Object.freeze([307, 238]),
  table: Object.freeze([299, 240]),
  bread: Object.freeze([271, 169]),
  stew: Object.freeze([212, 174]),
  kettle: Object.freeze([187, 187]),
  stool: Object.freeze([168, 189]),
  writing_desk: Object.freeze([246, 219]),
  journal_open: Object.freeze([278, 190]),
  hourglass: Object.freeze([125, 204]),
  mortar: Object.freeze([184, 209]),
  bird_figurine: Object.freeze([203, 179]),
  second_plant: Object.freeze([199, 225]),
  firewood: Object.freeze([221, 212]),
  bench_plain: Object.freeze([276, 221]),
  bench_blanket: Object.freeze([275, 206]),
  armchair: Object.freeze([205, 242]),
  cushion: Object.freeze([248, 163]),
  hearth_platform: Object.freeze([283, 172]),
});
export const KEEPER_ASSET_SIZES = Object.freeze({
  sit_linen: Object.freeze([198, 255]),
  sit_vest: Object.freeze([197, 255]),
  sit_cloak: Object.freeze([224, 255]),
  sit_jacket: Object.freeze([205, 254]),
  drink: Object.freeze([198, 264]),
  eat: Object.freeze([198, 262]),
  breathe: Object.freeze([200, 269]),
  sleep: Object.freeze([351, 151]),
  offer_mug: Object.freeze([186, 273]),
});

/**
 * Footprint of every floor asset in pixels of its own image: `c` = centre of the footprint on the floor plane,
 * `ws` = its length along s, `dt` = its length along t (both scaled with the object's width on the stage).
 * `rug` and `hearth_platform` lie flat on the floor.
 */
export const FOOTPRINTS = Object.freeze({
  straw_bed: Object.freeze({ c: [165, 112], ws: 107, dt: 212 }),
  bed: Object.freeze({ c: [142, 159], ws: 94, dt: 179 }),
  bench_plain: Object.freeze({ c: [136, 145], ws: 60, dt: 185 }),
  bench_blanket: Object.freeze({ c: [137, 130], ws: 57, dt: 186 }),
  armchair: Object.freeze({ c: [105, 200], ws: 101, dt: 79 }),
  table_plain: Object.freeze({ c: [154, 157], ws: 94, dt: 171 }),
  table: Object.freeze({ c: [152, 161], ws: 91, dt: 166 }),
  stool: Object.freeze({ c: [84, 139], ws: 75, dt: 82 }),
  water_stand: Object.freeze({ c: [117, 129], ws: 93, dt: 102 }),
  chest: Object.freeze({ c: [119, 126], ws: 147, dt: 80 }),
  writing_desk: Object.freeze({ c: [124, 152], ws: 76, dt: 143 }),
  firewood: Object.freeze({ c: [110, 147], ws: 136, dt: 73 }),
  bookcase: Object.freeze({ c: [80, 188], ws: 109, dt: 40 }),
  storage_shelf: Object.freeze({ c: [86, 208], ws: 108, dt: 40 }),
  rug: Object.freeze({ c: [182, 95], ws: 140, dt: 213 }),
  hearth_platform: Object.freeze({ c: [141, 90], ws: 143, dt: 128 }),
});

/**
 * Where something sits on an object: the point of the seat (or the mattress) in pixels of the object's own image,
 * as an offset from the centre `c` of its footprint. The keeper's pelvis goes there.
 */
export const SEATS = Object.freeze({
  straw_bed: Object.freeze([0, -14]),
  bed: Object.freeze([0, -58]),
  bench_plain: Object.freeze([7, -52]),
  bench_blanket: Object.freeze([6, -52]),
  armchair: Object.freeze([0, -50]),
  stool: Object.freeze([1, -79]),
});

/**
 * Slots. `kind`: `floor` stands on the floor by the footprint centre `at` = [s, t] (`snap` pushes it against the
 * left wall (s) and/or the right wall (t)); `flat` lies on the floor (drawn under everything that stands);
 * `wall` hangs on a wall at the screen position `at` (bottom centre, as in the pack); `child` stands on or by
 * a floor slot (`on`) at `rel`, the screen offset of its bottom centre from the parent's footprint centre
 * (`relFor` replaces it for a variant of the parent; `onFloor` = it stands on the floor and gets a small shadow). `variants` replace asset and width from their `fromDay`.
 */
export const SCENE_SLOTS = Object.freeze([
  Object.freeze({"id": "bed", "kind": "floor", "asset": "straw_bed", "width": 320, "at": [0, 0], "snap": ["left", "right"], "fromDay": 1, "semantic": "rest.surface", "variants": [{"fromDay": 7, "asset": "bed", "width": 330}]}),
  Object.freeze({"id": "wall_shelf", "kind": "wall", "asset": "wall_shelf", "width": 186, "at": [422, 322], "z": 4, "fromDay": 4, "semantic": "storage.wall"}),
  Object.freeze({"id": "lantern", "kind": "wall", "asset": "lantern", "width": 53, "at": [438, 318], "z": 5, "fromDay": 5, "semantic": "ambient.light"}),
  Object.freeze({"id": "plant_1", "kind": "wall", "asset": "herb_pot", "width": 78, "at": [247, 398], "z": 6, "fromDay": 6, "semantic": "living.plant"}),
  Object.freeze({"id": "chest", "kind": "floor", "asset": "chest", "width": 158, "at": [52, 238], "snap": ["left"], "fromDay": 10, "semantic": "storage.personal"}),
  Object.freeze({"id": "bookcase", "kind": "floor", "asset": "bookcase", "width": 163, "at": [241, 0], "snap": ["right"], "fromDay": 21, "semantic": "storage.books"}),
  Object.freeze({"id": "dried_herbs", "kind": "wall", "asset": "dried_herbs", "width": 62, "at": [570, 251], "z": 7, "fromDay": 13, "semantic": "medieval.herbs"}),
  Object.freeze({"id": "tapestry", "kind": "wall", "asset": "tapestry", "width": 128, "at": [1173, 400], "z": 8, "fromDay": 28, "semantic": "medieval.tapestry"}),
  Object.freeze({"id": "shutters", "kind": "wall", "asset": "shutters_open", "width": 138, "at": [230, 401], "z": 3, "fromDay": 22, "semantic": "ambient.window"}),
  Object.freeze({"id": "storage_shelf", "kind": "floor", "asset": "storage_shelf", "width": 142, "at": [400, 0], "snap": ["right"], "fromDay": 24, "semantic": "storage.kitchen"}),
  Object.freeze({"id": "cloak_rack", "kind": "wall", "asset": "cloak_rack", "width": 111, "at": [508, 365], "z": 12, "fromDay": 20, "semantic": "wardrobe.hook"}),
  Object.freeze({"id": "rug", "kind": "flat", "asset": "rug", "width": 270, "at": [211, 143], "z": 52, "fromDay": 14, "semantic": "comfort.rug"}),
  Object.freeze({"id": "water_station", "kind": "floor", "asset": "water_stand", "width": 147, "at": [230, 650], "fromDay": 1, "semantic": "water.station"}),
  Object.freeze({"id": "water_jug", "kind": "child", "asset": "pitcher", "width": 74, "on": "water_station", "rel": [68.2, 0.8], "onFloor": true, "z": 81, "fromDay": 9, "semantic": "water.vessel"}),
  Object.freeze({"id": "water_cup", "kind": "child", "asset": "mug", "width": 38, "on": "dining_table", "rel": [58.7, -44.4], "relFor": {"table_plain": [67.6, -53.4]}, "z": 44, "fromDay": 1, "semantic": "water.cup"}),
  Object.freeze({"id": "dining_table", "kind": "floor", "asset": "table_plain", "width": 240, "at": [0, 395], "snap": ["left"], "fromDay": 1, "semantic": "food.table", "variants": [{"fromDay": 12, "asset": "table", "width": 278}]}),
  Object.freeze({"id": "food_bread", "kind": "child", "asset": "bread", "width": 64, "on": "dining_table", "rel": [-27.3, -49.4], "relFor": {"table_plain": [-18.4, -58.4]}, "z": 42, "fromDay": 1, "semantic": "food.bread"}),
  Object.freeze({"id": "food_bowl", "kind": "child", "asset": "stew", "width": 57, "on": "dining_table", "rel": [24.7, -66.4], "relFor": {"table_plain": [33.6, -75.4]}, "z": 43, "fromDay": 1, "semantic": "food.meal"}),
  Object.freeze({"id": "guest_cup", "kind": "child", "asset": "mug", "width": 40, "on": "dining_table", "rel": [63.7, -82.4], "relFor": {"table_plain": [72.6, -91.4]}, "z": 44, "fromDay": 18, "semantic": "connection.cup"}),
  Object.freeze({"id": "kettle", "kind": "child", "asset": "kettle", "width": 57, "on": "dining_table", "rel": [-80.3, -60.4], "relFor": {"table_plain": [-71.4, -69.4]}, "z": 44, "fromDay": 17, "semantic": "water.kettle"}),
  Object.freeze({"id": "dining_stool", "kind": "floor", "asset": "stool", "width": 86, "at": [158, 471], "fromDay": 1, "semantic": "food.seat"}),
  Object.freeze({"id": "guest_stool", "kind": "floor", "asset": "stool", "width": 83, "at": [70, 514], "fromDay": 18, "semantic": "connection.seat"}),
  Object.freeze({"id": "writing_desk", "kind": "floor", "asset": "writing_desk", "width": 221, "at": [502, 0], "snap": ["right"], "fromDay": 15, "semantic": "feeling.desk"}),
  Object.freeze({"id": "desk_stool", "kind": "floor", "asset": "stool", "width": 88, "at": [536, 173], "fromDay": 15, "semantic": "feeling.seat"}),
  Object.freeze({"id": "journal", "kind": "child", "asset": "journal_open", "width": 92, "on": "writing_desk", "rel": [-8.3, -54.4], "z": 49, "fromDay": 16, "semantic": "feeling.journal"}),
  Object.freeze({"id": "hourglass", "kind": "child", "asset": "hourglass", "width": 40, "on": "writing_desk", "rel": [47.7, -78.4], "z": 49, "fromDay": 19, "semantic": "medieval.hourglass"}),
  Object.freeze({"id": "mortar", "kind": "child", "asset": "mortar", "width": 51, "on": "writing_desk", "rel": [78.7, -63.4], "z": 50, "fromDay": 23, "semantic": "medieval.mortar"}),
  Object.freeze({"id": "wood_bird", "kind": "child", "asset": "bird_figurine", "width": 41, "on": "writing_desk", "rel": [-60.3, -58.4], "z": 50, "fromDay": 26, "semantic": "medieval.figurine"}),
  Object.freeze({"id": "plant_2", "kind": "child", "asset": "second_plant", "width": 80, "on": "storage_shelf", "rel": [58.4, -38.8], "z": 36, "fromDay": 29, "semantic": "living.plant.secondary"}),
  Object.freeze({"id": "firewood", "kind": "floor", "asset": "firewood", "width": 145, "at": [631, 0], "snap": ["right"], "fromDay": 8, "semantic": "fire.fuel"}),
  Object.freeze({"id": "bench", "kind": "floor", "asset": "bench_plain", "width": 255, "at": [308, 464], "fromDay": 1, "semantic": "comfort.seat", "variants": [{"fromDay": 2, "asset": "bench_blanket", "width": 258}, {"fromDay": 27, "asset": "armchair", "width": 155}]}),
  Object.freeze({"id": "cushion", "kind": "child", "asset": "cushion", "width": 84, "on": "bench", "rel": [-59.5, 4.9], "z": 67, "fromDay": 3, "untilDay": 27, "semantic": "comfort.cushion"}),
  Object.freeze({"id": "hearth_base", "kind": "flat", "asset": "hearth_platform", "width": 257, "at": [471, 342], "z": 54, "fromDay": 30, "semantic": "fire.platform"}),
]);

/** The keeper's poses: `ref` = the point of the image that rests on the seat (sitting), the bed (lying) or the floor (standing). `scale` = image px to master px; `flip` mirrors the image and `rotate` turns it (degrees) around `ref`, so the sleeper lies along the bed. */
export const KEEPER_SCALE = 0.8;
export const KEEPER_POSES = Object.freeze({
  sit_linen: Object.freeze({ ref: Object.freeze([45, 181]) }),
  sit_vest: Object.freeze({ ref: Object.freeze([45, 181]) }),
  sit_cloak: Object.freeze({ ref: Object.freeze([75, 193]) }),
  sit_jacket: Object.freeze({ ref: Object.freeze([50, 180]) }),
  drink: Object.freeze({ ref: Object.freeze([45, 188]) }),
  eat: Object.freeze({ ref: Object.freeze([50, 187]) }),
  breathe: Object.freeze({ ref: Object.freeze([50, 195]) }),
  sleep: Object.freeze({ ref: Object.freeze([176, 132]), scale: 0.584, flip: true, rotate: -22 }),
  offer_mug: Object.freeze({ ref: Object.freeze([122, 262]), scale: 0.735 }),
});

/** Idle poses by the day they start (the clothes follow the days) and where the keeper sits meanwhile. */
export const KEEPER_IDLE = Object.freeze({ 1: 'sit_linen', 11: 'sit_vest', 20: 'sit_cloak', 25: 'sit_jacket' });
export const KEEPER_IDLE_STATION = Object.freeze({ on: 'bench' });
/** Where the keeper is after a need (the newest done need decides): `on` = sits on that floor slot, `lie` = lies on it, `stand` = stands on the floor at [s, t]. */
export const KEEPER_NEED = Object.freeze({
  water: Object.freeze({ pose: 'drink', on: 'bench' }),
  food: Object.freeze({ pose: 'eat', on: 'dining_stool' }),
  breath: Object.freeze({ pose: 'breathe', on: 'bench' }),
  rest: Object.freeze({ pose: 'sleep', on: 'bed', lie: true }),
  connection: Object.freeze({ pose: 'offer_mug', stand: Object.freeze([166, 565]) }),
});

/** The fire: the foot of its brazier on the screen and the brazier width per tier (the existing animated flame is drawn there). */
export const FIRE_AT = Object.freeze([862, 777]);
export const FIRE_WIDTH = Object.freeze({ spark: 143, ember: 155, flame: 180, steady: 202, bright: 212, beacon: 220 });
/** Half the side of the fire's square footprint on the floor, for the drawing order. */
export const FIRE_RADIUS = 36;
