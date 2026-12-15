// Real drinks recorded with a relapse event (MRD 4.2a). Pure: no DOM, storage or clock.
//
// This is NOT the virtual bar (src/domain/bar.js): these are drinks the user actually had,
// saved as part of a relapse event (`relapse_events[].drinks`). Nothing is evaluated or
// scored here; the app only keeps what the user entered ("save everything").
//
// A drink from the bar catalogue is stored as a COPY (name, volume, strength) next to its
// `drink_id`, so editing or deleting the catalogue entry later never changes history.

export const MAX_NAME_LENGTH = 60;
export const MAX_COUNT = 1000;

function fail(code) {
  return Object.assign(new RangeError(`Drink rejected: ${code}`), { code });
}

const blank = (value) => value === undefined || value === null || String(value).trim() === '';

function number(value, code) {
  const parsed = typeof value === 'number' ? value : Number(String(value).trim().replace(',', '.'));
  if (!Number.isFinite(parsed)) throw fail(code);
  return parsed;
}

/**
 * Drinks from form rows.
 * Row: { drink_id?: string, name?: string, count: number|string, volume_ml?, abv_percent? }.
 * A row with a catalogue `drink_id` takes name, volume and strength from the catalogue; any
 * other row is a custom drink and needs a name. Completely empty rows are skipped.
 * @param {object[]} rows
 * @param {{catalog?: {id:string, name:string, volume_ml:number, abv_percent:number}[]}} [context]
 * @returns {{drink_id?:string, name:string, count:number, volume_ml?:number, abv_percent?:number}[]}
 * @throws {RangeError} with `.code` 'unknown_drink' | 'name' | 'count' | 'volume' | 'abv'
 */
export function buildDrinks(rows, { catalog = [] } = {}) {
  const drinks = [];
  for (const row of rows ?? []) {
    const empty =
      blank(row.drink_id) && blank(row.name) && blank(row.count) && blank(row.volume_ml) && blank(row.abv_percent);
    if (empty) continue;

    const count = blank(row.count) ? Number.NaN : number(row.count, 'count');
    if (!(count > 0 && count <= MAX_COUNT)) throw fail('count');

    if (!blank(row.drink_id)) {
      const known = catalog.find((drink) => drink.id === row.drink_id);
      if (!known) throw fail('unknown_drink');
      drinks.push({
        drink_id: known.id,
        name: known.name,
        count,
        volume_ml: known.volume_ml,
        abv_percent: known.abv_percent,
      });
      continue;
    }

    const name = String(row.name ?? '').trim();
    if (name === '' || name.length > MAX_NAME_LENGTH) throw fail('name');
    const drink = { name, count };
    if (!blank(row.volume_ml)) {
      const volume = number(row.volume_ml, 'volume');
      if (!(volume > 0)) throw fail('volume');
      drink.volume_ml = volume;
    }
    if (!blank(row.abv_percent)) {
      const abv = number(row.abv_percent, 'abv');
      if (abv < 0 || abv > 100) throw fail('abv');
      drink.abv_percent = abv;
    }
    drinks.push(drink);
  }
  return drinks;
}

/** Total portions in a list of drinks (0 for none). A plain sum; no conversion, no judgement. */
export function totalPortions(drinks) {
  return (drinks ?? []).reduce((sum, drink) => sum + drink.count, 0);
}
