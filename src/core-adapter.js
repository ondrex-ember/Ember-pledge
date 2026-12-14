// Thin adapter over core/core.mjs (MRD 7.1).
// Only functions whose output is approved for the UI are exposed here.
// core.mjs itself stays untouched and is the single source of truth for the maths.

import { gramsFromDrink } from '../core/core.mjs';

// MRD 12.14 is closed: core.mjs divides by TBW without the 0.844 factor, a deliberate
// convention (about 18.5 % higher than the source document, see MRD 5.1). Whether the UI
// needs a blood-concentration estimate at all is still open (MRD 12.11), so
// watsonTBW / widmarkPeakGPerL / eliminate / hoursToZero / toPromile are deliberately
// NOT re-exported. Flip this flag (and the exports) only after that decision.
export const BAC_UI_ENABLED = false;

function requireFiniteNonNegative(name, value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite number >= 0`);
  }
}

/**
 * Virtual-bar totals for one consumption-log entry (MRD FR-11).
 * Both values are virtual / indicative and must be labelled as such in the UI.
 *
 * @param {{count:number, volumeMl:number, abvPercent:number, price:number}} entry
 * @returns {{gramsAlcoholVirtual:number, moneySaved:number}}
 */
export function barEntryTotals({ count, volumeMl, abvPercent, price }) {
  requireFiniteNonNegative('count', count);
  requireFiniteNonNegative('price', price);
  return {
    gramsAlcoholVirtual: gramsFromDrink(volumeMl, abvPercent, count),
    moneySaved: count * price,
  };
}
