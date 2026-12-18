// Můj svět: the home (scene.js) and the collection (catalog.js) as one thing (docs/MRD.md 4.6g,
// DESIGN_world_365.md). Pure: no DOM, no storage, no clock.
//
// The world has zones (the tabs of the design: Dům, Knihovna, Dílna, Zahrada; more can follow, e.g. a gym).
// ZONES is the manifest: everything that differs between zones is data here, so a new zone is a new row, a
// new picture and new objects, not new code. Only the house has a picture today (`scene: true`); the other
// zones are lists until their scenes exist.
//
// The 365 objects are the catalog's. The home draws some of them already:
//  - drawn: a catalog object the home already draws. Day 1 is the straw bed of the base; for days 2-31 it is the
//    home object of the same day (SCENE_ITEMS) where the package says the home already draws the motif;
//  - extras: the six home objects with no catalog object of the same day (a shelf, a vest, a kettle, a pottery
//    shelf, a coat, a hearth platform). They stay what they were and are listed as "Vybavení domu" with their day;
//  - base: what stands in the home from the first moment (BASE_ENTRIES), listed as "Základ domu".
// Nothing is drawn twice and nothing that is drawn is missing from the lists (tests/world.test.mjs checks every
// slot of the picture against these three).
//
// Rules (MRD 1.4, the same as for the home and the collection): objects only arrive, nothing is taken away, also
// not after a relapse (the caller passes `sceneDays`, which never falls); unlocking is deterministic and depends on
// progress alone; the world is decoration and a record of days: no effect, no statistic, no claim about the body.

import { CATALOG, CATALOG_ZONE_IDS, catalogEntry } from './catalog.js';
import { SCENE_ITEMS, daysNeeded } from './scene.js';

const zone = (id, { scene = false } = {}) => {
  const entries = CATALOG.filter((entry) => entry.zone === id);
  return Object.freeze({ id, scene, total: entries.length, firstDay: entries[0].day });
};

/** The zones in tab order. Their objects come from the catalog's `zone` column (scripts/catalog-data.mjs). */
export const ZONES = Object.freeze([zone('house', { scene: true }), zone('library'), zone('workshop'), zone('garden')]);

export const WORLD_TOTAL = CATALOG.length;

/**
 * What stands in the house from the first moment, with the picture slots (scene-art-data.js) each stands for.
 * The straw bed (slot `bed`) is the catalog's object of day 1 (Slamník) and is not listed here again.
 */
export const BASE_ENTRIES = Object.freeze([
  Object.freeze({ id: 'bench', slots: Object.freeze(['bench']) }),
  Object.freeze({ id: 'fireplace', slots: Object.freeze(['fireplace']) }),
  Object.freeze({ id: 'table', slots: Object.freeze(['dining_table', 'food_bread', 'food_bowl']) }),
  Object.freeze({ id: 'water_stand', slots: Object.freeze(['water_station']) }),
  Object.freeze({ id: 'cup', slots: Object.freeze(['water_cup']) }),
  Object.freeze({ id: 'stool', slots: Object.freeze(['dining_stool']) }),
  Object.freeze({ id: 'door_mat', slots: Object.freeze(['door_mat']) }),
]);

/** The picture slot of the day-1 object that the catalog lists as Slamník. */
export const BASE_BED_SLOT = 'bed';

const SCENE_BY_DAY = new Map(SCENE_ITEMS.map((entry) => [entry.day, entry]));

/** True where the home already draws this catalog object: the straw bed of day 1, or the home object of its day. */
export const isDrawn = (entry) => entry.home && (entry.day === 1 || SCENE_BY_DAY.has(entry.day));

/** The home object (scene.js SCENE_ITEMS) that a drawn catalog object stands for, or null (day 1 is the base). */
export const homeObjectOf = (entry) => (entry.home ? SCENE_BY_DAY.get(entry.day) ?? null : null);

/** The home objects with no catalog object of the same day, in day order: "Vybavení domu". */
export const HOME_EXTRAS = Object.freeze(SCENE_ITEMS.filter((item) => !isDrawn(CATALOG[item.day - 1])));

const toCount = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * The world at `days` of progress (the home's `sceneDays`).
 *  unlocked   catalog objects there, in day order       count / total
 *  latest     the newest catalog object (never null: day 1 is there from the first moment)
 *  next       the next catalog object, or null          inDays  whole days still to go for it (null when none)
 *  arrived    true while `latest` arrived at exactly this day of progress (never for day 1: that is no news)
 *  complete   every object is there
 *  latestZone the zone of `latest`
 *  zones      for each zone in ZONES order: { id, scene, total, count, items, next, inDays, firstDay, firstInDays, locked,
 *             complete }; a zone is locked until its first object is there (`firstInDays`: days still to go for it)
 *  base       the base of the house (always there)
 *  extras     the home objects of "Vybavení domu" that are there, in day order
 */
export function worldState({ days }) {
  const n = toCount(days);
  const there = (entry) => daysNeeded(entry.day) <= n;
  const unlocked = CATALOG.filter(there);
  const next = CATALOG.find((entry) => !there(entry)) ?? null;
  const latest = unlocked.at(-1);
  return {
    days: n,
    unlocked,
    count: unlocked.length,
    total: WORLD_TOTAL,
    latest,
    next,
    inDays: next ? daysNeeded(next.day) - n : null,
    arrived: latest.day > 1 && daysNeeded(latest.day) === n,
    complete: next === null,
    latestZone: latest.zone,
    zones: ZONES.map((entry) => {
      const items = CATALOG.filter((candidate) => candidate.zone === entry.id);
      const here = items.filter(there);
      const zoneNext = items.find((candidate) => !there(candidate)) ?? null;
      return {
        id: entry.id,
        scene: entry.scene,
        total: entry.total,
        count: here.length,
        items: here,
        next: zoneNext,
        inDays: zoneNext ? daysNeeded(zoneNext.day) - n : null,
        firstDay: entry.firstDay,
        firstInDays: here.length === 0 ? daysNeeded(entry.firstDay) - n : null,
        locked: here.length === 0,
        complete: zoneNext === null,
      };
    }),
    base: BASE_ENTRIES,
    extras: HOME_EXTRAS.filter(there),
  };
}

/**
 * What the detail of an object shows (build 25): { entry, zone, group, drawn, home }, or null for an unknown id and for an
 * object that is not there yet at `days` of progress (a locked object has no detail: nothing is shown or fetched early).
 *  entry   the catalog object            zone / group   its zone and group ids
 *  drawn   the home already draws it     home           the home object (scene.js) it stands for, or null
 */
export function itemInfo(id, { days }) {
  const entry = catalogEntry(id);
  if (!entry || daysNeeded(entry.day) > toCount(days)) return null;
  return { entry, zone: entry.zone, group: entry.group, drawn: isDrawn(entry), home: homeObjectOf(entry) };
}

export { CATALOG_ZONE_IDS };
