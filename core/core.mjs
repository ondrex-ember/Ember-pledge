/**
 * Dependency-free calculation primitives for the abstinence PWA.
 * Values are estimates for informational use, not medical or safety decisions.
 */

const ETHANOL_DENSITY_G_PER_ML = 0.789;
const BLOOD_WATER_W_V_KG_PER_L = 0.844;
const TO_PROMILE_G_PER_L_DIVISOR = 1.055;

function requireFinite(name, value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

function requireNonNegative(name, value) {
  requireFinite(name, value);
  if (value < 0) throw new RangeError(`${name} must be non-negative`);
}

function requirePositive(name, value) {
  requireFinite(name, value);
  if (value <= 0) throw new RangeError(`${name} must be positive`);
}

/** Pure ethanol mass in grams: volume (mL) × ABV (%) × density × count. */
export function gramsFromDrink(volumeMl, abvPercent, count = 1) {
  requireNonNegative('volumeMl', volumeMl);
  requireFinite('abvPercent', abvPercent);
  if (abvPercent < 0 || abvPercent > 100) {
    throw new RangeError('abvPercent must be between 0 and 100');
  }
  requireNonNegative('count', count);
  return volumeMl * (abvPercent / 100) * ETHANOL_DENSITY_G_PER_ML * count;
}

/** Watson adult TBW estimate in litres; equations are available for male/female only. */
export function watsonTBW({ sex, ageYears, heightCm, weightKg } = {}) {
  if (sex !== 'male' && sex !== 'female') {
    throw new RangeError('sex must be "male" or "female" for the available Watson equation');
  }
  requireFinite('ageYears', ageYears);
  if (ageYears < 0 || ageYears > 130) {
    throw new RangeError('ageYears must be between 0 and 130');
  }
  requirePositive('heightCm', heightCm);
  requirePositive('weightKg', weightKg);
  const tbw = sex === 'male'
    ? 2.447 - 0.09516 * ageYears + 0.1074 * heightCm + 0.3362 * weightKg
    : -2.097 + 0.1069 * heightCm + 0.2466 * weightKg;
  if (!(tbw > 0) || !Number.isFinite(tbw)) {
    throw new RangeError('Watson equation produced a non-positive TBW');
  }
  return tbw;
}

/**
 * Estimated peak concentration in g/L from ethanol mass and TBW in litres.
 * Convention B: derive g/kg from blood-water mass using 0.844 kg/L, then
 * express that concentration per litre of blood water (same factor); factors
 * cancel, yielding g/L = gramsAlcohol / tbwL.
 */
export function widmarkPeakGPerL(gramsAlcohol, tbwL) {
  requireNonNegative('gramsAlcohol', gramsAlcohol);
  requirePositive('tbwL', tbwL);
  const bloodWaterMassKg = tbwL * BLOOD_WATER_W_V_KG_PER_L;
  const concentrationGPerKg = gramsAlcohol / bloodWaterMassKg;
  return concentrationGPerKg * BLOOD_WATER_W_V_KG_PER_L;
}

/** Linear elimination floor: max(0, BAC − beta × elapsed hours). */
export function eliminate(bacGPerL, hours, betaGPerLH) {
  requireNonNegative('bacGPerL', bacGPerL);
  requireNonNegative('hours', hours);
  requireNonNegative('betaGPerLH', betaGPerLH);
  return Math.max(0, bacGPerL - betaGPerLH * hours);
}

/** Time to reach zero under a constant positive elimination rate; zero BAC => 0. */
export function hoursToZero(bacGPerL, betaGPerLH) {
  requireNonNegative('bacGPerL', bacGPerL);
  requireNonNegative('betaGPerLH', betaGPerLH);
  if (bacGPerL === 0) return 0;
  if (betaGPerLH === 0) return Infinity;
  return bacGPerL / betaGPerLH;
}

/** Convert g/L to ‰ under convention B. This is the sole 1.055 division. */
export function toPromile(gPerL) {
  requireNonNegative('gPerL', gPerL);
  return gPerL / TO_PROMILE_G_PER_L_DIVISOR;
}

/** Saturating recovery curve; null parameters mean not modelled, never guessed. */
export function recoveryFraction(tauDays, daysSince, rmax) {
  if (tauDays === null || rmax === null) return null;
  requirePositive('tauDays', tauDays);
  requireNonNegative('daysSince', daysSince);
  requireFinite('rmax', rmax);
  if (rmax < 0 || rmax > 1) throw new RangeError('rmax must be between 0 and 1');
  return rmax * (1 - Math.exp(-daysSince / tauDays));
}
