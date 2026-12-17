// GENERATED from the owner's Medieval asset pack v0.1 (data/scene.json, data/assets.json); see docs/MRD.md 4.6f.
// Coordinates are in master pixels of the 1448 x 1086 room image; `at` is the bottom centre of an object.

export const SCENE_CANVAS = Object.freeze({ width: 1448, height: 1086 });
export const SCENE_ROOM = 'assets/medieval/room.webp';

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

/** Slots in the order of the pack. `variants` replace asset, width and position from their `fromDay`; `care` slots are temporary markers of a done need. */
export const SCENE_SLOTS = Object.freeze([
  Object.freeze({"id": "bed", "asset": "straw_bed", "at": [703, 421], "width": 320, "z": 20, "fromDay": 1, "semantic": "rest.surface", "variants": [{"fromDay": 7, "asset": "bed", "width": 330, "at": [700, 432]}]}),
  Object.freeze({"id": "wall_shelf", "asset": "wall_shelf", "at": [422, 322], "width": 186, "z": 4, "fromDay": 4, "semantic": "storage.wall"}),
  Object.freeze({"id": "lantern", "asset": "lantern", "at": [438, 318], "width": 53, "z": 5, "fromDay": 5, "semantic": "ambient.light"}),
  Object.freeze({"id": "plant_1", "asset": "herb_pot", "at": [247, 398], "width": 78, "z": 6, "fromDay": 6, "semantic": "living.plant"}),
  Object.freeze({"id": "chest", "asset": "chest", "at": [573, 482], "width": 158, "z": 24, "fromDay": 10, "semantic": "storage.personal"}),
  Object.freeze({"id": "bookcase", "asset": "bookcase", "at": [1005, 448], "width": 163, "z": 26, "fromDay": 21, "semantic": "storage.books"}),
  Object.freeze({"id": "dried_herbs", "asset": "dried_herbs", "at": [570, 251], "width": 62, "z": 7, "fromDay": 13, "semantic": "medieval.herbs"}),
  Object.freeze({"id": "tapestry", "asset": "tapestry", "at": [1173, 400], "width": 128, "z": 8, "fromDay": 28, "semantic": "medieval.tapestry"}),
  Object.freeze({"id": "shutters", "asset": "shutters_open", "at": [230, 401], "width": 138, "z": 3, "fromDay": 22, "semantic": "ambient.window"}),
  Object.freeze({"id": "storage_shelf", "asset": "storage_shelf", "at": [1210, 578], "width": 142, "z": 31, "fromDay": 24, "semantic": "storage.kitchen"}),
  Object.freeze({"id": "cloak_rack", "asset": "cloak_rack", "at": [508, 365], "width": 111, "z": 12, "fromDay": 20, "semantic": "wardrobe.hook"}),
  Object.freeze({"id": "rug", "asset": "rug", "at": [805, 560], "width": 270, "z": 15, "fromDay": 14, "semantic": "comfort.rug"}),
  Object.freeze({"id": "water_station", "asset": "water_stand", "at": [268, 850], "width": 147, "z": 80, "fromDay": 1, "semantic": "water.station"}),
  Object.freeze({"id": "water_jug", "asset": "pitcher", "at": [335, 813], "width": 74, "z": 81, "fromDay": 9, "semantic": "water.vessel"}),
  Object.freeze({"id": "water_cup", "asset": "mug", "at": [451, 489], "width": 38, "z": 44, "fromDay": 1, "semantic": "water.cup"}),
  Object.freeze({"id": "dining_table", "asset": "table_plain", "at": [383, 606], "width": 240, "z": 40, "fromDay": 1, "semantic": "food.table", "variants": [{"fromDay": 12, "asset": "table", "width": 278, "at": [390, 607]}]}),
  Object.freeze({"id": "food_bread", "asset": "bread", "at": [365, 484], "width": 64, "z": 42, "fromDay": 1, "semantic": "food.bread"}),
  Object.freeze({"id": "food_bowl", "asset": "stew", "at": [417, 467], "width": 57, "z": 43, "fromDay": 1, "semantic": "food.meal"}),
  Object.freeze({"id": "guest_cup", "asset": "mug", "at": [456, 451], "width": 40, "z": 44, "fromDay": 18, "semantic": "connection.cup"}),
  Object.freeze({"id": "kettle", "asset": "kettle", "at": [312, 473], "width": 57, "z": 44, "fromDay": 17, "semantic": "water.kettle"}),
  Object.freeze({"id": "dining_stool", "asset": "stool", "at": [422, 669], "width": 86, "z": 52, "fromDay": 1, "semantic": "food.seat"}),
  Object.freeze({"id": "guest_stool", "asset": "stool", "at": [291, 645], "width": 83, "z": 50, "fromDay": 18, "semantic": "connection.seat"}),
  Object.freeze({"id": "writing_desk", "asset": "writing_desk", "at": [1168, 659], "width": 221, "z": 47, "fromDay": 15, "semantic": "feeling.desk"}),
  Object.freeze({"id": "desk_stool", "asset": "stool", "at": [1098, 704], "width": 88, "z": 54, "fromDay": 15, "semantic": "feeling.seat"}),
  Object.freeze({"id": "journal", "asset": "journal_open", "at": [1161, 544], "width": 92, "z": 49, "fromDay": 16, "semantic": "feeling.journal"}),
  Object.freeze({"id": "hourglass", "asset": "hourglass", "at": [1217, 520], "width": 40, "z": 49, "fromDay": 19, "semantic": "medieval.hourglass"}),
  Object.freeze({"id": "mortar", "asset": "mortar", "at": [1248, 535], "width": 51, "z": 50, "fromDay": 23, "semantic": "medieval.mortar"}),
  Object.freeze({"id": "wood_bird", "asset": "bird_figurine", "at": [1109, 540], "width": 41, "z": 50, "fromDay": 26, "semantic": "medieval.figurine"}),
  Object.freeze({"id": "plant_2", "asset": "second_plant", "at": [1268, 499], "width": 80, "z": 36, "fromDay": 29, "semantic": "living.plant.secondary"}),
  Object.freeze({"id": "firewood", "asset": "firewood", "at": [1295, 725], "width": 145, "z": 60, "fromDay": 8, "semantic": "fire.fuel"}),
  Object.freeze({"id": "bench", "asset": "bench_plain", "at": [580, 792], "width": 255, "z": 66, "fromDay": 1, "semantic": "comfort.seat", "variants": [{"fromDay": 2, "asset": "bench_blanket", "width": 258, "at": [580, 792]}, {"fromDay": 27, "asset": "armchair", "width": 155, "at": [603, 783]}]}),
  Object.freeze({"id": "cushion", "asset": "cushion", "at": [520, 726], "width": 84, "z": 67, "fromDay": 3, "semantic": "comfort.cushion", "untilDay": 27}),
  Object.freeze({"id": "hearth_base", "asset": "hearth_platform", "at": [864, 815], "width": 257, "z": 64, "fromDay": 30, "semantic": "fire.platform"}),
]);

/** The keeper: idle poses by the day they start, and where he sits. */
export const KEEPER_IDLE = Object.freeze({"1": "sit_linen", "11": "sit_vest", "20": "sit_cloak", "25": "sit_jacket"});
export const KEEPER_AT = Object.freeze([640, 759]);
export const KEEPER_WIDTH = 158;
export const KEEPER_Z = 69;
/** Where the keeper stands after a need (the newest done need decides): pose image, bottom centre, width and layer. */
export const KEEPER_NEED = Object.freeze({"water": {"pose": "drink", "at": [640, 759], "width": 156, "z": 69}, "food": {"pose": "eat", "at": [425, 661], "width": 155, "z": 55}, "breath": {"pose": "breathe", "at": [640, 759], "width": 165, "z": 69}, "rest": {"pose": "sleep", "at": [704, 383], "width": 205, "z": 23}, "connection": {"pose": "offer_mug", "at": [320, 693], "width": 115, "z": 57}});

/** The fire: bottom centre, layer and width of the brazier per tier (the existing animated flame is drawn there). */
export const FIRE_AT = Object.freeze([862, 777]);
export const FIRE_Z = 70;
export const FIRE_WIDTH = Object.freeze({"spark": 143, "ember": 155, "flame": 180, "steady": 202, "bright": 212, "beacon": 220});
