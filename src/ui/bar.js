// "Virtuální úspora" view (MRD FR-10, FR-11, 4.4). One tap = one virtual portion the user chose
// not to order. Nothing here records real consumption and nothing touches daily check-ins.
// Concept: the owner's original counter (drink tiles, one big button, period grids, 7-day chart).
// Build 32: the view opens with the indicative amount of the last 30 days, then the 7-day chart, then the add card.

import { compareText, intlDateTime, intlNumber, msg } from '../i18n/index.js';
import {
  STORE, deleteById, getAll, getMeta, getProfile, putRecord, saveProfile, setMeta,
} from '../data/db.js';
import {
  DRINK_TYPES, MONEY_WINDOW_DAYS, WINDOWS, buildDrink, buildLogEntry, currencyOf, dailySeries,
  moneyWindowRange, presetDrinks, totalsFor, windowRange,
} from '../domain/bar.js';
import { localDate } from '../domain/streak.js';
import { anchorFor, readCanonical, systemOf, toDisplay, unitLabel } from '../domain/units.js';
import { profileWithCurrency } from '../domain/today.js';
import { el, svg } from './dom.js';

const t = msg.bar;
const SELECTED_KEY = 'bar_selected_drink';
const CURRENCIES = Object.freeze(['CZK', 'EUR', 'USD', 'PLN', 'GBP']);
/** The hero shows the last 30 days (owner's decision, build 32). */
const HERO_DAYS = 30;

function newId() {
  return globalThis.crypto.randomUUID();
}

const numberFormat = intlNumber({ maximumFractionDigits: 1 });

function formatMoney(value, currency) {
  try {
    return intlNumber({
      style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${numberFormat.format(value)} ${currency}`;
  }
}

function weekdayShort(date) {
  const [year, month, day] = date.split('-').map(Number);
  return intlDateTime({ weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
}

function statTile(number, label, sub = '', accent = false) {
  const tile = el('div', { class: accent ? 'stat-item accent' : 'stat-item' });
  tile.append(el('div', { class: 'stat-number' }, number), el('div', { class: 'stat-label' }, label));
  if (sub) tile.append(el('div', { class: 'stat-sub' }, sub));
  return tile;
}

function chart(series) {
  const width = 320;
  const height = 150;
  const base = 120;
  const max = Math.max(1, ...series.map((d) => d.portions));
  const slot = width / series.length;
  const root = svg('svg', {
    viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img',
    'aria-label': t.chartLabel(series.map((d) => `${weekdayShort(d.date)} ${d.portions}`)),
  });
  series.forEach((day, index) => {
    const barHeight = Math.round((day.portions / max) * 90);
    const x = index * slot + slot * 0.2;
    root.append(
      svg('rect', { class: 'chart-bar', x, y: base - barHeight, width: slot * 0.6, height: barHeight, rx: 4 }),
      svg('text', { class: 'chart-value', x: x + slot * 0.3, y: base - barHeight - 5, 'text-anchor': 'middle' }, String(day.portions)),
      svg('text', { class: 'chart-label', x: x + slot * 0.3, y: base + 18, 'text-anchor': 'middle' }, weekdayShort(day.date))
    );
  });
  return root;
}

/** Size bucket of the big amount, so that a long string (a large sum, a long currency sign) still fits one screen width. */
function moneySize(text) {
  if (text.length <= 7) return 'l';
  if (text.length <= 10) return 'm';
  return 's';
}

/** The top of the view: the indicative virtual amount and the number of virtual portions of the last 30 days. */
function heroSection({ log, today, currency }) {
  const totals = totalsFor(log, moneyWindowRange(HERO_DAYS, today), today);
  const amount = formatMoney(totals.money, currency);
  return el(
    'section',
    { class: 'card bar-hero', id: 'bar-hero', 'aria-labelledby': 'bar-hero-h' },
    el('h3', { id: 'bar-hero-h' }, t.heroCaption),
    el('p', { class: 'hero-number', id: 'bar-hero-money', 'data-size': moneySize(amount) }, amount),
    el('p', { class: 'hero-portions', id: 'bar-hero-portions' }, t.heroPortions(totals.portions)),
    el('p', { class: 'muted', id: 'bar-hero-note' }, t.moneyNote)
  );
}

export function renderBar(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.bar.title));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const status = el('p', { id: 'bar-message', role: 'status' });
  const body = el('div', { id: 'bar-body' });
  container.append(status, body);
  const state = { editing: null, open: false, system: 'metric' }; // editing: null | 'new' | drink id

  const volumeText = (ml) => `${numberFormat.format(toDisplay('volume', ml, state.system))} ${unitLabel('volume', state.system)}`;

  async function refresh(message = '') {
    const today = localDate(new Date());
    const [drinks, log, profile, selectedStored] = await Promise.all([
      getAll(db, STORE.BAR_DRINKS),
      getAll(db, STORE.BAR_CONSUMPTION_LOG),
      getProfile(db),
      getMeta(db, SELECTED_KEY),
    ]);
    if (!body.isConnected) return;

    status.textContent = message;
    const currency = currencyOf(profile);
    state.system = systemOf(profile);
    drinks.sort((a, b) => compareText(a.name, b.name));
    const selected = drinks.find((drink) => drink.id === selectedStored) ?? drinks[0] ?? null;
    const byId = new Map(drinks.map((drink) => [drink.id, drink]));
    const sections = [heroSection({ log, today, currency })];

    // ---- tiles + the big button
    if (drinks.length === 0) {
      const presets = el('button', { type: 'button', id: 'bar-presets' }, t.usePresets);
      presets.addEventListener('click', () =>
        run(async () => {
          for (const drink of presetDrinks(newId)) await putRecord(db, STORE.BAR_DRINKS, drink);
          await refresh();
        })
      );
      sections.push(
        el('section', { class: 'card' }, el('p', { class: 'muted', id: 'bar-intro' }, t.intro), el('p', { id: 'bar-empty' }, t.noDrinks), el('p', { class: 'muted' }, t.presetsNote), presets)
      );
    } else {
      const group = el('div', { class: 'beer-selector', role: 'radiogroup', 'aria-label': t.pickLegend });
      for (const drink of drinks) {
        const isSelected = selected?.id === drink.id;
        const tile = el(
          'button',
          { type: 'button', role: 'radio', 'aria-checked': String(isSelected), class: isSelected ? 'beer-type active' : 'beer-type', 'data-id': drink.id },
          el('span', { class: 'beer-type-name' }, drink.name),
          el('span', { class: 'beer-type-desc' }, `${volumeText(drink.volume_ml)} · ${numberFormat.format(drink.abv_percent)} %`),
          el('span', { class: 'beer-type-price' }, formatMoney(drink.price, currency))
        );
        tile.addEventListener('click', () =>
          run(async () => {
            await setMeta(db, SELECTED_KEY, drink.id);
            await refresh();
          })
        );
        group.append(tile);
      }

      const add = el('button', { type: 'button', id: 'bar-add', class: 'big-button' }, t.add);
      add.addEventListener('click', () =>
        run(async () => {
          await putRecord(db, STORE.BAR_CONSUMPTION_LOG, buildLogEntry({ drink: selected, now: new Date(), newId }));
          await refresh(t.added(selected.name));
        })
      );

      const actions = [add];
      const last = [...log].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0];
      if (last) {
        const undo = el('button', { type: 'button', id: 'bar-undo', class: 'secondary' }, t.undo);
        undo.addEventListener('click', () =>
          run(async () => {
            await deleteById(db, STORE.BAR_CONSUMPTION_LOG, last.id);
            await refresh(t.undone);
          })
        );
        actions.push(undo);
      }
      sections.push(
        el('section', { class: 'card', 'aria-labelledby': 'bar-chart-h' }, el('h3', { id: 'bar-chart-h' }, t.chartHeading), chart(dailySeries(log, today, 7))),
        el('section', { class: 'card', id: 'bar-add-card' }, el('p', { class: 'muted', id: 'bar-intro' }, t.intro), group, el('p', { class: 'actions' }, ...actions))
      );

      // ---- period grids (all windows of the original) + money + chart
      const counts = el('div', { class: 'stats-grid', id: 'bar-stats' });
      for (const id of WINDOWS) {
        const totals = totalsFor(log, windowRange(id, today), today);
        counts.append(
          statTile(String(totals.portions), t.windows[id], t.grams(numberFormat.format(totals.grams)), id === 'total')
        );
      }
      const money = el('div', { class: 'stats-grid', id: 'bar-money' });
      for (const days of MONEY_WINDOW_DAYS) {
        const totals = totalsFor(log, moneyWindowRange(days, today), today);
        money.append(statTile(formatMoney(totals.money, currency), t.moneyWindow(days), '', days === 365));
      }
      sections.push(
        el('section', { class: 'card', 'aria-labelledby': 'bar-stats-h' }, el('h3', { id: 'bar-stats-h' }, t.statsHeading), counts),
        el(
          'section', { class: 'card', 'aria-labelledby': 'bar-money-h' },
          el('h3', { id: 'bar-money-h' }, t.moneyHeading), money, el('p', { class: 'muted' }, t.moneyNote)
        )
      );
    }

    // ---- drinks and currency
    sections.push(editorSection({ drinks, log, byId, currency }));

    // ---- BAC notice (MRD 12.11)
    if (!ctx.core?.BAC_UI_ENABLED) {
      sections.push(
        el('section', { class: 'card', id: 'bac-pending', 'aria-labelledby': 'bac-h' }, el('h3', { id: 'bac-h' }, t.bacHeading), el('p', {}, t.bacPending))
      );
    }
    body.replaceChildren(...sections);
  }

  function editorSection({ drinks, log, currency }) {
    const details = el('details', { class: 'card', id: 'bar-editor', open: state.open || state.editing !== null }, el('summary', {}, t.settingsSummary));
    details.addEventListener('toggle', () => {
      state.open = details.open;
    });

    const select = el('select', { id: 'bar-currency' });
    for (const code of new Set([...CURRENCIES, currency])) {
      select.append(el('option', { value: code, selected: code === currency }, code));
    }
    select.addEventListener('change', () =>
      run(async () => {
        await saveProfile(db, profileWithCurrency(await getProfile(db), select.value));
        await refresh(t.currencySaved);
      })
    );
    details.append(el('p', {}, el('label', { for: 'bar-currency' }, `${t.currencyLabel}: `), select));

    const list = el('ul', { class: 'plain-list' });
    for (const drink of drinks) {
      const edit = el('button', { type: 'button', class: 'secondary', 'data-edit': drink.id }, t.edit);
      edit.addEventListener('click', () => {
        state.editing = drink.id;
        refresh().catch(fail);
      });
      const remove = el('button', { type: 'button', class: 'secondary', 'data-remove': drink.id }, t.remove);
      remove.addEventListener('click', () =>
        run(async () => {
          if (log.some((entry) => entry.drink_id === drink.id)) {
            await refresh(t.removeBlocked);
            return;
          }
          await deleteById(db, STORE.BAR_DRINKS, drink.id);
          await refresh(t.removed);
        })
      );
      list.append(
        el('li', { class: 'drink-row' }, el('span', {}, `${drink.name} (${t.typeLabels[drink.type]}, ${t.drinkMeta(volumeText(drink.volume_ml), numberFormat.format(drink.abv_percent), formatMoney(drink.price, currency))})`), el('span', { class: 'actions' }, edit, remove))
      );
    }
    if (drinks.length > 0) details.append(list);

    if (state.editing === null) {
      const addNew = el('button', { type: 'button', id: 'bar-new-drink', class: 'secondary' }, t.addDrink);
      addNew.addEventListener('click', () => {
        state.editing = 'new';
        refresh().catch(fail);
      });
      details.append(addNew);
    } else {
      const existing = drinks.find((drink) => drink.id === state.editing) ?? null;
      details.append(drinkForm(existing));
    }
    return details;
  }

  function drinkForm(existing) {
    const form = el('form', { id: 'bar-drink-form', 'aria-labelledby': 'bar-drink-h' });
    const type = el('select', { id: 'drink-type', name: 'type' });
    for (const value of DRINK_TYPES) {
      type.append(el('option', { value, selected: (existing?.type ?? 'beer') === value }, t.typeLabels[value]));
    }
    const volumeAnchor = anchorFor('volume', existing?.volume_ml ?? '', state.system);
    const field = (id, label, value, mode = 'text') =>
      el('p', {}, el('label', { for: id }, label), el('br'), el('input', { id, name: id, type: 'text', inputmode: mode, value: value ?? '', required: true }));
    form.append(
      el('h4', { id: 'bar-drink-h' }, existing ? t.drinkHeadingEdit : t.drinkHeadingNew),
      field('name', t.fieldName, existing?.name),
      el('p', {}, el('label', { for: 'drink-type' }, t.fieldType), el('br'), type),
      field('abv_percent', t.fieldAbv, existing?.abv_percent, 'decimal'),
      field('volume_ml', t.fieldVolume(unitLabel('volume', state.system)), volumeAnchor.text, 'decimal'),
      field('price', t.fieldPrice, existing?.price, 'decimal')
    );
    const cancel = el('button', { type: 'button', class: 'secondary' }, msg.today.cancel);
    cancel.addEventListener('click', () => {
      state.editing = null;
      refresh().catch(fail);
    });
    form.append(el('p', { class: 'actions' }, el('button', { type: 'submit' }, t.saveDrink), cancel));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const values = {
        name: form.elements.name.value,
        type: form.elements.type.value,
        abv_percent: form.elements.abv_percent.value,
        volume_ml: readCanonical('volume', form.elements.volume_ml.value, state.system, volumeAnchor),
        price: form.elements.price.value,
      };
      run(async () => {
        await putRecord(db, STORE.BAR_DRINKS, buildDrink(values, { existing, newId }));
        state.editing = null;
        await refresh(t.drinkSaved);
      });
    });
    return form;
  }

  async function run(action) {
    try {
      await action();
    } catch {
      // Never echo values (MRD 6.2).
      if (body.isConnected) status.textContent = t.failed;
    }
  }

  function fail() {
    if (body.isConnected) status.textContent = msg.today.loadFailed;
  }

  refresh().catch(fail);
}
