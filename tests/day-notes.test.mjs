import test from 'node:test';
import assert from 'node:assert/strict';

import { AVATAR_TIERS, avatarTierFor } from '../src/domain/body.js';
import { HEARTH_DAYS, dayNotes, runMilestone } from '../src/domain/day-notes.js';
import { SCENE_SLOTS } from '../src/domain/scene-art-data.js';
import { SCENE_FIRST_DAY, SCENE_ITEMS, SCENE_LAST_DAY } from '../src/domain/scene.js';
import { createI18n } from '../src/i18n/create.js';
import { cs } from '../src/i18n/cs.js';
import { LOCALES } from '../src/i18n/index.js';

const lineOf = (days) => cs.body.avatar.run(runMilestone(days));
const tierOf = (days) => avatarTierFor(days).id;
const notesOf = (days, homeDays = days) => dayNotes({ days, homeDays, tierId: tierOf(days) });

test('runMilestone: nothing below one day, days 1 to 6, then weeks, months and years', () => {
  assert.equal(runMilestone(0), null);
  assert.equal(runMilestone(0.9), null);
  assert.equal(runMilestone(-3), null);
  assert.equal(runMilestone(Number.NaN), null);
  for (let n = 1; n <= 6; n += 1) assert.deepEqual(runMilestone(n), { unit: 'day', count: n, exact: true }, `day ${n}`);
  assert.deepEqual(runMilestone(7), { unit: 'week', count: 1, exact: true });
  assert.deepEqual(runMilestone(8), { unit: 'week', count: 1, exact: false });
  assert.deepEqual(runMilestone(13), { unit: 'week', count: 1, exact: false });
  assert.deepEqual(runMilestone(14), { unit: 'week', count: 2, exact: true });
  assert.deepEqual(runMilestone(20), { unit: 'week', count: 2, exact: false });
  assert.deepEqual(runMilestone(21), { unit: 'week', count: 3, exact: true });
  assert.deepEqual(runMilestone(29), { unit: 'week', count: 3, exact: false });
  assert.deepEqual(runMilestone(30), { unit: 'month', count: 1, exact: true });
  assert.deepEqual(runMilestone(59), { unit: 'month', count: 1, exact: false });
  assert.deepEqual(runMilestone(60), { unit: 'month', count: 2, exact: true });
  assert.deepEqual(runMilestone(359), { unit: 'month', count: 11, exact: false });
  assert.deepEqual(runMilestone(360), { unit: 'month', count: 12, exact: true });
  assert.deepEqual(runMilestone(364), { unit: 'month', count: 12, exact: false });
  assert.deepEqual(runMilestone(365), { unit: 'year', count: 1, exact: true });
  assert.deepEqual(runMilestone(729), { unit: 'year', count: 1, exact: false });
  assert.deepEqual(runMilestone(730), { unit: 'year', count: 2, exact: true });
});

test('runMilestone is monotonic: the milestone never goes back as the run grows', () => {
  const rank = { day: 0, week: 1, month: 2, year: 3 };
  let last = 0;
  for (let n = 1; n <= 1500; n += 1) {
    const m = runMilestone(n);
    const value = { day: m.count, week: m.count * 7, month: m.count * 30, year: m.count * 365 }[m.unit];
    assert.ok(value <= n, `${n}: ${m.unit} ${m.count} is already reached`);
    assert.ok(value >= last, `${n}: milestone value does not shrink`);
    assert.ok(rank[m.unit] >= 0);
    last = value;
  }
});

test('Czech lines: the days 2 to 6, a week, two and three weeks, months and years (the owner\'s wording of 21. 12. 2026)', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(lineOf), [
    'První den je za tebou.',
    'Druhý den je za tebou.',
    'Třetí den je za tebou.',
    'Čtvrtý den je za tebou.',
    'Pátý den je za tebou.',
    'Šestý den je za tebou.',
  ]);
  assert.equal(lineOf(7), 'Týden je za tebou.');
  assert.equal(lineOf(8), 'Týden a víc je za tebou.');
  assert.equal(lineOf(13), 'Týden a víc je za tebou.');
  assert.equal(lineOf(14), 'Dva týdny jsou za tebou.');
  assert.equal(lineOf(15), 'Dva týdny a víc jsou za tebou.');
  assert.equal(lineOf(21), 'Tři týdny jsou za tebou.');
  assert.equal(lineOf(29), 'Tři týdny a víc jsou za tebou.');
  assert.equal(lineOf(30), 'Měsíc je za tebou.');
  assert.equal(lineOf(45), 'Měsíc a víc je za tebou.');
  assert.equal(lineOf(60), 'Dva měsíce jsou za tebou.');
  assert.equal(lineOf(100), 'Tři měsíce a víc jsou za tebou.');
  assert.equal(lineOf(150), 'Pět měsíců je za tebou.');
  assert.equal(lineOf(360), 'Dvanáct měsíců je za tebou.');
  assert.equal(lineOf(365), 'Rok je za tebou.');
  assert.equal(lineOf(400), 'Rok a víc je za tebou.');
  assert.equal(lineOf(730), 'Dva roky jsou za tebou.');
  assert.equal(lineOf(1825), 'Pět let je za tebou.');
});

test('the milestone line differs on every day up to the first month where the milestone changes (no repeats across a milestone)', () => {
  const lines = [];
  for (let n = 1; n <= 30; n += 1) lines.push(lineOf(n));
  // 1-6 are all different, 7 is new, 8-13 repeat "Týden a víc" on purpose (same milestone), 14 is new, 21 is new, 30 is new
  for (const n of [1, 2, 3, 4, 5, 6, 7, 14, 21, 30]) assert.equal(lines.indexOf(lineOf(n)), n - 1, `day ${n} starts a new line`);
  // days 1-6, 7, "a week and more" (8-13), 14, 15-20, 21, 22-29, 30
  assert.equal(new Set(lines).size, 13, 'distinct lines in the first month');
});

test('the Czech line never mentions the first day after day 1 and every line ends with a full stop', () => {
  for (let n = 2; n <= 400; n += 1) {
    const line = lineOf(n);
    assert.ok(!/^První/.test(line), `${n}: ${line}`);
    assert.ok(line.endsWith('za tebou.'), `${n}: ${line}`);
  }
});

test('English working translation reads naturally, with the level names and the home texts in English (L1)', () => {
  const i18n = createI18n(LOCALES, 'en');
  const line = (n) => i18n.msg.body.avatar.run(runMilestone(n));
  assert.equal(line(2), 'The second day is behind you.');
  assert.equal(line(6), 'The sixth day is behind you.');
  assert.equal(line(7), 'One week is behind you.');
  assert.equal(line(10), 'More than one week is behind you.');
  assert.equal(line(14), 'Two weeks are behind you.');
  assert.equal(line(16), 'More than two weeks are behind you.');
  assert.equal(line(30), 'One month is behind you.');
  assert.equal(line(90), 'Three months are behind you.');
  assert.equal(line(365), 'One year is behind you.');
  assert.equal(line(1095), 'Three years are behind you.');
  assert.equal(i18n.msg.body.avatar.notes.fireplace, 'The fireplace is bigger.');
  assert.equal(i18n.msg.body.avatar.notes.item('X'), 'New in the home: X.');
  assert.equal(i18n.msg.body.avatar.tiers.flame.name, 'Little flame');
  assert.equal(i18n.msg.body.avatar.notes.flame(i18n.msg.body.avatar.tiers.flame.name), 'The flame has grown to the level “Little flame”.');
  assert.equal(i18n.msg.world.names.med_097, 'Straw mattress');
});

test('HEARTH_DAYS agree with the layers of the home picture (a layer from picture day D is there after D - 1 completed days)', () => {
  const fromDay = (id) => SCENE_SLOTS.find((slot) => slot.id === id).fromDay;
  assert.equal(HEARTH_DAYS.firewood, fromDay('firewood') - 1);
  assert.equal(HEARTH_DAYS.platform, fromDay('hearth_base') - 1);
  const grand = SCENE_SLOTS.find((slot) => slot.id === 'fireplace').variants.find((variant) => variant.asset === 'fireplace_grand');
  assert.equal(HEARTH_DAYS.fireplace, grand.fromDay - 1);
});

test('hearth notes name the real changes: the flame level on its own day, the firewood, the bigger fireplace, the stone platform', () => {
  assert.deepEqual(notesOf(7), [{ kind: 'flame', tierId: 'flame' }, { kind: 'firewood' }]);
  assert.deepEqual(notesOf(13), [{ kind: 'fireplace' }]);
  assert.deepEqual(notesOf(29), [{ kind: 'platform' }]);
  assert.deepEqual(notesOf(30), [{ kind: 'flame', tierId: 'steady' }]);
  assert.deepEqual(notesOf(90), [{ kind: 'flame', tierId: 'bright' }]);
  assert.deepEqual(notesOf(365), [{ kind: 'flame', tierId: 'beacon' }]);
  // a hearth change excludes the "item of the day" line, so the second line is never a list of three things
  for (const n of [7, 13, 29, 30]) assert.ok(!notesOf(n).some((note) => note.kind === 'item'), `day ${n}`);
});

test('days 2 to 6 have no change of the fire: the second line is the object that arrived in the home, as the picture shows it', () => {
  const expected = { 2: 'pillow', 3: 'wall_shelf', 4: 'lantern', 5: 'herb_pot', 6: 'wooden_bed' };
  for (const [n, id] of Object.entries(expected)) assert.deepEqual(notesOf(Number(n)), [{ kind: 'item', itemId: id }], `day ${n}`);
  // the flame level of days 2 to 6 is the first one since day 1: it does not "grow" on any of them
  for (let n = 1; n <= 6; n += 1) assert.ok(!notesOf(n).some((note) => note.kind === 'flame'), `day ${n}`);
});

test('every object of the home that arrives after the first day gets a line on its day, with a name', () => {
  const tierDays = new Set(AVATAR_TIERS.map((tier) => tier.from));
  const hearthDays = new Set(Object.values(HEARTH_DAYS));
  const itemName = (id) => cs.scene.items[id].name;
  for (let n = 2; n <= SCENE_LAST_DAY - SCENE_FIRST_DAY + 1; n += 1) {
    const notes = notesOf(n);
    if (tierDays.has(n) || hearthDays.has(n)) continue;
    assert.equal(notes.length, 1, `day ${n}`);
    assert.equal(notes[0].kind, 'item', `day ${n}`);
    assert.ok(itemName(notes[0].itemId), `day ${n} has a name`);
    assert.ok(SCENE_ITEMS.some((item) => item.id === notes[0].itemId));
  }
  // beyond the last object of the home there is nothing to say
  for (const n of [31, 32, 45, 60, 91, 180, 366]) assert.deepEqual(notesOf(n), [], `day ${n}`);
});

test('after a lapse nothing is claimed that did not happen: the flame level and the home keep their higher level', () => {
  // run day 7 again, but the flame is already "steady" and the home is at day 40: the fire did not grow today
  assert.deepEqual(dayNotes({ days: 7, homeDays: 40, tierId: 'steady' }), []);
  // run day 2 with the home further on: no "arrived today" line
  assert.deepEqual(dayNotes({ days: 2, homeDays: 12, tierId: 'flame' }), []);
  // run day 13 with the home still behind: the fireplace is not bigger yet
  assert.deepEqual(dayNotes({ days: 13, homeDays: 9, tierId: 'flame' }), []);
  // the flame level of a long-ago lapse starts "today" only if its own day equals today's run day
  assert.deepEqual(dayNotes({ days: 30, homeDays: 31, tierId: 'steady' }), [{ kind: 'flame', tierId: 'steady' }]);
  assert.deepEqual(dayNotes({ days: 30, homeDays: 31, tierId: 'bright' }), []);
});

test('no run yet, or less than a day: no notes', () => {
  assert.deepEqual(dayNotes({ days: 0, homeDays: 0, tierId: 'spark' }), []);
  assert.deepEqual(dayNotes({ days: undefined, homeDays: undefined, tierId: 'spark' }), []);
});

test('the notes have texts in Czech for each kind the domain can return', () => {
  for (const kind of ['firewood', 'fireplace', 'platform']) assert.ok(cs.body.avatar.notes[kind].endsWith('.'), kind);
  assert.equal(cs.body.avatar.notes.flame('Plamínek'), 'Plamen vyrostl na úroveň „Plamínek“.');
  assert.equal(cs.body.avatar.notes.item('Polštář'), 'V domě přibylo: Polštář.');
  assert.ok(cs.body.avatar.tiers.spark.text, 'the first flame level keeps its own sentence (no run yet)');
});
