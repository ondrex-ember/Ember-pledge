// The catalog of Můj svět: one object for each day of the year, 365 in all (docs/MRD.md 4.6g). Pure: no DOM, no storage, no clock.
//
// The art package's order (catalog-data.js) says which object belongs to which day. Same rules as the
// home (scene.js, MRD 1.4):
//  - objects only arrive; nothing is ever taken away, also not after a relapse (the caller passes the
//    same progress as for the home: `sceneDays`, which never falls);
//  - unlocking is deterministic and depends on progress alone: day N of the pack is there after N-1
//    completed days (daysNeeded in scene.js), so the day-1 object is there from the first moment;
//  - the collection is decoration and a record of days: no effect, no statistic, no claim about the
//    body, no obligation.
//
// Since build 24 the objects are one thing with the home (world.js, MRD 4.6g): an object with `home` = true is
// one the home already draws (its counterpart in scene.js SCENE_ITEMS is the one of the same day). Where an
// object would stand (floor, table, wall, yard) is not decided here: most of the 365 are small objects, and the
// library, workshop and garden need their own scenes (DESIGN_medieval_scene.md, DESIGN_world_365.md).

import { CATALOG_GROUP_IDS, CATALOG_ROWS, CATALOG_ZONE_IDS } from './catalog-data.js';
import { daysNeeded } from './scene.js';

/** Folder of the pictures. Not precached: the service worker keeps them in their own cache (sw.js). */
export const CATALOG_SPRITE_DIR = 'assets/medieval/catalog/sprites/';

/** Folder of the large detail pictures (build 25). Same cache as the pictures; fetched only when a detail is opened. */
export const CATALOG_DETAIL_DIR = 'assets/medieval/catalog/details/';

export { CATALOG_GROUP_IDS, CATALOG_ZONE_IDS };

/**
 * { day, id, group, name, width, height, sprite, detail, sha8, zone, home }, in day order. `home`: the home already draws it.
 * `detail`: path of the large detail picture, or null where the package ships none.
 */
export const CATALOG = Object.freeze(
  CATALOG_ROWS.map(([day, id, group, name, width, height, sha8, zone, home, detail]) =>
    Object.freeze({
      day,
      id,
      group,
      name,
      width,
      height,
      sha8,
      zone,
      home: home === 1,
      sprite: `${CATALOG_SPRITE_DIR}${id}.webp`,
      detail: detail === 1 ? `${CATALOG_DETAIL_DIR}${id}.webp` : null,
    })
  )
);

/** The object with this id, or null. */
export const catalogEntry = (id) => CATALOG.find((entry) => entry.id === id) ?? null;

export const CATALOG_TOTAL = CATALOG.length;

const toCount = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * The collection at `days` of progress (the same count as the home's `sceneDays`).
 *  unlocked  objects there, in day order       count / total
 *  latest    the newest object (never null: the object of day 1 is there from the start)
 *  next      the next object, or null          inDays  whole days still to go for it (null when none)
 *  arrived   true while `latest` is the object that arrived at exactly this day of progress
 *  complete  every object is there
 *  groups    for each group in CATALOG_GROUP_IDS order: { id, count, total }
 *  latestGroup  the group of `latest`
 */
export function catalogState({ days }) {
  const n = toCount(days);
  const unlocked = CATALOG.filter((entry) => daysNeeded(entry.day) <= n);
  const next = CATALOG.find((entry) => daysNeeded(entry.day) > n) ?? null;
  const latest = unlocked.at(-1);
  const groups = CATALOG_GROUP_IDS.map((id) => ({
    id,
    count: unlocked.filter((entry) => entry.group === id).length,
    total: CATALOG.filter((entry) => entry.group === id).length,
  }));
  return {
    days: n,
    unlocked,
    count: unlocked.length,
    total: CATALOG_TOTAL,
    latest,
    next,
    inDays: next ? daysNeeded(next.day) - n : null,
    arrived: daysNeeded(latest.day) === n,
    complete: next === null,
    groups,
    latestGroup: latest.group,
  };
}

/** The picture files of the objects that are there at `days`, for the offline cache. */
export function unlockedSprites({ days }) {
  const n = toCount(days);
  return CATALOG.filter((entry) => daysNeeded(entry.day) <= n).map((entry) => entry.sprite);
}
