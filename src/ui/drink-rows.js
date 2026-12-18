// Rows of real drinks for a relapse event (MRD 4.2a). Pure DOM: it only reads and writes
// form fields; the domain (src/domain/drinks.js) validates, the caller saves.
// A catalogue drink is chosen from the virtual bar's list (its values are copied by the
// domain); "Jiný nápoj" lets the user type a name and, optionally, volume and strength.

import { msg } from '../i18n/index.js';
import { toCanonical, unitLabel } from '../domain/units.js';
import { el } from './dom.js';

const t = msg.today.drinks;
const CUSTOM = '__custom';
let counter = 0;

function parse(text) {
  const parsed = Number(String(text).trim().replace(',', '.'));
  return String(text).trim() !== '' && Number.isFinite(parsed) ? parsed : null;
}

/**
 * @param {{catalog: {id:string,name:string,volume_ml:number,abv_percent:number}[], system?: 'metric'|'imperial', id: string}} options
 * @returns {{element: HTMLElement, read: () => object[]}}
 */
export function drinkRows({ catalog, system = 'metric', id }) {
  const rows = el('div', { id: `${id}-rows` });
  const add = el('button', { type: 'button', class: 'secondary', id: `${id}-add` }, t.add);
  const element = el(
    'fieldset',
    { id },
    el('legend', {}, t.legend),
    el('p', { class: 'muted' }, t.note),
    rows,
    add
  );

  function addRow() {
    counter += 1;
    const key = `${id}-${counter}`;
    const pick = el('select', { id: `${key}-pick`, name: 'pick' }, el('option', { value: '' }, '—'));
    for (const drink of catalog) {
      pick.append(el('option', { value: drink.id }, `${drink.name} (${drink.volume_ml} ml, ${drink.abv_percent} %)`));
    }
    pick.append(el('option', { value: CUSTOM }, t.custom));

    const count = el('input', { id: `${key}-count`, name: 'count', type: 'number', min: '0', step: '0.5', inputmode: 'decimal', value: '1' });
    const name = el('input', { id: `${key}-name`, name: 'name', type: 'text', maxlength: '60' });
    const volume = el('input', { id: `${key}-volume`, name: 'volume', type: 'text', inputmode: 'decimal' });
    const abv = el('input', { id: `${key}-abv`, name: 'abv', type: 'text', inputmode: 'decimal' });
    const custom = el(
      'div',
      { class: 'drink-custom', hidden: true },
      el('label', { for: `${key}-name` }, t.name), name,
      el('label', { for: `${key}-volume` }, t.volume(unitLabel('volume', system))), volume,
      el('label', { for: `${key}-abv` }, t.abv), abv
    );
    pick.addEventListener('change', () => {
      custom.hidden = pick.value !== CUSTOM;
    });

    const remove = el('button', { type: 'button', class: 'secondary' }, t.remove);
    const row = el(
      'div',
      { class: 'symptom-row drink-row' },
      el('label', { for: `${key}-pick` }, t.pick), pick,
      el('label', { for: `${key}-count` }, t.count), count,
      custom,
      remove
    );
    remove.addEventListener('click', () => row.remove());
    rows.append(row);
  }

  add.addEventListener('click', addRow);

  function read() {
    return [...rows.querySelectorAll('.drink-row')].map((row) => {
      const choice = row.querySelector('[name="pick"]').value;
      if (choice === '') return {}; // nothing chosen: an empty row, skipped by the domain
      const count = row.querySelector('[name="count"]').value;
      if (choice !== CUSTOM) return { drink_id: choice, count };
      const volumeText = row.querySelector('[name="volume"]').value;
      const volumeNumber = parse(volumeText);
      return {
        name: row.querySelector('[name="name"]').value,
        count,
        // typed in the display unit, stored in ml; an unreadable value is passed on to be refused
        volume_ml: volumeNumber === null ? volumeText : toCanonical('volume', volumeNumber, system),
        abv_percent: row.querySelector('[name="abv"]').value,
      };
    });
  }

  return { element, read };
}
