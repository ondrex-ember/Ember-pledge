// Unit systems (metric / imperial) for weight, height and drink volume (MRD 12.12, 12.21).
// Data is ALWAYS stored canonically: kg, cm, ml. Only the display and typed input convert.
// Pure functions: no DOM, no storage. Alcohol amounts stay in grams in both systems.

export const SYSTEMS = Object.freeze(['metric', 'imperial']);

// Canonical units per one display unit. Exact definitions: 1 lb = 0.45359237 kg,
// 1 in = 2.54 cm, 1 US fl oz = 29.5735295625 ml.
const SPEC = Object.freeze({
  weight: Object.freeze({ metric: { label: 'kg', factor: 1 }, imperial: { label: 'lb', factor: 0.45359237 } }),
  height: Object.freeze({ metric: { label: 'cm', factor: 1 }, imperial: { label: 'in', factor: 2.54 } }),
  volume: Object.freeze({ metric: { label: 'ml', factor: 1 }, imperial: { label: 'fl oz', factor: 29.5735295625 } }),
});

export const QUANTITIES = Object.freeze(Object.keys(SPEC));

const round = (value, decimals) => {
  const scale = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * scale) / scale;
};

function spec(quantity, system) {
  const found = SPEC[quantity]?.[system];
  if (!found) throw new RangeError('unknown quantity or unit system');
  return found;
}

/** Stored preference -> a known system ('metric' when absent or unknown). */
export function systemOf(profile) {
  const value = profile?.settings?.unit_preference;
  return SYSTEMS.includes(value) ? value : 'metric';
}

export function unitLabel(quantity, system) {
  return spec(quantity, system).label;
}

/** Canonical number -> number in the display system (imperial rounded to 1 decimal). */
export function toDisplay(quantity, canonical, system) {
  const { factor } = spec(quantity, system);
  if (!Number.isFinite(canonical)) throw new RangeError('not a number');
  return system === 'metric' ? canonical : round(canonical / factor, 1);
}

/** Number typed in the display system -> canonical (kg / cm / ml, 2 decimals). */
export function toCanonical(quantity, displayed, system) {
  const { factor } = spec(quantity, system);
  if (!Number.isFinite(displayed)) throw new RangeError('not a number');
  return round(displayed * factor, 2);
}

function parse(text) {
  const parsed = Number(String(text).trim().replace(',', '.'));
  if (!Number.isFinite(parsed)) throw new RangeError('not a number');
  return parsed;
}

/**
 * A field value as it is shown, remembered together with the canonical value it came from.
 * Re-saving an untouched field therefore returns the stored value exactly (no rounding drift
 * from metric -> imperial -> metric).
 * @returns {{text:string, canonical:string}}  both '' when there is no value
 */
export function anchorFor(quantity, canonical, system) {
  if (canonical === '' || canonical === null || canonical === undefined) return { text: '', canonical: '' };
  const value = typeof canonical === 'number' ? canonical : parse(canonical);
  return { text: String(toDisplay(quantity, value, system)), canonical: String(value) };
}

/**
 * Canonical value (as a string, '' = not provided) of what the user sees/typed.
 * Unchanged text returns the anchored canonical value; anything else is converted.
 * Throws RangeError for text that is not a number.
 */
export function readCanonical(quantity, text, system, anchor = null) {
  const trimmed = String(text ?? '').trim();
  if (trimmed === '') return '';
  if (anchor && trimmed === anchor.text) return anchor.canonical;
  const value = parse(trimmed);
  return String(system === 'metric' ? value : toCanonical(quantity, value, system));
}
