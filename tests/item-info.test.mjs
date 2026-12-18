// The detail of an object of Můj svět (docs/MRD.md 4.6g, 12.32): what the domain says about one object and the
// working descriptions of the first 31 days.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, catalogEntry } from '../src/domain/catalog.js';
import { daysNeeded } from '../src/domain/scene.js';
import { itemInfo, isDrawn } from '../src/domain/world.js';
import { cs } from '../src/i18n/cs.js';

const t = cs.world;
const DESCRIBED_DAYS = 31;

// Words that would turn a plain description into a claim about the body or about drinking (MRD 1.4, 12.3).
const FORBIDDEN = /léč|zdrav|těl|účin|alkohol|víno|vína|piv[oae]\b|lihovin|kalori|nemoc|uklidň|zklidň|relax|zotav|bezpečn|spán|spát/i;

test('every object of days 1-31 has a description, and no other id has one by mistake', () => {
  const first = CATALOG.slice(0, DESCRIBED_DAYS).map((entry) => entry.id);
  for (const id of first) assert.equal(typeof t.descriptions[id], 'string', `${id} has a description`);
  for (const id of Object.keys(t.descriptions)) assert.ok(catalogEntry(id), `${id} is a catalog id`);
  assert.deepEqual(Object.keys(t.descriptions).sort(), [...first].sort());
});

test('descriptions are short plain sentences, in working wording, without claims about the body or drinking', () => {
  for (const [id, text] of Object.entries(t.descriptions)) {
    assert.ok(text.length >= 40 && text.length <= 280, `${id} length ${text.length}`);
    assert.equal(text, text.trim(), `${id} trimmed`);
    assert.ok(!/\s{2,}/.test(text), `${id} single spaces`);
    assert.match(text, /\.$/, `${id} ends with a full stop`);
    assert.ok(!FORBIDDEN.test(text), `${id} uses a forbidden word: ${FORBIDDEN.exec(text)?.[0]}`);
    const sentences = text.split(/(?<=\.)\s+/).length;
    assert.ok(sentences >= 1 && sentences <= 3, `${id} has ${sentences} sentences`);
  }
  assert.match(t.modal.workingNote, /pracovní znění/, 'the modal says the texts are working wording');
});

test('the description of an object does not repeat its name as the whole text', () => {
  for (const [id, text] of Object.entries(t.descriptions)) {
    assert.notEqual(text.toLowerCase(), catalogEntry(id).name.toLowerCase());
  }
});

test('itemInfo: unknown and locked objects have no detail, an object that is there has one', () => {
  assert.equal(itemInfo('nope', { days: 400 }), null);
  assert.equal(itemInfo(undefined, { days: 400 }), null);
  assert.equal(itemInfo('med_097', { days: 0 })?.entry.day, 1, 'day 1 is there from the first moment');
  const second = CATALOG[1];
  assert.equal(itemInfo(second.id, { days: daysNeeded(second.day) - 1 }), null, 'one day early: locked');
  assert.equal(itemInfo(second.id, { days: daysNeeded(second.day) })?.entry.id, second.id);
  for (const bad of [NaN, -3, undefined, null, 'x']) assert.equal(itemInfo(second.id, { days: bad }), null, String(bad));
  assert.equal(itemInfo(CATALOG.at(-1).id, { days: 364 })?.entry.day, 365);
  assert.equal(itemInfo(CATALOG.at(-1).id, { days: 363 }), null);
});

test('itemInfo gives the zone, the group, whether the home draws it and the home object', () => {
  for (const entry of CATALOG) {
    const info = itemInfo(entry.id, { days: 364 });
    assert.equal(info.entry, entry);
    assert.equal(info.zone, entry.zone);
    assert.equal(info.group, entry.group);
    assert.equal(info.drawn, isDrawn(entry));
    assert.ok(t.zones[info.zone], `${entry.id} zone label`);
    assert.ok(t.groups[info.group], `${entry.id} group label`);
    if (info.home) assert.equal(typeof cs.scene.items[info.home.id].effect, 'string', `${entry.id} effect`);
  }
  assert.equal(itemInfo('med_097', { days: 0 }).drawn, true, 'Slamník is the straw bed of the base');
  assert.equal(itemInfo('med_097', { days: 0 }).home, null, 'day 1 has no extra home object');
});

test('the place line is "zóna • skupina" and the day line says the day of arrival', () => {
  assert.equal(t.modal.place(t.zones.house, t.groups.living), 'Dům • Světnice a ložnice');
  assert.equal(t.modal.place(t.zones.library, t.groups.library), 'Knihovna • Psací kout a knihovna');
  assert.match(t.modal.day(12), /Den příchodu: 12/);
  assert.match(t.modal.day(1), /Den příchodu: 1/);
  assert.ok(!/(přišel|přišla|dorazil|dorazila)/i.test(`${t.modal.day(1)} ${t.modal.day(12)}`), 'no gendered verb');
});
