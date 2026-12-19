// Virtual bar rules (MRD FR-10, FR-11, 4.4). Pure: no DOM, storage or clock.
// Every entry is a VIRTUAL, indicative portion the user chose not to order. Nothing here
// measures real consumption or verified savings, and nothing touches daily check-ins.

import { barEntryTotals } from '../core-adapter.js';
import { addMonths } from './achievements.js';
import { addDays, localDateFromTimestamp } from './streak.js';

export const DEFAULT_CURRENCY = 'CZK';
export const DRINK_TYPES = Object.freeze(['beer', 'wine', 'spirit', 'cider', 'cocktail', 'other']);

// Editable starting values (MRD FR-18: defaults are not the user's reality). Names and prices
// follow the owner's original counter; ABV and volume are rough placeholders.
export const PRESET_DRINKS = Object.freeze([
  { name: 'Desítka', type: 'beer', abv_percent: 3.5, volume_ml: 500, price: 14 },
  { name: 'Ležáček', type: 'beer', abv_percent: 4.8, volume_ml: 500, price: 30 },
  { name: 'Speciálek', type: 'beer', abv_percent: 5.5, volume_ml: 500, price: 40 },
  { name: 'Craft', type: 'beer', abv_percent: 6, volume_ml: 500, price: 60 },
]);

/** Currencies offered in the settings (any other ISO 4217 code stored in a profile is kept and shown too). */
export const CURRENCIES = Object.freeze(['CZK', 'EUR', 'USD', 'PLN', 'GBP']);

export function currencyOf(profile) {
  const code = profile?.settings?.currency;
  return typeof code === 'string' && /^[A-Z]{3}$/.test(code) ? code : DEFAULT_CURRENCY;
}

export function presetDrinks(newId) {
  return PRESET_DRINKS.map((drink) => ({ id: newId(), ...drink }));
}

function number(name, value) {
  const parsed = typeof value === 'number' ? value : Number(String(value ?? '').trim().replace(',', '.'));
  if (!Number.isFinite(parsed)) throw new RangeError(`${name} must be a number`);
  return parsed;
}

/** Drink definition from form values. Throws RangeError on values the schema would refuse. */
export function buildDrink(input, { existing = null, newId }) {
  const name = String(input.name ?? '').trim();
  if (name === '' || name.length > 60) throw new RangeError('name must be 1-60 characters');
  if (!DRINK_TYPES.includes(input.type)) throw new RangeError('unknown drink type');
  const abv = number('abv_percent', input.abv_percent);
  const volume = number('volume_ml', input.volume_ml);
  const price = number('price', input.price);
  if (abv < 0 || abv > 100) throw new RangeError('abv_percent must be 0-100');
  if (volume <= 0) throw new RangeError('volume_ml must be > 0');
  if (price < 0) throw new RangeError('price must be >= 0');
  return {
    id: existing?.id ?? newId(),
    name,
    type: input.type,
    abv_percent: abv,
    volume_ml: volume,
    price,
  };
}

/** RFC 3339 timestamp carrying the device's UTC offset, so the local date stays stable. */
export function localTimestamp(now) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new RangeError('Not a valid Date');
  const pad = (n, width = 2) => String(Math.abs(n)).padStart(width, '0');
  const offset = -now.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  return (
    `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` +
    `T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}` +
    `${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
  );
}

/** One tap = one virtual portion of `drink`. Derived values come from the core adapter. */
export function buildLogEntry({ drink, now, newId, count = 1 }) {
  const totals = barEntryTotals({
    count,
    volumeMl: drink.volume_ml,
    abvPercent: drink.abv_percent,
    price: drink.price,
  });
  return {
    id: newId(),
    timestamp: localTimestamp(now),
    drink_id: drink.id,
    count,
    grams_alcohol_virtual: totals.gramsAlcoholVirtual,
    money_saved: totals.moneySaved,
  };
}

// ---------------------------------------------------------------- periods

export const WINDOWS = Object.freeze([
  'today', 'yesterday', 'last7', 'last30', 'lastWeek', 'lastMonth', 'lastYear', 'last3Months', 'last365', 'total',
]);
export const MONEY_WINDOW_DAYS = Object.freeze([3, 7, 14, 30, 365]);

function mondayOf(date) {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(date, -weekday);
}

/** Inclusive [from, to] local-date range of a named window; `null` for "total". */
export function windowRange(id, today) {
  const lastDays = (n) => ({ from: addDays(today, -(n - 1)), to: today });
  switch (id) {
    case 'today': return lastDays(1);
    case 'yesterday': return { from: addDays(today, -1), to: addDays(today, -1) };
    case 'last7': return lastDays(7);
    case 'last30': return lastDays(30);
    case 'last365': return lastDays(365);
    case 'lastWeek': {
      const from = addDays(mondayOf(today), -7);
      return { from, to: addDays(from, 6) };
    }
    case 'lastMonth': {
      const first = `${today.slice(0, 7)}-01`;
      const from = addMonths(first, -1);
      return { from, to: addDays(first, -1) };
    }
    case 'lastYear': {
      const year = Number(today.slice(0, 4)) - 1;
      return { from: `${String(year).padStart(4, '0')}-01-01`, to: `${String(year).padStart(4, '0')}-12-31` };
    }
    case 'last3Months': return { from: addDays(addMonths(today, -3), 1), to: today };
    case 'total': return null;
    default: throw new RangeError(`Unknown window: ${id}`);
  }
}

/** Sums of portions, virtual grams and indicative money in `range` (entries after today ignored). */
export function totalsFor(log, range, today) {
  const sum = { portions: 0, grams: 0, money: 0 };
  for (const entry of log) {
    const date = localDateFromTimestamp(entry.timestamp);
    if (date > today) continue;
    if (range && (date < range.from || date > range.to)) continue;
    sum.portions += entry.count;
    sum.grams += entry.grams_alcohol_virtual;
    sum.money += entry.money_saved;
  }
  return sum;
}

/** Portions per day for the last `days` days, oldest first (for the chart). */
export function dailySeries(log, today, days = 7) {
  const series = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    series.push({ date, portions: totalsFor(log, { from: date, to: date }, today).portions });
  }
  return series;
}

export function moneyWindowRange(days, today) {
  if (!Number.isInteger(days) || days < 1) throw new RangeError('days must be a positive integer');
  return { from: addDays(today, -(days - 1)), to: today };
}
