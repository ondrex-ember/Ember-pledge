import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  gramsFromDrink, watsonTBW, widmarkPeakGPerL, eliminate, hoursToZero,
  toPromile, recoveryFraction,
} from './core.mjs';

const testCasesPath = fileURLToPath(new URL('../core_test_cases.json', import.meta.url));
const { cases } = JSON.parse(readFileSync(testCasesPath, 'utf8'));

for (const item of cases) {
  test(`reference case ${item.id}`, () => {
    const i = item.inputs;
    const tolerance = item.tolerance.absolute;
    const grams = i.ethanol_ml * i.ethanol_density_g_per_ml;
    let bac;
    if (item.method === 'widmark') {
      const tbwL = i.body_weight_kg * i.widmark_r;
      bac = eliminate(widmarkPeakGPerL(grams, tbwL), i.elapsed_hours, i.beta_g_per_l_h);
    } else if (item.method === 'watson_distribution_volume') {
      const tbwL = watsonTBW({
        sex: i.sex,
        ageYears: i.age_years,
        heightCm: i.height_cm,
        weightKg: i.weight_kg,
      });
      assert.ok(Math.abs(tbwL - item.expected.total_body_water_L) <= tolerance,
        `TBW expected ${item.expected.total_body_water_L}, got ${tbwL}`);
      bac = widmarkPeakGPerL(grams, tbwL);
    } else {
      assert.fail(`Unsupported reference method: ${item.method}`);
    }
    assert.ok(Math.abs(bac - item.expected.g_per_L) <= tolerance,
      `g/L expected ${item.expected.g_per_L}, got ${bac}`);
    const promile = toPromile(bac);
    assert.ok(Math.abs(promile - item.expected.promile) <= tolerance,
      `promile expected ${item.expected.promile}, got ${promile}`);
  });
}

test('drink mass uses schema naming-compatible inputs and count', () => {
  assert.ok(Math.abs(gramsFromDrink(500, 5, 2) - 39.45) < 1e-12);
  assert.equal(gramsFromDrink(0, 5), 0);
});

test('negative drink volume, invalid ABV/count and invalid profile values fail clearly', () => {
  assert.throws(() => gramsFromDrink(-1, 5), /volumeMl must be non-negative/);
  assert.throws(() => gramsFromDrink(10, 101), /abvPercent must be between 0 and 100/);
  assert.throws(() => gramsFromDrink(10, 5, -1), /count must be non-negative/);
  assert.throws(() => watsonTBW({ sex: 'male', ageYears: 30, heightCm: 180, weightKg: 0 }), /weightKg must be positive/);
  assert.throws(() => watsonTBW({ sex: 'male', ageYears: 131, heightCm: 180, weightKg: 80 }), /ageYears must be between 0 and 130/);
  assert.throws(() => watsonTBW({ sex: 'other', ageYears: 30, heightCm: 180, weightKg: 80 }), /sex must be/);
});

test('elimination and time-to-zero boundaries', () => {
  assert.equal(eliminate(0.2, 4, 0.1), 0);
  assert.equal(eliminate(1, 2, 0.15), 0.7);
  assert.equal(hoursToZero(0, 0.15), 0);
  assert.equal(hoursToZero(0.6, 0.15), 4);
  assert.equal(hoursToZero(0.6, 0), Infinity);
});

test('recovery curve leaves unspecified values null and saturates', () => {
  assert.equal(recoveryFraction(null, 30, null), null);
  assert.equal(recoveryFraction(10, 0, 0.8), 0);
  assert.ok(recoveryFraction(10, 1e6, 0.8) <= 0.8);
  assert.throws(() => recoveryFraction(0, 1, 0.8), /tauDays must be positive/);
});
