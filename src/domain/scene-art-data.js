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
  fireplace_masonry: Object.freeze([640, 1134]),
  fireplace_grand: Object.freeze([640,1096]),
  shutter_leaf: Object.freeze([180,375]),
  water_stand_wide: Object.freeze([480, 367]),
  wall_shelf_aligned: Object.freeze([480, 275]),
  hearth_apron: Object.freeze([480, 265]),
  bed_runner: Object.freeze([320, 186]),
  door_mat: Object.freeze([320, 201]),
  table_runner: Object.freeze([320, 261]),
  book_stack: Object.freeze([320, 265]),
  wall_pouch: Object.freeze([320, 675]),
  flower_pot: Object.freeze([320, 393]),
  straw_bed: Object.freeze([331, 209]),
  bed: Object.freeze([285, 243]),
  lantern: Object.freeze([109, 199]),
  herb_pot: Object.freeze([188, 204]),
  chest: Object.freeze([239, 196]),
  bookcase: Object.freeze([177, 236]),
  dried_herbs: Object.freeze([154, 216]),
  tapestry: Object.freeze([195, 242]),
  storage_shelf: Object.freeze([173, 257]),
  cloak_rack: Object.freeze([214, 215]),
  rug: Object.freeze([368, 201]),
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
// Measured raster contacts; calibration maps these actual visible edges onto the room basis.
export const EDGE_CONTACTS = Object.freeze({
  "fireplace_grand":{"front":[472,1093],"minusS":[1,966],"minusT":[638,967]},
  "bookcase": {
    "front": [
      114,
      227
    ],
    "minusS": [
      12,
      198
    ],
    "minusT": [
      154,
      207
    ]
  },
  "storage_shelf": {
    "front": [
      35,
      249
    ],
    "minusS": [
      8,
      221
    ],
    "minusT": [
      164,
      220
    ]
  },
  "water_stand_wide": {
    "front": [
      130,
      357
    ],
    "minusS": [
      26,
      305
    ],
    "minusT": [
      430,
      244
    ]
  },
  "fireplace_masonry": {
    "front": [
      465,
      1124
    ],
    "minusS": [
      5,
      916
    ],
    "minusT": [
      626,
      1007
    ]
  }
});
export const WALL_AXES = Object.freeze({
  left: -FLOOR.kv,
  right: FLOOR.ku,
});
export const FOOTPRINTS = Object.freeze({
  fireplace_grand: Object.freeze({c:[319.5,966.5],ws:471,dt:166}),
  fireplace_masonry: Object.freeze({"c": [315.5, 961.5], "ws": 460, "dt": 161}),
  water_stand_wide: Object.freeze({"c": [228.0, 274.5], "ws": 104, "dt": 300}),
  hearth_apron: Object.freeze({"c":[239.4,139.15],"ws":344.86,"dt":128.72}),
  bed_runner: Object.freeze({"c":[161.64,93.58],"ws":216.61,"dt":94.89}),
  door_mat: Object.freeze({"c":[159.08,101.73],"ws":186.82,"dt":120.23}),
  straw_bed: Object.freeze({ c: [165, 112], ws: 107, dt: 212 }),
  bed: Object.freeze({ c: [142, 159], ws: 94, dt: 179 }),
  bench_plain: Object.freeze({ c: [136, 145], ws: 60, dt: 185 }),
  bench_blanket: Object.freeze({ c: [137, 130], ws: 57, dt: 186 }),
  armchair: Object.freeze({ c: [105, 200], ws: 101, dt: 79 }),
  table_plain: Object.freeze({ c: [154, 157], ws: 94, dt: 171 }),
  table: Object.freeze({ c: [152, 161], ws: 91, dt: 166 }),
  stool: Object.freeze({ c: [84, 139], ws: 75, dt: 82 }),
  chest: Object.freeze({ c: [119, 126], ws: 147, dt: 80 }),
  writing_desk: Object.freeze({ c: [124, 152], ws: 76, dt: 143 }),
  firewood: Object.freeze({ c: [110, 147], ws: 136, dt: 73 }),
  bookcase: Object.freeze({"c": [83.0, 202.5], "ws": 102, "dt": 40}),
  storage_shelf: Object.freeze({"c": [86.0, 220.5], "ws": 27, "dt": 129}),
  rug: Object.freeze({ c: [182, 95], ws: 140, dt: 213 }),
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
 * Top faces of the pieces that carry things, measured on their pictures: the four corners [left, back, right, front]
 * of the usable tabletop in pixels of the carrier's own image (before it is mirrored or scaled). A child that stands on a
 * carrier is placed by `surface: [u, v]`: u runs along the long edge (left to back corner), v along the short one
 * (left to front corner), both 0..1, so a mug can not hang over the edge of any look of the table.
 */
export const SURFACES = Object.freeze({
  table_plain: Object.freeze([[7, 73], [212, 4], [298, 57], [93, 126]]),
  table: Object.freeze([[7, 73], [203, 3], [292, 57], [98, 122]]),
  writing_desk: Object.freeze([[5, 56], [167, 4], [240, 47], [78, 100]]),
  water_stand_wide: Object.freeze([[5, 128], [365, 6], [475, 82], [120, 214]]),
});

/**
 * What of a small object touches the surface, measured on its picture, in units of the image width: the centre
 * [cx, cy] and the radii [rx, ry] of the contact ellipse (`poly`: the corners of a flat cloth). An object placed by
 * `surface` has this centre on the point; the test of the room checks that the whole contact lies on the tabletop.
 */
export const CONTACTS = Object.freeze({
  mug: Object.freeze({ c: [0.35, 0.74], r: [0.278, 0.153] }),
  bread: Object.freeze({ c: [0.42, 0.45], r: [0.33, 0.17] }),
  stew: Object.freeze({ c: [0.44, 0.65], r: [0.255, 0.14] }),
  kettle: Object.freeze({ c: [0.588, 0.78], r: [0.342, 0.188] }),
  journal_open: Object.freeze({ c: [0.47, 0.47], r: [0.4, 0.17] }),
  hourglass: Object.freeze({ c: [0.496, 1.338], r: [0.448, 0.246] }),
  mortar: Object.freeze({ c: [0.489, 0.924], r: [0.326, 0.179] }),
  bird_figurine: Object.freeze({ c: [0.552, 0.705], r: [0.276, 0.152] }),
  flower_pot: Object.freeze({ c: [0.47, 1.085], r: [0.227, 0.125] }),
  book_stack: Object.freeze({ c: [0.558, 0.664], r: [0.264, 0.145] }),
  pitcher: Object.freeze({ c: [0.423, 1.112], r: [0.257, 0.141] }),
  table_runner: Object.freeze({ c: [0.42, 0.40], poly: Object.freeze([[0.012, 0.134], [0.284, 0.012], [0.8, 0.32], [0.55, 0.7]]) }),
});

/**
 * Slots. `kind`: `floor` stands on the floor by the footprint centre `at` = [s, t] (`snap` pushes it against the
 * left wall (s) and/or the right wall (t)); `flat` lies on the floor (drawn under everything that stands);
 * `wall` hangs on a wall at the screen position `at` (bottom centre, as in the pack); `child` stands on or by
 * a floor slot (`on`): on a tabletop by `surface` = [u, v] (see SURFACES; its contact lands on that point of the top, for every look of the
 * parent), or at `rel`, the screen offset of its bottom centre from the parent's footprint centre (`relFor` replaces it for a
 * variant of the parent; `onFloor` = it stands on the floor and gets a small shadow). `variants` replace asset and width from their `fromDay`.
 */
export const SCENE_SLOTS = Object.freeze([
  Object.freeze({"id":"bed","kind":"floor","asset":"straw_bed","width":300,"at":[0,0],"snap":["left","right"],"fromDay":1,"semantic":"rest.surface","variants":[{"fromDay":7,"asset":"bed","width":300}],"flip":true}),
  Object.freeze({"id":"wall_shelf","kind":"wall","asset":"wall_shelf_aligned","width":154,"z":4,"fromDay":4,"semantic":"storage.wall","mount":{"wall":"left","along":350,"height":206,"ref":[214,77],"edge":[[4,153],[424,1]]}}),
  Object.freeze({"id":"lantern","kind":"wall","asset":"lantern","width":39,"z":5,"fromDay":5,"semantic":"ambient.light","onWall":"wall_shelf","atSource":[345,48]}),
  Object.freeze({"id":"plant_1","kind":"wall","asset":"herb_pot","width":78,"at":[247,398],"z":6,"fromDay":6,"semantic":"living.plant"}),
  Object.freeze({"id":"chest","kind":"floor","asset":"chest","width":105,"at":[229,0],"snap":["right"],"fromDay":10,"semantic":"storage.personal"}),
  Object.freeze({"id":"bookcase","kind":"floor","asset":"bookcase","width":153,"at":[0,267],"snap":["left"],"fromDay":21,"semantic":"storage.books","flip":true}),
  Object.freeze({"id":"dried_herbs","kind":"wall","asset":"dried_herbs","width":53,"at":[564,278],"z":7,"fromDay":13,"semantic":"medieval.herbs"}),
  Object.freeze({"id":"tapestry","kind":"wall","asset":"tapestry","width":98,"z":8,"fromDay":28,"semantic":"medieval.tapestry","mount":{"wall":"left","along":245,"height":310,"ref":[96,32],"edge":[[10,52],[181,13]]}}),
  Object.freeze({"id":"shutters","kind":"wall","asset":"shutter_leaf","width":52,"z":3,"fromDay":22,"semantic":"ambient.window","mount":{"wall":"left","along":554,"height":302,"ref":[174,4],"edge":[[2,4],[174,4]]},"scaleY":1.1}),
  Object.freeze({"id":"shutter_right","kind":"wall","asset":"shutter_leaf","width":52,"z":3,"fromDay":22,"semantic":"ambient.window","flip":true,"scaleY":1.1,"mount":{"wall":"left","along":454,"height":302,"ref":[174,4],"edge":[[2,4],[174,4]]}}),
  Object.freeze({"id":"storage_shelf","kind":"floor","asset":"storage_shelf","width":133,"at":[0,164],"snap":["left"],"fromDay":24,"semantic":"storage.kitchen"}),
  Object.freeze({"id":"cloak_rack","kind":"wall","asset":"cloak_rack","width":113,"z":12,"fromDay":20,"semantic":"wardrobe.hook","flip":true,"mount":{"wall":"right","along":122,"height":220,"ref":[108,18],"edge":[[9,28],[207,10]]}}),
  Object.freeze({"id":"rug","kind":"flat","asset":"rug","width":520,"at":[389,378],"z":52,"fromDay":14,"semantic":"comfort.rug"}),
  Object.freeze({"id":"water_station","kind":"floor","asset":"water_stand_wide","width":198,"at":[383,0],"fromDay":1,"semantic":"water.station","snap":["front"],"frontInset":15,"flip":true}),
  Object.freeze({"id":"water_jug","kind":"child","asset":"pitcher","width":51,"on":"water_station","z":81,"fromDay":9,"semantic":"water.vessel","atSource":[348,57]}),
  Object.freeze({"id":"water_cup","kind":"child","asset":"mug","width":38,"on":"dining_table","surface":[0.82,0.7],"z":44,"fromDay":1,"semantic":"water.cup"}),
  Object.freeze({"id":"dining_table","kind":"floor","asset":"table_plain","width":240,"at":[0,395],"snap":["left"],"fromDay":1,"semantic":"food.table","variants":[{"fromDay":12,"asset":"table","width":278}]}),
  Object.freeze({"id":"food_bread","kind":"child","asset":"bread","width":64,"on":"dining_table","surface":[0.38,0.56],"z":42,"fromDay":1,"semantic":"food.bread"}),
  Object.freeze({"id":"food_bowl","kind":"child","asset":"stew","width":57,"on":"dining_table","surface":[0.62,0.48],"z":43,"fromDay":1,"semantic":"food.meal"}),
  Object.freeze({"id":"guest_cup","kind":"child","asset":"mug","width":40,"on":"dining_table","surface":[0.84,0.3],"z":44,"fromDay":18,"semantic":"connection.cup"}),
  Object.freeze({"id":"kettle","kind":"child","asset":"kettle","width":57,"on":"dining_table","surface":[0.14,0.46],"z":44,"fromDay":17,"semantic":"water.kettle"}),
  Object.freeze({"id":"dining_stool","kind":"floor","asset":"stool","width":86,"at":[158,471],"fromDay":1,"semantic":"food.seat"}),
  Object.freeze({"id":"guest_stool","kind":"floor","asset":"stool","width":83,"at":[70,514],"fromDay":18,"semantic":"connection.seat"}),
  Object.freeze({"id":"writing_desk","kind":"floor","asset":"writing_desk","width":170,"at":[314,0],"snap":["right"],"fromDay":15,"semantic":"feeling.desk","flip":true}),
  Object.freeze({"id":"desk_stool","kind":"floor","asset":"stool","width":77,"at":[314,148],"fromDay":15,"semantic":"feeling.seat"}),
  Object.freeze({"id":"journal","kind":"child","asset":"journal_open","width":70,"on":"writing_desk","surface":[0.52,0.55],"z":49,"fromDay":16,"semantic":"feeling.journal"}),
  Object.freeze({"id":"hourglass","kind":"child","asset":"hourglass","width":27,"on":"writing_desk","surface":[0.7,0.22],"z":49,"fromDay":19,"semantic":"medieval.hourglass"}),
  Object.freeze({"id":"mortar","kind":"child","asset":"mortar","width":27,"on":"writing_desk","surface":[0.28,0.76],"z":50,"fromDay":23,"semantic":"medieval.mortar"}),
  Object.freeze({"id":"wood_bird","kind":"child","asset":"bird_figurine","width":26,"on":"writing_desk","surface":[0.55,0.2],"z":50,"fromDay":26,"semantic":"medieval.figurine"}),
  Object.freeze({"id":"plant_2","kind":"child","asset":"second_plant","width":55,"on":"storage_shelf","z":36,"fromDay":29,"semantic":"living.plant.secondary","atSource":[85,32]}),
  Object.freeze({"id":"firewood","kind":"floor","asset":"firewood","width":126,"at":[635,0],"snap":["right"],"fromDay":8,"semantic":"fire.fuel"}),
  Object.freeze({"id":"bench","kind":"floor","asset":"bench_plain","width":255,"at":[370,360],"fromDay":1,"semantic":"comfort.seat","variants":[{"fromDay":2,"asset":"bench_blanket","width":258},{"fromDay":27,"asset":"armchair","width":155}]}),
  Object.freeze({"id":"cushion","kind":"child","asset":"cushion","width":84,"on":"bench","rel":[-59.5,4.9],"z":67,"fromDay":3,"untilDay":27,"semantic":"comfort.cushion"}),
  Object.freeze({"id":"hearth_base","kind":"flat","asset":"hearth_apron","width":216,"at":[487,114],"z":54,"fromDay":30,"semantic":"fire.platform"}),
  Object.freeze({"id":"fireplace","kind":"floor","asset":"fireplace_masonry","width":266,"at":[487,0],"snap":["right"],"fromDay":1,"semantic":"architecture.fireplace","variants":[{"fromDay":14,"asset":"fireplace_grand","width":288}]}),
  Object.freeze({"id":"door_mat","kind":"flat","asset":"door_mat","width":70,"at":[152,754],"z":51,"fromDay":1,"semantic":"architecture.threshold"}),
  Object.freeze({"id":"bed_runner","kind":"flat","asset":"bed_runner","width":175,"at":[130,171],"z":51,"fromDay":7,"semantic":"decoration.bed_runner"}),
  Object.freeze({"id":"table_runner","kind":"child","asset":"table_runner","width":87,"on":"dining_table","surface":[0.38,0.54],"z":41,"fromDay":12,"semantic":"decoration.table_linen"}),
  Object.freeze({"id":"book_stack","kind":"child","asset":"book_stack","width":41,"on":"writing_desk","surface":[0.84,0.74],"z":49,"fromDay":21,"semantic":"decoration.books"}),
  Object.freeze({"id":"wall_pouch","kind":"wall","asset":"wall_pouch","width":18,"z":13,"fromDay":20,"semantic":"decoration.pouch","onWall":"cloak_rack","atSource":[44,42],"align":"top"}),
  Object.freeze({"id":"flower_pot","kind":"child","asset":"flower_pot","width":40,"on":"writing_desk","surface":[0.9,0.28],"z":48,"fromDay":29,"semantic":"decoration.flower"}),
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
  sleep: Object.freeze({ ref: Object.freeze([176, 132]), scale: 0.54, rotate: 18 }),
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

/** Fire lives inside the architectural fireplace, with the original relative tier growth. The scale is presentation only. */
export const FIRE_HOUSING = Object.freeze({
  slot:'fireplace', foot:[280,955], aperture:[[142,632],[419,733],[419,1060],[142,938]], fitScale:0.43
});
export const FIRE_HOUSINGS = Object.freeze({
  fireplace_masonry: FIRE_HOUSING,
  fireplace_grand: Object.freeze({slot:'fireplace',foot:[283,920],aperture:[[104,500],[464,600],[464,1038],[104,920]],fitScale:0.48})
});
export const FIRE_WIDTH_ORIGINAL = Object.freeze({ spark:143, ember:155, flame:180, steady:202, bright:212, beacon:220 });
export const FIRE_WIDTH = Object.freeze(Object.fromEntries(Object.entries(FIRE_WIDTH_ORIGINAL).map(([k,v])=>[k,v*FIRE_HOUSING.fitScale])));
export const FIRE_RADIUS=21;
/** The flame leans towards the flue, up and to the right along the wall behind it: x grows by this much per unit of height (about 4 degrees). Presentation only. */
export const FLAME_LEAN = 0.07;

// Alpha hulls of the unmodified build-21 atlases, threshold 16/255, measured in each cell.
export const BRAZIER_HULLS = [[[0.01111,0.70423],[0.02963,0.59859],[0.04815,0.55634],[0.05185,0.5493],[0.26296,0.19718],[0.28519,0.16901],[0.45185,0.03521],[0.46296,0.02817],[0.48148,0.02113],[0.51111,0.02817],[0.52222,0.03521],[0.8037,0.23944],[0.81481,0.25352],[0.82593,0.27465],[0.97778,0.59859],[0.98889,0.66197],[0.98889,0.6831],[0.98148,0.71127],[0.97407,0.72535],[0.94074,0.76761],[0.82222,0.88028],[0.7963,0.88732],[0.40741,0.97887],[0.37037,0.97183],[0.33704,0.95775],[0.26667,0.92254],[0.10741,0.83803],[0.07407,0.8169],[0.04074,0.78873],[0.03333,0.78169],[0.02222,0.76761],[0.01852,0.76056],[0.01111,0.73239]],[[0.01145,0.76068],[0.01908,0.61538],[0.0229,0.58974],[0.04962,0.48718],[0.05725,0.47009],[0.23664,0.11966],[0.25191,0.09402],[0.26336,0.07692],[0.28626,0.05128],[0.31298,0.02564],[0.74809,0.06838],[0.76336,0.07692],[0.77099,0.08547],[0.80916,0.15385],[0.82443,0.18803],[0.97328,0.57265],[0.98855,0.63248],[0.98855,0.65812],[0.98473,0.69231],[0.98092,0.7094],[0.94275,0.75214],[0.87023,0.82906],[0.81298,0.8547],[0.58015,0.94017],[0.53053,0.95726],[0.47328,0.97436],[0.15649,0.93162],[0.10687,0.91453],[0.03817,0.84615],[0.01908,0.82051],[0.01527,0.81197],[0.01145,0.79487]],[[0.01103,0.68468],[0.01471,0.64865],[0.02206,0.59459],[0.02574,0.57658],[0.05515,0.46847],[0.06618,0.44144],[0.19485,0.14414],[0.20956,0.11712],[0.21691,0.10811],[0.24265,0.08108],[0.25368,0.07207],[0.26838,0.06306],[0.5625,0.02703],[0.79779,0.0991],[0.8125,0.11712],[0.83456,0.16216],[0.86397,0.23423],[0.98529,0.55856],[0.98897,0.59459],[0.98897,0.64865],[0.98162,0.67568],[0.97426,0.69369],[0.89338,0.81081],[0.86765,0.84685],[0.85662,0.85586],[0.83088,0.87387],[0.61029,0.94595],[0.34926,0.97297],[0.29779,0.96396],[0.26103,0.94595],[0.24632,0.93694],[0.05147,0.8018],[0.03676,0.78378],[0.01471,0.72973],[0.01103,0.71171]],[[0.00923,0.27152],[0.01231,0.25166],[0.01846,0.22517],[0.03692,0.18543],[0.04615,0.17219],[0.07077,0.1457],[0.10462,0.11921],[0.16615,0.08609],[0.21231,0.06623],[0.27692,0.04636],[0.33231,0.03311],[0.37231,0.02649],[0.42154,0.01987],[0.62462,0.02649],[0.67692,0.03311],[0.73846,0.04636],[0.78769,0.0596],[0.80923,0.06623],[0.82769,0.07285],[0.84308,0.07947],[0.86769,0.09272],[0.91385,0.11921],[0.93538,0.13245],[0.94462,0.13907],[0.95692,0.15232],[0.96615,0.16556],[0.98154,0.2053],[0.98769,0.22517],[0.99077,0.25166],[0.99077,0.31126],[0.96615,0.47682],[0.96308,0.49669],[0.92615,0.65563],[0.91385,0.70199],[0.90154,0.74172],[0.82462,0.92053],[0.81846,0.93377],[0.79385,0.96026],[0.78154,0.96689],[0.55692,0.98013],[0.4,0.97351],[0.20923,0.96026],[0.18462,0.94702],[0.16923,0.91391],[0.09846,0.72185],[0.08923,0.69536],[0.07077,0.62252],[0.06769,0.60927],[0.04,0.4702],[0.01231,0.31788],[0.00923,0.29801]],[[0.00952,0.1811],[0.0127,0.14567],[0.01587,0.13386],[0.02222,0.11811],[0.03175,0.11024],[0.04762,0.09843],[0.06032,0.09055],[0.07619,0.08268],[0.12063,0.06299],[0.13016,0.05906],[0.17778,0.04724],[0.19683,0.04331],[0.25714,0.0315],[0.28889,0.02756],[0.32381,0.02362],[0.3619,0.01969],[0.41587,0.01575],[0.50159,0.01181],[0.64444,0.01969],[0.72381,0.02756],[0.78095,0.03543],[0.81905,0.04331],[0.85397,0.05118],[0.89206,0.06299],[0.91429,0.07087],[0.93333,0.07874],[0.97143,0.10236],[0.98413,0.11811],[0.9873,0.12598],[0.99048,0.14173],[0.99048,0.21654],[0.95238,0.94488],[0.94603,0.95276],[0.93651,0.96063],[0.91746,0.9685],[0.86984,0.98425],[0.85397,0.98819],[0.13968,0.98425],[0.10476,0.97244],[0.07619,0.96063],[0.06032,0.95276],[0.05079,0.94094],[0.04762,0.93307],[0.00952,0.22047]],[[0.00713,0.37057],[0.038,0.10627],[0.04276,0.09537],[0.05463,0.08174],[0.06176,0.07629],[0.08076,0.0654],[0.08789,0.06267],[0.14014,0.04632],[0.15202,0.0436],[0.17815,0.03815],[0.2399,0.02725],[0.27791,0.0218],[0.37055,0.01362],[0.4133,0.0109],[0.48456,0.00817],[0.62945,0.01362],[0.67458,0.01635],[0.75772,0.02452],[0.77672,0.02725],[0.84798,0.04087],[0.85986,0.0436],[0.89786,0.0545],[0.92162,0.06267],[0.92874,0.0654],[0.95724,0.08174],[0.96437,0.08992],[0.96912,0.10082],[0.99287,0.35695],[0.99287,0.40327],[0.90499,0.87466],[0.90261,0.88011],[0.89311,0.89101],[0.88836,0.89373],[0.85511,0.90463],[0.58432,0.99183],[0.41568,0.9891],[0.15439,0.91553],[0.13539,0.91008],[0.09976,0.89646],[0.08789,0.88283],[0.0095,0.41144],[0.00713,0.39237]]];
export const FLAME_HULLS = [[[0.23874,0.72297],[0.34009,0.2973],[0.34234,0.28829],[0.34685,0.27703],[0.3491,0.27252],[0.37162,0.23874],[0.39865,0.20721],[0.41441,0.19144],[0.43243,0.18243],[0.43694,0.18468],[0.64189,0.36937],[0.65315,0.38063],[0.68018,0.41216],[0.75901,0.5518],[0.76802,0.59234],[0.77027,0.64865],[0.77027,0.65315],[0.76802,0.75],[0.76126,0.78378],[0.75901,0.78829],[0.71847,0.84234],[0.7027,0.85586],[0.67117,0.86937],[0.63288,0.87613],[0.58333,0.88063],[0.55631,0.88288],[0.50676,0.88514],[0.43919,0.88063],[0.4009,0.87613],[0.36486,0.87162],[0.33784,0.86486],[0.32432,0.86036],[0.2973,0.84459],[0.29505,0.84234],[0.28378,0.82883],[0.25,0.78378],[0.24775,0.77928],[0.24099,0.76126],[0.23874,0.74775]],[[0.23476,0.72748],[0.23702,0.71171],[0.32957,0.44144],[0.33409,0.43018],[0.48984,0.14414],[0.51693,0.15315],[0.53499,0.16216],[0.55305,0.17568],[0.5553,0.17793],[0.57788,0.20721],[0.67269,0.36712],[0.75395,0.5518],[0.76749,0.60135],[0.77201,0.62838],[0.77201,0.64189],[0.76975,0.75676],[0.76298,0.77928],[0.76072,0.78378],[0.72009,0.84009],[0.71783,0.84234],[0.70203,0.85586],[0.69526,0.85811],[0.66591,0.86712],[0.63883,0.87387],[0.60271,0.87838],[0.55305,0.88288],[0.50113,0.88514],[0.44244,0.88288],[0.39729,0.87838],[0.35666,0.87162],[0.34086,0.86712],[0.30926,0.85586],[0.30474,0.8536],[0.28894,0.84009],[0.28442,0.83559],[0.24379,0.76802],[0.23928,0.75676],[0.23476,0.73423]],[[0.23476,0.72072],[0.26185,0.54505],[0.51242,0.10135],[0.52822,0.10586],[0.54402,0.11486],[0.56885,0.13063],[0.57562,0.13514],[0.58691,0.14414],[0.59594,0.15315],[0.60045,0.15991],[0.69752,0.32883],[0.69977,0.33333],[0.76524,0.58108],[0.77427,0.61937],[0.77427,0.64414],[0.76749,0.7545],[0.75847,0.78153],[0.75621,0.78604],[0.72235,0.83559],[0.68849,0.85811],[0.65688,0.86937],[0.65011,0.87162],[0.63883,0.87387],[0.59142,0.88063],[0.51016,0.88514],[0.4447,0.88288],[0.41309,0.88063],[0.36569,0.87387],[0.31828,0.86261],[0.31151,0.86036],[0.30248,0.85586],[0.27314,0.82658],[0.25056,0.78604],[0.24153,0.76351],[0.23476,0.74099]],[[0.23649,0.73423],[0.25676,0.52477],[0.26126,0.50676],[0.26351,0.50225],[0.56982,0.09685],[0.60135,0.10811],[0.62613,0.11937],[0.63288,0.12387],[0.64189,0.13063],[0.65541,0.14414],[0.65991,0.1509],[0.66216,0.15541],[0.66892,0.17342],[0.72748,0.34009],[0.77252,0.61712],[0.77252,0.62162],[0.76577,0.73874],[0.75901,0.76577],[0.75676,0.77027],[0.71396,0.84009],[0.71171,0.84234],[0.68694,0.85811],[0.67793,0.86261],[0.6464,0.87387],[0.59685,0.88063],[0.56081,0.88288],[0.52027,0.88514],[0.42342,0.88063],[0.4009,0.87838],[0.35811,0.87162],[0.3491,0.86937],[0.30856,0.85586],[0.29955,0.8491],[0.28153,0.83108],[0.25,0.78378],[0.24324,0.76802],[0.23649,0.74324]],[[0.23423,0.72686],[0.26802,0.49436],[0.27027,0.48533],[0.3536,0.35892],[0.36036,0.34989],[0.37387,0.33409],[0.59685,0.07449],[0.60586,0.07675],[0.61486,0.08126],[0.63063,0.09029],[0.63739,0.09481],[0.65541,0.11287],[0.66892,0.13093],[0.67342,0.1377],[0.67568,0.14221],[0.67793,0.14898],[0.77703,0.60271],[0.77703,0.61174],[0.77477,0.64334],[0.76351,0.74492],[0.76126,0.75621],[0.7545,0.77652],[0.71396,0.83521],[0.71171,0.83747],[0.68468,0.85779],[0.66216,0.86907],[0.62838,0.8781],[0.61937,0.88036],[0.60811,0.88262],[0.53604,0.88713],[0.43919,0.88488],[0.36712,0.87585],[0.34685,0.86907],[0.32207,0.86005],[0.31757,0.85779],[0.3018,0.8465],[0.28378,0.83296],[0.28153,0.8307],[0.2545,0.79007],[0.23423,0.74944]],[[0.23702,0.72235],[0.34763,0.40181],[0.35666,0.37923],[0.41761,0.26862],[0.42664,0.25508],[0.44018,0.23928],[0.45598,0.22122],[0.58916,0.07901],[0.59368,0.08126],[0.61174,0.09932],[0.62302,0.11512],[0.62754,0.12415],[0.77201,0.54176],[0.77652,0.57111],[0.77652,0.62754],[0.76975,0.73363],[0.76749,0.74944],[0.75847,0.76975],[0.75621,0.77427],[0.71558,0.83521],[0.70429,0.8465],[0.69752,0.85102],[0.66591,0.86682],[0.65237,0.87133],[0.63431,0.87585],[0.60045,0.88262],[0.58014,0.88488],[0.49887,0.88939],[0.46953,0.88713],[0.44244,0.88488],[0.39052,0.8781],[0.37923,0.87585],[0.34989,0.86907],[0.31377,0.85779],[0.30474,0.85327],[0.30023,0.84876],[0.28217,0.82844],[0.25959,0.79458],[0.24605,0.77201],[0.24153,0.76298],[0.23928,0.75621],[0.23702,0.74492]],[[0.23702,0.71332],[0.24153,0.693],[0.35666,0.28894],[0.36117,0.2754],[0.36569,0.26637],[0.38149,0.23702],[0.40406,0.20542],[0.41986,0.18962],[0.44244,0.17381],[0.48307,0.1535],[0.51242,0.14221],[0.55756,0.13544],[0.55982,0.1377],[0.75395,0.53047],[0.75847,0.55305],[0.76975,0.61625],[0.76975,0.62077],[0.76749,0.75169],[0.76298,0.77201],[0.75169,0.79233],[0.72235,0.83296],[0.71783,0.83747],[0.70655,0.8465],[0.68172,0.86456],[0.65914,0.87133],[0.63431,0.8781],[0.61625,0.88036],[0.57336,0.88488],[0.53725,0.88713],[0.49887,0.88939],[0.42438,0.88262],[0.40406,0.88036],[0.37923,0.87585],[0.3702,0.87359],[0.32506,0.86005],[0.30248,0.84424],[0.28894,0.83296],[0.24605,0.76298],[0.23928,0.74944],[0.23702,0.73363]],[[0.23874,0.72235],[0.31757,0.28217],[0.32432,0.25734],[0.32658,0.25282],[0.3491,0.21445],[0.35586,0.20316],[0.37838,0.18284],[0.40541,0.1693],[0.41667,0.17156],[0.66441,0.37472],[0.67117,0.38149],[0.69595,0.41084],[0.70045,0.41761],[0.76351,0.57336],[0.76577,0.58014],[0.77252,0.60948],[0.77477,0.75169],[0.77477,0.75395],[0.77252,0.76975],[0.7545,0.80135],[0.71847,0.84199],[0.70045,0.85553],[0.69595,0.85779],[0.66667,0.87133],[0.6464,0.8781],[0.58333,0.88488],[0.50225,0.88939],[0.42117,0.88262],[0.37613,0.87585],[0.36486,0.87359],[0.34459,0.86682],[0.32658,0.86005],[0.32207,0.85779],[0.3018,0.8465],[0.29955,0.84424],[0.26577,0.79233],[0.25,0.76749],[0.24775,0.76298],[0.23874,0.73589]]];
