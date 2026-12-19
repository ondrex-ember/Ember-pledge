// Profile form (MRD FR-01, FR-02, 4.1). Every field is optional; empty = not provided.
// Values are never echoed in messages. Rows for goals and drinking history are dynamic.
// Build 33: the four parts (Osobní údaje, Cíle, Historie pití, Zdravotní údaje) are rows that open in place, inside ONE
// form with ONE save button; a value that cannot be saved opens its own row. The pieces of the settings rows that
// belong to the profile (units and currency, warnings) are mounted here too and used by settings.js.

import { msg } from '../i18n/index.js';
import { getProfile, saveProfile } from '../data/db.js';
import {
  DRINK_KINDS, PERIODS, SEX_VALUES, UNITS, buildProfile, formValues, withoutPersonalData,
} from '../domain/profile.js';
import { CURRENCIES, currencyOf } from '../domain/bar.js';
import {
  parseThresholds, profileWithRiskWarnings, profileWithStreakWarnings, profileWithUnitPreference,
} from '../domain/profile.js';
import { profileWithCurrency } from '../domain/today.js';
import { anchorFor, readCanonical, systemOf, unitLabel } from '../domain/units.js';
import { el } from './dom.js';
import { foldRow } from './fold-row.js';

const t = msg.profile;
let uid = 0;
const nextId = (prefix) => `${prefix}-${(uid += 1)}`;

function field(label, control) {
  return el('p', {}, el('label', { for: control.id }, label), el('br'), control);
}

function input(name, value, { mode = 'text', maxlength } = {}) {
  return el('input', { id: nextId(name), name, type: 'text', inputmode: mode, value: value ?? '', maxlength });
}

function select(name, options, selected) {
  const node = el('select', { id: nextId(name), name });
  for (const [value, label] of options) node.append(el('option', { value, selected: value === selected }, label));
  return node;
}

function tri(name, label, value) {
  return field(label, select(name, Object.entries(t.triOptions), value));
}

/** A list of rows with an "add" button; `makeRow(values)` returns { node, read() }. The row it sits in names it. */
function rowsEditor({ id, hint, addLabel, rows, makeRow }) {
  const list = el('div', { id });
  const entries = [];
  const add = (values) => {
    const row = makeRow(values);
    const remove = el('button', { type: 'button', class: 'secondary' }, t.removeRow);
    const wrapper = el('div', { class: 'row-group' }, row.node, el('p', {}, remove));
    remove.addEventListener('click', () => {
      entries.splice(entries.indexOf(row), 1);
      wrapper.remove();
    });
    entries.push(row);
    list.append(wrapper);
  };
  rows.forEach(add);
  const addButton = el('button', { type: 'button', class: 'secondary', id: `${id}-add` }, addLabel);
  addButton.addEventListener('click', () => add(undefined));
  const section = el('div', {}, el('p', { class: 'muted' }, hint), list, el('p', {}, addButton));
  return { node: section, read: () => entries.map((row) => row.read()) };
}

// The values of a form with nothing filled in. Each part is checked alone against this, so the part that holds a bad
// value is known (the domain code stays as it is and never has to name a field).
const BLANK = Object.freeze({
  avatar_name: '', age: '', sex: '', weight_kg: '', height_cm: '', goals: [], drinking_history: [],
  liver_disease: '', diabetes: '', smoking: '', sleep: '', medications: '', other_health: '',
});
const SECTION_KEYS = Object.freeze(['personal', 'goals', 'history', 'health']);

/**
 * Profile form. Returns a controller: `setUnits(system)` re-expresses the values currently in the
 * form (saved or not) in another unit system without losing precision (see domain/units.js);
 * `setCurrency(code)` changes the currency shown beside the prices of the drinking history.
 * `onChange()` is called after the profile was saved or cleared (the header of the view shows the name).
 */
export function mountProfile(slot, { db }, say, { onChange } = {}) {
  const controller = { setUnits() {}, setCurrency() {} };
  if (!db) return controller;
  let desired = null; // latest system requested through the controller
  let desiredCurrency = null;
  let apply = null; // set by the current render
  let applyCurrency = null;
  // Which rows are open survives a save (the form is drawn again after it).
  const openState = { personal: true, goals: false, history: false, health: false };

  async function render() {
    const profile = await getProfile(db);
    if (!slot.isConnected) return;
    const v = formValues(profile);
    let currency = currencyOf(profile);
    let system = systemOf(profile);

    // Fields that hold a unit-dependent quantity; entries whose node left the page are skipped.
    const unitFields = [];
    const unitField = (quantity, name, labelOf, canonical) => {
      let anchor = anchorFor(quantity, canonical, system);
      const control = input(name, anchor.text, { mode: 'decimal' });
      const label = el('label', { for: control.id }, labelOf(unitLabel(quantity, system)));
      const node = el('p', {}, label, el('br'), control);
      const entry = {
        node,
        read: () => readCanonical(quantity, control.value, system, anchor),
        switchTo(next) {
          try {
            anchor = anchorFor(quantity, readCanonical(quantity, control.value, system, anchor), next);
            control.value = anchor.text;
          } catch {
            anchor = null; // not a number: leave the typed text for the user to fix
          }
          label.textContent = labelOf(unitLabel(quantity, next));
        },
      };
      unitFields.push(entry);
      return entry;
    };
    apply = (next) => {
      if (next === system) return;
      for (const entry of unitFields) if (entry.node.isConnected) entry.switchTo(next);
      system = next;
    };

    // The labels of the price fields name the currency; a change in the settings below updates them.
    const priceLabels = [];
    applyCurrency = (next) => {
      currency = next;
      for (const label of priceLabels) if (label.isConnected) label.textContent = `${t.price} (${currency})`;
    };

    const avatar = input('avatar_name', v.avatar_name, { maxlength: 60 });
    const age = input('age', v.age, { mode: 'numeric' });
    const sex = select('sex', Object.entries(t.sexOptions), v.sex);
    const weight = unitField('weight', 'weight', t.weight, v.weight_kg);
    const height = unitField('height', 'height', t.height, v.height_cm);

    const goals = rowsEditor({
      id: 'goals', hint: t.goalsHint, addLabel: t.addGoal, rows: v.goals,
      makeRow: (row = { value: '', period: 'week' }) => {
        const value = input('goal_value', row.value, { mode: 'decimal' });
        const period = select('goal_period', PERIODS.map((p) => [p, t.periodOptions[p]]), row.period);
        return {
          node: el('div', {}, field(t.goalValue, value), field(t.goalPeriod, period)),
          read: () => ({ value: value.value, period: period.value }),
        };
      },
    });

    const history = rowsEditor({
      id: 'history', hint: t.historyHint, addLabel: t.addHistory, rows: v.drinking_history,
      makeRow: (row = { type: 'beer', abv: '', volume_ml: '', price: '', frequency_per_week: '' }) => {
        const type = select('drink_kind', DRINK_KINDS.map((k) => [k, t.drinkTypes[k]]), row.type);
        const abv = input('abv', row.abv, { mode: 'decimal' });
        const volume = unitField('volume', 'volume', t.volume, row.volume_ml);
        const price = input('price', row.price, { mode: 'decimal' });
        const priceLabel = el('label', { for: price.id }, `${t.price} (${currency})`);
        priceLabels.push(priceLabel);
        const freq = input('frequency', row.frequency_per_week, { mode: 'decimal' });
        return {
          node: el(
            'div', {}, field(t.drinkType, type), field(t.abv, abv), volume.node,
            el('p', {}, priceLabel, el('br'), price), field(t.frequency, freq)
          ),
          read: () => ({
            type: type.value, abv: abv.value, volume_ml: volume.read(), price: price.value, frequency_per_week: freq.value,
          }),
        };
      },
    });

    const liver = select('liver_disease', Object.entries(t.triOptions), v.liver_disease);
    const diabetes = select('diabetes', Object.entries(t.triOptions), v.diabetes);
    const smoking = select('smoking', Object.entries(t.triOptions), v.smoking);
    const sleep = input('sleep', v.sleep);
    const meds = input('medications', v.medications);
    const other = input('other_health', v.other_health);

    // ---- the four rows
    const rows = {};
    const section = (key, title, ...content) => {
      const row = foldRow({
        id: `profile-${key}`, titleId: `profile-${key}-h`, title, open: openState[key],
        onToggle: (open) => {
          openState[key] = open;
        },
      });
      row.body.append(...content);
      rows[key] = row;
      return row.node;
    };
    const personalRow = section('personal', t.sectionNames.personal,
      field(t.avatar, avatar), field(t.age, age), field(t.sex, sex), weight.node, height.node,
      el('p', { class: 'muted' }, t.unitsRounding));
    const goalsRow = section('goals', t.sectionNames.goals, goals.node);
    const historyRow = section('history', t.sectionNames.history, history.node);
    const healthRow = section('health', t.sectionNames.health,
      el('p', { class: 'muted' }, t.healthHint),
      field(t.liver, liver), field(t.diabetes, diabetes), field(t.smoking, smoking),
      field(t.sleep, sleep), field(t.medications, meds), field(t.otherHealth, other));

    const readers = {
      personal: () => ({
        avatar_name: avatar.value, age: age.value, sex: sex.value, weight_kg: weight.read(), height_cm: height.read(),
      }),
      goals: () => ({ goals: goals.read() }),
      history: () => ({ drinking_history: history.read() }),
      health: () => ({
        liver_disease: liver.value, diabetes: diabetes.value, smoking: smoking.value,
        sleep: sleep.value, medications: meds.value, other_health: other.value,
      }),
    };

    const save = el('button', { type: 'submit', id: 'profile-save' }, t.save);
    const form = el(
      'form', { id: 'profile-form', 'aria-label': t.heading },
      personalRow, goalsRow, historyRow, healthRow, el('p', { class: 'actions' }, save)
    );
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        // Each row is read and checked on its own first, so a mistake opens the row it is in.
        const values = { ...BLANK };
        let badKey = null;
        for (const key of SECTION_KEYS) {
          try {
            const part = readers[key]();
            buildProfile({ ...BLANK, ...part });
            Object.assign(values, part);
          } catch {
            badKey ??= key;
          }
        }
        if (badKey) {
          rows[badKey].open();
          rows[badKey].summary.focus();
          say(t.failedSection(t.sectionNames[badKey])); // names the row, never the value (MRD 6.2)
          return;
        }
        const current = await getProfile(db);
        await saveProfile(db, buildProfile(values, current));
        say(t.saved);
        onChange?.();
        await render();
      } catch {
        say(t.failed); // never echo what was typed (MRD 6.2)
      }
    });

    // ---- remove personal data, with an in-page confirmation
    const panel = el('div', { id: 'profile-clear-panel' });
    const start = el('button', { type: 'button', id: 'profile-clear-start', class: 'secondary' }, t.clearStart);
    start.addEventListener('click', () => {
      const confirm = el('button', { type: 'button', id: 'profile-clear-confirm' }, t.clearAction);
      const cancel = el('button', { type: 'button', class: 'secondary' }, msg.settings.cancel);
      cancel.addEventListener('click', () => panel.replaceChildren());
      confirm.addEventListener('click', async () => {
        confirm.disabled = true;
        try {
          await saveProfile(db, withoutPersonalData(await getProfile(db)));
          say(t.cleared);
          onChange?.();
          await render();
        } catch {
          say(t.failed);
          panel.replaceChildren();
        }
      });
      panel.replaceChildren(el('p', { role: 'alert' }, t.clearConfirm), el('p', { class: 'actions' }, confirm, cancel));
    });

    slot.replaceChildren(el('p', { class: 'muted' }, t.intro), form, start, panel);
    if (desired) apply(desired); // a unit switch that arrived while the form was loading
    if (desiredCurrency) applyCurrency(desiredCurrency);
  }

  controller.setUnits = (next) => {
    desired = next;
    apply?.(next);
  };
  controller.setCurrency = (next) => {
    desiredCurrency = next;
    applyCurrency?.(next);
  };
  render().catch(() => {
    if (slot.isConnected) say(t.failed);
  });
  return controller;
}

/**
 * Units and currency (body of the settings row "Jednotky a měna"). Both save at once. `hooks`:
 * `onUnits(system)` so open forms can re-express values, `onCurrency(code)` so they can relabel prices,
 * `onState({ system, currency })` for the short value in the row's summary.
 */
export function mountUnits(slot, { db }, say, hooks = {}) {
  if (!db) return;
  async function render() {
    const profile = await getProfile(db);
    if (!slot.isConnected) return;
    let system = systemOf(profile);
    let currency = currencyOf(profile);
    const state = () => hooks.onState?.({ system, currency });

    const group = el('fieldset', { id: 'units-group' }, el('legend', {}, t.unitsLegend));
    for (const value of UNITS) {
      const radio = el('input', { type: 'radio', name: 'unit_system', id: `unit-${value}`, value, checked: value === system });
      radio.addEventListener('change', async () => {
        if (!radio.checked) return;
        try {
          await saveProfile(db, profileWithUnitPreference(await getProfile(db), value));
          system = value;
          hooks.onUnits?.(value);
          state();
          say(t.unitsSaved);
        } catch {
          say(t.failed);
        }
      });
      group.append(el('p', {}, el('label', { class: 'choice' }, radio, ` ${t.unitOptions[value]}`)));
    }

    const select = el('select', { id: 'settings-currency' });
    for (const code of new Set([...CURRENCIES, currency])) {
      select.append(el('option', { value: code, selected: code === currency }, code));
    }
    select.addEventListener('change', async () => {
      try {
        await saveProfile(db, profileWithCurrency(await getProfile(db), select.value));
        currency = select.value;
        hooks.onCurrency?.(currency);
        state();
        say(t.currencySaved);
      } catch {
        say(t.failed);
      }
    });

    slot.replaceChildren(
      el('p', { class: 'muted' }, t.unitsIntro),
      group,
      el('p', {}, el('label', { for: 'settings-currency' }, `${t.currencyLabel}: `), select),
      el('p', { class: 'muted' }, t.currencyNote)
    );
    state();
  }
  render().catch(() => {});
}

/** Informational switches for the risk-day prompt and the streak thresholds (FR-07), the body of the "Upozornění" row. All default to off. */
export function mountWarnings(slot, { db }, say) {
  if (!db) return;
  const w = msg.risk.warnings;
  async function render() {
    const profile = await getProfile(db);
    if (!slot.isConnected) return;
    const current = profile?.settings?.warnings ?? {};
    const enabled = el('input', { type: 'checkbox', id: 'warn-enabled', checked: Boolean(current.enabled) });
    const riskDay = el('input', { type: 'checkbox', id: 'warn-risk-day', checked: Boolean(current.risk_day_enabled) });
    const save = async () => {
      try {
        await saveProfile(
          db,
          profileWithRiskWarnings(await getProfile(db), { enabled: enabled.checked, risk_day_enabled: riskDay.checked })
        );
        say(w.saved);
      } catch {
        say(t.failed);
      }
    };
    enabled.addEventListener('change', save);
    riskDay.addEventListener('change', save);

    const streak = el('input', { type: 'checkbox', id: 'warn-streak', checked: Boolean(current.streak_enabled) });
    const thresholds = el('input', { type: 'text', id: 'warn-thresholds', inputmode: 'numeric', value: (current.threshold_days ?? []).join(', ') });
    const saveStreak = async () => {
      try {
        const next = profileWithStreakWarnings(await getProfile(db), {
          streak_enabled: streak.checked, threshold_days: parseThresholds(thresholds.value),
        });
        await saveProfile(db, next);
        thresholds.value = next.settings.warnings.threshold_days.join(', ');
        say(w.saved);
      } catch (error) {
        say(error instanceof RangeError ? w.thresholdsInvalid : t.failed);
      }
    };
    streak.addEventListener('change', saveStreak);
    const saveThresholds = el('button', { type: 'button', class: 'secondary', id: 'warn-thresholds-save' }, w.thresholdsSave);
    saveThresholds.addEventListener('click', saveStreak);
    slot.replaceChildren(
      el('p', { class: 'muted' }, w.intro),
      el('p', {}, el('label', { class: 'choice' }, enabled, ` ${w.enabled}`)),
      el('p', {}, el('label', { class: 'choice' }, riskDay, ` ${w.riskDay}`)),
      el('p', {}, el('label', { class: 'choice' }, streak, ` ${w.streak}`)),
      el('p', {}, el('label', { for: 'warn-thresholds' }, w.thresholds), el('br'), thresholds, ' ', saveThresholds),
      el('p', {}, el('a', { href: '#/dotaznik' }, msg.risk.card.link))
    );
  }
  render().catch(() => {});
}
