import test from 'node:test';
import assert from 'node:assert/strict';

import {
  QUANTITIES, SYSTEMS, anchorFor, readCanonical, systemOf, toCanonical, toDisplay, unitLabel,
} from '../src/domain/units.js';

test('labels per quantity and system', () => {
  assert.deepEqual(SYSTEMS, ['metric', 'imperial']);
  assert.equal(unitLabel('weight', 'metric'), 'kg');
  assert.equal(unitLabel('weight', 'imperial'), 'lb');
  assert.equal(unitLabel('height', 'imperial'), 'in');
  assert.equal(unitLabel('volume', 'imperial'), 'fl oz');
  assert.throws(() => unitLabel('mass', 'metric'), RangeError);
  assert.throws(() => unitLabel('weight', 'martian'), RangeError);
});

test('known conversion values (exact definitions)', () => {
  assert.equal(toDisplay('weight', 70, 'imperial'), 154.3);
  assert.equal(toDisplay('height', 177.8, 'imperial'), 70);
  assert.equal(toDisplay('volume', 500, 'imperial'), 16.9);
  assert.equal(toDisplay('volume', 500, 'metric'), 500);
  assert.equal(toCanonical('weight', 154, 'imperial'), 69.85);
  assert.equal(toCanonical('height', 70, 'imperial'), 177.8);
  assert.equal(toCanonical('volume', 16, 'imperial'), 473.18);
  assert.equal(toCanonical('weight', 80.5, 'metric'), 80.5);
});

test('every quantity converts back within display rounding', () => {
  for (const quantity of QUANTITIES) {
    for (const canonical of [1, 33.3, 70, 177.8, 500]) {
      const back = toCanonical(quantity, toDisplay(quantity, canonical, 'imperial'), 'imperial');
      const step = { weight: 0.0454, height: 0.127, volume: 1.4787 }[quantity]; // half a display step
      assert.ok(Math.abs(back - canonical) <= step + 0.01, `${quantity} ${canonical} -> ${back}`);
    }
  }
});

test('non-finite numbers are refused', () => {
  assert.throws(() => toDisplay('weight', NaN, 'imperial'), RangeError);
  assert.throws(() => toCanonical('weight', Infinity, 'imperial'), RangeError);
});

test('systemOf defaults to metric for anything unknown', () => {
  assert.equal(systemOf(null), 'metric');
  assert.equal(systemOf({}), 'metric');
  assert.equal(systemOf({ settings: { unit_preference: 'imperial' } }), 'imperial');
  assert.equal(systemOf({ settings: { unit_preference: 'x' } }), 'metric');
});

test('an untouched field returns the stored canonical value exactly (no drift)', () => {
  const anchor = anchorFor('weight', 70, 'imperial');
  assert.equal(anchor.text, '154.3');
  assert.equal(readCanonical('weight', anchor.text, 'imperial', anchor), '70');
  // 154.3 lb typed afresh is NOT 70 kg exactly: that is what the anchor protects against.
  assert.notEqual(readCanonical('weight', '154.3', 'imperial', null), '70');
});

test('an edited or new field is converted; decimal comma accepted', () => {
  const anchor = anchorFor('height', '177.8', 'imperial');
  assert.equal(anchor.text, '70');
  assert.equal(readCanonical('height', '71', 'imperial', anchor), '180.34');
  assert.equal(readCanonical('weight', '154,5', 'imperial', null), '70.08');
  assert.equal(readCanonical('weight', ' 80,5 ', 'metric', null), '80.5');
});

test('empty means not provided; garbage throws', () => {
  assert.deepEqual(anchorFor('weight', '', 'imperial'), { text: '', canonical: '' });
  assert.deepEqual(anchorFor('weight', undefined, 'metric'), { text: '', canonical: '' });
  assert.equal(readCanonical('weight', '   ', 'imperial', null), '');
  assert.throws(() => readCanonical('weight', 'abc', 'imperial', null), RangeError);
});

test('metric display keeps the stored value as is', () => {
  const anchor = anchorFor('volume', 473.18, 'metric');
  assert.equal(anchor.text, '473.18');
  assert.equal(readCanonical('volume', '473.18', 'metric', anchor), '473.18');
});
