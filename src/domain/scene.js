// The home of the first month (docs/MRD.md 4.6e, DESIGN_medieval_progression.md): a plain shelter that
// becomes a real home, one object per day from day 2 to day 31. Pure: no DOM, no storage, no clock.
//
// Rules (MRD 1.4 and GAME_DESIGN.md section 2):
//  - objects only arrive; nothing is ever taken away, also not after a relapse;
//  - unlocking is deterministic and depends on progress alone (no random rewards, no obligations);
//  - basic care is available from the first day; an object only improves how an action is presented,
//    it adds no need, statistic or mechanic;
//  - the scene says nothing about the body or health: it is decoration for a game about small steps.
//
// Progress: `sceneDays` is the highest of three whole-day counts: the days since the time anchor, the
// all-time count of confirmed days (a relapse does not reduce it, MRD 4.2) and `bestDays`, the highest
// value this device has already shown (a local high-water mark kept by the view, never exported). The
// first can fall back to 0 at a relapse and days not yet confirmed would drop out of the second, so the
// third is what guarantees that no object ever disappears; after a lapse the home keeps growing by one
// object per confirmed day (the same "higher of" idea as the flame level, MRD 4.6).
//
// Day numbering follows the owner's plan: day N begins after N-1 completed days, so day 2 starts at
// 24 hours (the woollen blanket), day 3 at 48 hours (the switch from the hourly to the daily phase) and
// day 31 after 30 completed days. Day 1 is the plain shelter, there from the first moment.
// The picture itself (which layer is there on which day, the view) is in scene-art.js.
// Craving stones (one per craving that passed, `gameState().passedTotal`) belong along the hearth;
// they need no data of their own and wait for the artwork.

import { MS_PER_HOUR } from './anchor.js';

const MS_PER_DAY = 24 * MS_PER_HOUR;

export const SCENE_FIRST_DAY = 2;
export const SCENE_LAST_DAY = 31;

/** `common`: a function that other worlds also have (see MODE_VARIANTS); `unique`: only this world has it. */
const item = (day, id, kind, { slot = null, supports = [] } = {}) => Object.freeze({ day, id, kind, slot, supports: Object.freeze(supports) });

/**
 * The 30 objects of the first month, in day order. `slot` is the function a common object stands for
 * in MODE_VARIANTS; `supports` lists what the object makes visible: a need (`care_actions[].need`),
 * `feeling` (the feeling log) or `fuel` (feeding the fire). It never gates the action itself.
 */
export const SCENE_ITEMS = Object.freeze([
  item(2, 'wool_blanket', 'common'),
  item(3, 'pillow', 'common'),
  item(4, 'wall_shelf', 'common'),
  item(5, 'lantern', 'common', { slot: 'light' }),
  item(6, 'herb_pot', 'common', { slot: 'grow' }),
  item(7, 'wooden_bed', 'common', { slot: 'rest', supports: ['rest'] }),
  item(8, 'firewood_basket', 'common', { supports: ['fuel'] }),
  item(9, 'ceramic_jug', 'common', { slot: 'drink', supports: ['water'] }),
  item(10, 'wooden_chest', 'common', { slot: 'storage' }),
  item(11, 'wool_vest', 'common'),
  item(12, 'dining_table', 'common', { supports: ['food'] }),
  item(13, 'dried_herbs', 'unique'),
  item(14, 'woven_rug', 'common'),
  item(15, 'writing_desk', 'common', { supports: ['feeling'] }),
  item(16, 'leather_journal', 'common', { slot: 'feeling', supports: ['feeling'] }),
  item(17, 'iron_kettle', 'common'),
  item(18, 'second_stool_cup', 'common', { supports: ['connection'] }),
  item(19, 'hourglass', 'unique', { supports: ['breath'] }),
  item(20, 'wool_cloak', 'common'),
  item(21, 'bookcase', 'common'),
  item(22, 'wooden_shutters', 'common'),
  item(23, 'herb_mortar', 'unique'),
  item(24, 'pottery_shelf', 'common'),
  item(25, 'fine_coat', 'common'),
  item(26, 'carved_figurine', 'unique'),
  item(27, 'wooden_armchair', 'common', { supports: ['rest'] }),
  item(28, 'woven_hanging', 'unique'),
  item(29, 'second_plant', 'common'),
  item(30, 'stone_hearth_platform', 'common'),
  item(31, 'iron_hearth', 'common'),
]);

export const SCENE_TOTAL = SCENE_ITEMS.length;

/** Worlds. Only Medieval exists so far; the choice is a constant until a setting is approved (MRD 12.28). */
export const MODES = Object.freeze(['medieval', 'survivor', 'tea_house', 'cyberpunk']);
export const DEFAULT_MODE = 'medieval';

/**
 * The common objects across worlds, by function (the owner's table). Ids only: names and artwork
 * come with each world. Changing the world never interrupts progress.
 */
export const MODE_VARIANTS = Object.freeze({
  drink: Object.freeze({ medieval: 'ceramic_jug', survivor: 'field_flask', tea_house: 'tea_kettle', cyberpunk: 'water_dispenser' }),
  rest: Object.freeze({ medieval: 'wooden_bed', survivor: 'sleeping_bag', tea_house: 'futon', cyberpunk: 'sleep_pod' }),
  feeling: Object.freeze({ medieval: 'leather_journal', survivor: 'notebook', tea_house: 'calligraphy_journal', cyberpunk: 'data_terminal' }),
  light: Object.freeze({ medieval: 'lantern', survivor: 'kerosene_lamp', tea_house: 'paper_shade', cyberpunk: 'light_panel' }),
  storage: Object.freeze({ medieval: 'wooden_chest', survivor: 'backpack', tea_house: 'wooden_dresser', cyberpunk: 'storage_module' }),
  grow: Object.freeze({ medieval: 'herb_pot', survivor: 'seedlings', tea_house: 'bonsai', cyberpunk: 'hydroponics' }),
});

const toCount = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * Progress of the scene in whole days: the highest of the days since the anchor (0 without an anchor),
 * the all-time confirmed days and `bestDays` (the highest progress shown before). Never decreases when
 * the caller passes back the value it got last time as `bestDays`.
 */
export function sceneDays({ anchorMs = null, nowMs, confirmedDays = 0, bestDays = 0 }) {
  const sinceAnchor = anchorMs === null || !Number.isFinite(anchorMs) ? 0 : Math.floor(Math.max(0, nowMs - anchorMs) / MS_PER_DAY);
  return Math.max(sinceAnchor, toCount(confirmedDays), toCount(bestDays));
}

/** Whole days of progress needed before the object of `day` is there (day 3 needs 2). */
export const daysNeeded = (day) => day - 1;

/**
 * What the home has at `days` of progress.
 *  unlocked  objects there, in day order       count / total
 *  latest    the newest object, or null        next     the next object, or null
 *  inDays    whole days still to go for `next` (null when none)
 *  arrived   true while `latest` is the object that arrived at exactly this day of progress
 *  complete  every object of the first month is there
 */
export function sceneState({ days }) {
  const n = toCount(days);
  const unlocked = SCENE_ITEMS.filter((entry) => daysNeeded(entry.day) <= n);
  const next = SCENE_ITEMS.find((entry) => daysNeeded(entry.day) > n) ?? null;
  const latest = unlocked.at(-1) ?? null;
  return {
    days: n,
    unlocked,
    count: unlocked.length,
    total: SCENE_TOTAL,
    latest,
    next,
    inDays: next ? daysNeeded(next.day) - n : null,
    arrived: latest !== null && daysNeeded(latest.day) === n,
    complete: next === null,
  };
}
