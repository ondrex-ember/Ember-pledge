import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGELOG } from '../src/changelog.js';
import {
  changelogProblems, compareVersions, describeEntry, formatDate, isIsoDate, sortedEntries,
} from '../src/domain/changelog.js';

const ok = { appVersion: '0.5.0', build: 18, released: false };

const entry = (over = {}) => ({
  version: '0.2.0', status: 'released', date: '2026-12-15', builds: [14, 14], title: { cs: 'T' }, features: { cs: ['f'] }, ...over,
});
const top = (over = {}) => entry({ version: '0.3.0', status: 'working', date: null, builds: [18, 18], ...over });

test('compareVersions orders numerically, not as text', () => {
  assert.ok(compareVersions('0.10.0', '0.9.0') > 0);
  assert.ok(compareVersions('0.1.0', '0.1.1') < 0);
  assert.equal(compareVersions('1.2.3', '1.2.3'), 0);
  assert.throws(() => compareVersions('1.2', '1.2.3'), /Invalid version/);
});

test('sortedEntries is newest first and does not mutate its input', () => {
  const input = [entry({ version: '0.2.0' }), entry({ version: '0.10.0' }), entry({ version: '0.9.0' })];
  assert.deepEqual(sortedEntries(input).map((e) => e.version), ['0.10.0', '0.9.0', '0.2.0']);
  assert.deepEqual(input.map((e) => e.version), ['0.2.0', '0.10.0', '0.9.0']);
});

test('formatDate gives the Czech day. month. year form and null for anything else', () => {
  assert.equal(formatDate('2026-12-16'), '16. 12. 2026');
  assert.equal(formatDate('2026-01-05'), '5. 1. 2026');
  assert.equal(formatDate(null), null);
  assert.equal(formatDate('16.12.2026'), null);
});

test('describeEntry reports release state, date text and build range', () => {
  assert.deepEqual(describeEntry(entry()), { released: true, dateText: '15. 12. 2026', first: 14, last: 14, isRange: false });
  assert.deepEqual(describeEntry(top()), { released: false, dateText: null, first: 18, last: 18, isRange: false });
  assert.equal(describeEntry(entry({ builds: [15, 17] })).isRange, true);
});

test('the bundled changelog is consistent with the version constants it ships with', async () => {
  const { APP_VERSION, BUILD, RELEASED } = await import('../src/version.js');
  assert.deepEqual(changelogProblems(CHANGELOG, { appVersion: APP_VERSION, build: BUILD, released: RELEASED }), []);
});

test('changelogProblems accepts a consistent history', () => {
  assert.deepEqual(changelogProblems([top({ version: '0.5.0' }), entry({ version: '0.4.0', builds: [16, 16] })], ok), []);
});

test('changelogProblems finds every kind of inconsistency', () => {
  const run = (list, ctx = ok) => changelogProblems(list, ctx).join(' | ');
  assert.match(run([]), /empty/);
  assert.match(run([top({ version: '0.5.0', date: '2026-12-17' })]), /working entry must have date null/);
  assert.match(run([top({ version: '0.5.0', status: 'released', date: null })], { ...ok, released: true }), /needs a date/);
  assert.match(run([top({ version: '0.5.0', features: { cs: [] } })]), /no features/);
  assert.match(run([top({ version: '0.5.0', features: ['f'] })]), /no features/);
  assert.match(run([top({ version: '0.5.0', title: 'T' })]), /missing title/);
  assert.match(run([top({ version: '0.5.0' }), entry({ version: '0.5.0', builds: [16, 16] })]), /not strictly descending/);
  assert.match(run([top({ version: '0.6.0' })]), /is not APP_VERSION/);
  assert.match(run([top({ version: '0.5.0', builds: [19, 19] })]), /BUILD is 18/);
  assert.match(run([top({ version: '0.5.0' })], { ...ok, released: true }), /does not match RELEASED/);
  assert.match(run([top({ version: '0.5.0', builds: [16, 18] }), entry({ version: '0.4.0', builds: [16, 16] })]), /not above the previous highest/);
  assert.match(run([top({ version: '0.5.0', builds: [18, 18] }), entry({ version: '0.4.0', builds: [16, 18] })]), /not above the previous highest|overlap/);
});

test('a reused historic build label is tolerated only when the entry says so', () => {
  const newer = entry({ version: '0.4.0', builds: [16, 16], labelReused: true });
  const older = entry({ version: '0.3.0', builds: [15, 17], labelReused: true });
  assert.deepEqual(changelogProblems([top({ version: '0.5.0' }), newer, older], ok), []);
  const strictOlder = entry({ version: '0.3.0', builds: [15, 17] });
  const strictNewer = entry({ version: '0.4.0', builds: [16, 16] });
  assert.match(changelogProblems([top({ version: '0.5.0' }), strictNewer, strictOlder], ok).join(' | '), /overlap/);
});

test('translations are optional but every language present must be complete in itself', () => {
  const run = (over) => changelogProblems([top({ version: '0.5.0', ...over })], ok).join(' | ');
  assert.equal(run({ title: { cs: 'T', en: 'Title' }, features: { cs: ['f'], en: ['feature'] } }), '');
  assert.match(run({ title: { cs: 'T', en: '' } }), /empty title \(en\)/);
  assert.match(run({ features: { cs: ['f'], en: [] } }), /invalid features \(en\)/);
  assert.match(run({ features: { cs: ['f'], en: ['ok', ''] } }), /invalid features \(en\)/);
  assert.match(run({ buildNote: { en: 'note' } }), /buildNote needs a cs text/);
  assert.equal(run({ buildNote: { cs: 'poznámka' } }), '');
});

test('describeEntry writes the date with the given renderer and isIsoDate guards it', () => {
  const render = (iso) => `<${iso}>`;
  assert.equal(describeEntry(entry(), render).dateText, '<2026-12-15>');
  assert.equal(describeEntry(top(), render).dateText, null);
  assert.equal(describeEntry(entry({ date: '15.12.2026' }), render).dateText, null);
  assert.equal(isIsoDate('2026-12-15'), true);
  assert.equal(isIsoDate('2026-1-5'), false);
  assert.equal(isIsoDate(null), false);
});
