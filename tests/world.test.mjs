// Můj svět (docs/MRD.md 4.6g, DESIGN_world_365.md): the home and the collection as one: the zones, what the home already
// draws, the base and the extras of the house, and the rules of unlocking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, CATALOG_ZONE_IDS } from '../src/domain/catalog.js';
import { SCENE_ITEMS, daysNeeded, sceneState } from '../src/domain/scene.js';
import { SCENE_SLOTS } from '../src/domain/scene-art-data.js';
import { BASE_BED_SLOT, BASE_ENTRIES, HOME_EXTRAS, WORLD_TOTAL, ZONES, homeObjectOf, isDrawn, worldState } from '../src/domain/world.js';
import { cs } from '../src/i18n/cs.js';

const entryOfDay = (day) => CATALOG[day - 1];

test('four zones in tab order; every object is in exactly one; they hold 170, 75, 53 and 67 (the owner\'s table)', () => {
  assert.deepEqual(ZONES.map((zone) => zone.id), ['house', 'library', 'workshop', 'garden']);
  assert.deepEqual(ZONES.map((zone) => zone.id), [...CATALOG_ZONE_IDS]);
  assert.deepEqual(ZONES.map((zone) => zone.total), [170, 75, 53, 67]);
  assert.equal(ZONES.reduce((sum, zone) => sum + zone.total, 0), WORLD_TOTAL);
  assert.equal(WORLD_TOTAL, 365);
  for (const zone of ZONES) assert.equal(CATALOG.filter((entry) => entry.zone === zone.id).length, zone.total);
  assert.deepEqual(ZONES.map((zone) => zone.firstDay), [1, 34, 30, 37]);
  assert.deepEqual(ZONES.map((zone) => zone.scene), [true, false, false, false], 'only the house has a picture so far');
});

test('every zone has a Czech name', () => {
  assert.deepEqual(Object.keys(cs.world.zones).sort(), [...CATALOG_ZONE_IDS].sort());
  for (const zone of ZONES) assert.ok(cs.world.zones[zone.id].length > 1, zone.id);
});

test('an object that the package links to the home is in the house wherever its package zone is (35 objects)', () => {
  const linked = CATALOG.filter((entry) => entry.home);
  assert.equal(linked.length, 35);
  assert.ok(linked.every((entry) => entry.zone === 'house'));
});

test('the home draws 25 of the catalog objects: day 1 (the straw bed) and 24 of days 2-31, the home object of the same day', () => {
  const drawn = CATALOG.filter(isDrawn).map((entry) => entry.day);
  assert.deepEqual(drawn, [1, 2, 3, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 26, 27, 28, 29, 31]);
  assert.equal(homeObjectOf(entryOfDay(1)), null, 'day 1 is the base, not an object of the home');
  assert.equal(homeObjectOf(entryOfDay(5)).id, 'lantern');
  assert.equal(homeObjectOf(entryOfDay(31)).id, 'iron_hearth');
  for (const day of drawn.filter((d) => d > 1)) assert.equal(homeObjectOf(entryOfDay(day)).day, day);
});

test('the ten linked objects after day 31 are in the house but not drawn: the home has no object of their day', () => {
  const later = CATALOG.filter((entry) => entry.home && entry.day > 31);
  assert.equal(later.length, 10);
  for (const entry of later) {
    assert.equal(isDrawn(entry), false, entry.id);
    assert.equal(homeObjectOf(entry), null, entry.id);
  }
});

test('six home objects have no catalog object of their day and are listed as extras: a shelf, a vest, a kettle, a pottery shelf, a coat, a hearth platform', () => {
  assert.deepEqual(HOME_EXTRAS.map((item) => item.id), ['wall_shelf', 'wool_vest', 'iron_kettle', 'pottery_shelf', 'fine_coat', 'stone_hearth_platform']);
  assert.deepEqual(HOME_EXTRAS.map((item) => item.day), [4, 11, 17, 24, 25, 30]);
  // The catalog's own object of that day is a different one and is not drawn.
  for (const item of HOME_EXTRAS) assert.equal(isDrawn(entryOfDay(item.day)), false, `day ${item.day}`);
  for (const item of HOME_EXTRAS) assert.ok(cs.scene.items[item.id].name.length > 0 && cs.scene.items[item.id].effect.length > 0, item.id);
});

test('every one of the 30 home objects is either the counterpart of a drawn catalog object or an extra, never both', () => {
  const paired = CATALOG.filter((entry) => homeObjectOf(entry)).map((entry) => homeObjectOf(entry).id);
  const extras = HOME_EXTRAS.map((item) => item.id);
  assert.equal(paired.length + extras.length, SCENE_ITEMS.length);
  assert.deepEqual([...paired, ...extras].sort(), SCENE_ITEMS.map((item) => item.id).sort());
});

test('everything the picture draws is in a list: each slot is a base object, the straw bed (Slamník), or comes with a home object that is listed', () => {
  const baseSlots = BASE_ENTRIES.flatMap((entry) => entry.slots);
  assert.equal(new Set(baseSlots).size, baseSlots.length, 'no slot in two base entries');
  const homeDays = new Set(SCENE_ITEMS.map((item) => item.day));
  const problems = [];
  for (const slot of SCENE_SLOTS) {
    if (slot.fromDay === 1) {
      const covered = slot.id === BASE_BED_SLOT ? isDrawn(entryOfDay(1)) : baseSlots.includes(slot.id);
      if (!covered) problems.push(`${slot.id}: a base slot that no list shows`);
    } else if (!homeDays.has(slot.fromDay)) {
      problems.push(`${slot.id}: comes on day ${slot.fromDay}, which has no home object`);
    }
  }
  assert.deepEqual(problems, []);
  // And no base entry names a slot that the picture does not have.
  const slots = new Set(SCENE_SLOTS.map((slot) => slot.id));
  for (const slot of baseSlots) assert.ok(slots.has(slot), slot);
  // Every base slot is one of day 1.
  for (const slot of SCENE_SLOTS.filter((s) => s.fromDay === 1)) assert.ok(slot.id === BASE_BED_SLOT || baseSlots.includes(slot.id), slot.id);
});

test('the base entries have Czech names and no name appears twice among base, extras and catalog', () => {
  assert.deepEqual(Object.keys(cs.world.base).sort(), BASE_ENTRIES.map((entry) => entry.id).sort());
  const names = [
    ...BASE_ENTRIES.map((entry) => cs.world.base[entry.id]),
    ...HOME_EXTRAS.map((item) => cs.scene.items[item.id].name),
  ];
  assert.equal(new Set(names).size, names.length);
  const catalogNames = new Set(CATALOG.map((entry) => entry.name));
  for (const name of names) assert.ok(!catalogNames.has(name), `${name} is also a catalog name`);
});

test('at the first moment: the straw bed is there, the house is open and the other zones are locked with the days to their first object', () => {
  const start = worldState({ days: 0 });
  assert.equal(start.count, 1);
  assert.equal(start.total, 365);
  assert.equal(start.latest.name, 'Slamník');
  assert.equal(start.arrived, false, 'the object of day 1 is no news');
  assert.equal(start.next.day, 2);
  assert.equal(start.inDays, 1);
  assert.equal(start.latestZone, 'house');
  assert.deepEqual(start.zones.map((zone) => zone.locked), [false, true, true, true]);
  assert.deepEqual(start.zones.map((zone) => zone.firstInDays), [null, 33, 29, 36]);
  assert.deepEqual(start.zones.map((zone) => zone.count), [1, 0, 0, 0]);
  assert.deepEqual(start.base.map((entry) => entry.id), BASE_ENTRIES.map((entry) => entry.id), 'the base is there from the start');
  assert.deepEqual(start.extras, []);
});

test('a zone opens with its first object, on the day that object comes', () => {
  for (const zone of ZONES) {
    const needed = daysNeeded(zone.firstDay);
    if (needed > 0) assert.equal(worldState({ days: needed - 1 }).zones.find((z) => z.id === zone.id).locked, true, `${zone.id} before`);
    const open = worldState({ days: needed }).zones.find((z) => z.id === zone.id);
    assert.equal(open.locked, false, `${zone.id} on its day`);
    assert.equal(open.count >= 1, true);
    assert.equal(open.firstInDays, null);
  }
});

test('the zones add up to the whole, every day', () => {
  for (let days = 0; days <= 400; days += 1) {
    const state = worldState({ days });
    assert.equal(state.zones.reduce((sum, zone) => sum + zone.count, 0), state.count, `days ${days}`);
    assert.equal(state.zones.reduce((sum, zone) => sum + zone.total, 0), 365);
    assert.equal(state.zones.reduce((sum, zone) => sum + zone.items.length, 0), state.unlocked.length);
    assert.equal(state.zones.find((zone) => zone.id === state.latestZone).items.includes(state.latest), true);
  }
});

test('nothing is ever taken away: counts, zones and extras never fall with progress, and bad input is 0 days', () => {
  let count = 0;
  const zoneCounts = [0, 0, 0, 0];
  let extras = 0;
  for (let days = 0; days <= 400; days += 1) {
    const state = worldState({ days });
    assert.ok(state.count >= count && state.count - count <= 1, `days ${days}`);
    state.zones.forEach((zone, index) => {
      assert.ok(zone.count >= zoneCounts[index], `days ${days} ${zone.id}`);
      zoneCounts[index] = zone.count;
    });
    assert.ok(state.extras.length >= extras);
    count = state.count;
    extras = state.extras.length;
  }
  assert.equal(count, 365);
  for (const bad of [NaN, -3, undefined, null, Infinity - Infinity]) assert.equal(worldState({ days: bad }).count, 1);
  assert.equal(worldState({ days: 40.9 }).count, 41, 'whole days');
});

test('the world goes on day for day with the home: the extras and the drawn objects arrive on the home\'s own days', () => {
  for (let days = 0; days <= 30; days += 1) {
    const home = sceneState({ days });
    const world = worldState({ days });
    const homeIds = home.unlocked.map((item) => item.id);
    const worldHome = [...world.unlocked.filter((entry) => homeObjectOf(entry)).map((entry) => homeObjectOf(entry).id), ...world.extras.map((item) => item.id)];
    assert.deepEqual(worldHome.sort(), [...homeIds].sort(), `days ${days}: the same home objects`);
  }
  assert.equal(worldState({ days: 30 }).extras.length, 6);
  assert.equal(worldState({ days: 3 }).extras.length, 1, 'the shelf of day 4 comes after 3 days');
});

test('the end: all 365 there, nothing next, every zone complete', () => {
  const end = worldState({ days: 364 });
  assert.equal(end.complete, true);
  assert.equal(end.next, null);
  assert.equal(end.inDays, null);
  assert.equal(end.zones.every((zone) => zone.complete && zone.next === null && zone.inDays === null && zone.count === zone.total), true);
  assert.equal(worldState({ days: 5000 }).count, 365);
});

test('arrived is true only on the day of progress when the newest object came (never for day 1)', () => {
  assert.equal(worldState({ days: 0 }).arrived, false);
  assert.equal(worldState({ days: 1 }).arrived, true);
  assert.equal(worldState({ days: 1 }).latest.day, 2);
  assert.equal(worldState({ days: 100 }).arrived, true);
  // every day has an object, so after day 1 something has always just arrived
  for (let days = 1; days <= 364; days += 1) assert.equal(worldState({ days }).arrived, true, `days ${days}`);
});
