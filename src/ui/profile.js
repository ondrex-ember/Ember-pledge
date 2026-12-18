// Profile form (MRD FR-01, FR-02, 4.1). Every field is optional; empty = not provided.
// Values are never echoed in messages. Rows for goals and drinking history are dynamic.

import { msg } from '../i18n/index.js';
import { getProfile, saveProfile } from '../data/db.js';
import {
  DRINK_KINDS, PERIODS, SEX_VALUES, UNITS, buildProfile, formValues, withoutPersonalData,
} from '../domain/profile.js';
import { currencyOf } from '../domain/bar.js';
import {
  parseThresholds, profileWithRiskWarnings, profileWithStreakWarnings, profileWithUnitPreference,
} from '../domain/profile.js';
import { anchorFor, readCanonical, systemOf, unitLabel } from '../domain/units.js';
import { el } from './dom.js';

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

/** A list of rows with an "add" button; `makeRow(values)` returns { node, read() }. */
function rowsEditor({ id, heading, hint, addLabel, rows, makeRow }) {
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
  const section = el(
    'fieldset', {}, el('legend', {}, heading), el('p', { class: 'muted' }, hint), list, el('p', {}, addButton)
  );
  return { node: section, read: () => entries.map((row) => row.read()) };
}

/**
 * Profile form. Returns a controller: `setUnits(system)` re-expresses the values currently in the
 * form (saved or not) in another unit system without losing precision (see domain/units.js).
 */
export function mountProfile(slot, { db }, say) {
  const controller = { setUnits() {} };
  if (!db) return controller;
  let desired = null; // latest system requested through the controller
  let apply = null; // set by the current render

  async function render() {
    const profile = await getProfile(db);
    if (!slot.isConnected) return;
    const v = formValues(profile);
    const currency = currencyOf(profile);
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

    const avatar = input('avatar_name', v.avatar_name, { maxlength: 60 });
    const age = input('age', v.age, { mode: 'numeric' });
    const sex = select('sex', Object.entries(t.sexOptions), v.sex);
    const weight = unitField('weight', 'weight', t.weight, v.weight_kg);
    const height = unitField('height', 'height', t.height, v.height_cm);

    const goals = rowsEditor({
      id: 'goals', heading: t.goalsHeading, hint: t.goalsHint, addLabel: t.addGoal, rows: v.goals,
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
      id: 'history', heading: t.historyHeading, hint: t.historyHint, addLabel: t.addHistory, rows: v.drinking_history,
      makeRow: (row = { type: 'beer', abv: '', volume_ml: '', price: '', frequency_per_week: '' }) => {
        const type = select('drink_kind', DRINK_KINDS.map((k) => [k, t.drinkTypes[k]]), row.type);
        const abv = input('abv', row.abv, { mode: 'decimal' });
        const volume = unitField('volume', 'volume', t.volume, row.volume_ml);
        const price = input('price', row.price, { mode: 'decimal' });
        const freq = input('frequency', row.frequency_per_week, { mode: 'decimal' });
        return {
          node: el(
            'div', {}, field(t.drinkType, type), field(t.abv, abv), volume.node,
            field(`${t.price} (${currency})`, price), field(t.frequency, freq)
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

    const health = el(
      'details', { id: 'profile-health' }, el('summary', {}, t.healthHeading),
      el('p', { class: 'muted' }, t.healthHint),
      field(t.liver, liver), field(t.diabetes, diabetes), field(t.smoking, smoking),
      field(t.sleep, sleep), field(t.medications, meds), field(t.otherHealth, other)
    );

    const save = el('button', { type: 'submit', id: 'profile-save' }, t.save);
    const form = el(
      'form', { id: 'profile-form', 'aria-labelledby': 'profile-h' },
      field(t.avatar, avatar), field(t.age, age), field(t.sex, sex), weight.node, height.node,
      el('p', { class: 'muted' }, t.unitsRounding), goals.node, history.node, health,
      el('p', { class: 'actions' }, save)
    );
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        const current = await getProfile(db);
        const next = buildProfile(
          {
            avatar_name: avatar.value, age: age.value, sex: sex.value, weight_kg: weight.read(), height_cm: height.read(),
            goals: goals.read(), drinking_history: history.read(),
            liver_disease: liver.value, diabetes: diabetes.value, smoking: smoking.value,
            sleep: sleep.value, medications: meds.value, other_health: other.value,
          },
          current
        );
        await saveProfile(db, next);
        say(t.saved);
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
          await render();
        } catch {
          say(t.failed);
          panel.replaceChildren();
        }
      });
      panel.replaceChildren(el('p', { role: 'alert' }, t.clearConfirm), el('p', { class: 'actions' }, confirm, cancel));
    });

    slot.replaceChildren(
      el('section', { class: 'card', 'aria-labelledby': 'profile-h' }, el('h3', { id: 'profile-h' }, t.heading),
        el('p', {}, t.intro), form, start, panel)
    );
    if (desired) apply(desired); // a unit switch that arrived while the form was loading
  }

  controller.setUnits = (next) => {
    desired = next;
    apply?.(next);
  };
  render().catch(() => {
    if (slot.isConnected) say(t.failed);
  });
  return controller;
}

/** Unit system choice. Saves at once and tells `onChange(system)` so open forms can re-express values. */
export function mountUnits(slot, { db }, say, onChange) {
  if (!db) return;
  async function render() {
    const system = systemOf(await getProfile(db));
    if (!slot.isConnected) return;
    const group = el('fieldset', { id: 'units-group' }, el('legend', {}, t.unitsLegend));
    for (const value of UNITS) {
      const radio = el('input', { type: 'radio', name: 'unit_system', id: `unit-${value}`, value, checked: value === system });
      radio.addEventListener('change', async () => {
        if (!radio.checked) return;
        try {
          await saveProfile(db, profileWithUnitPreference(await getProfile(db), value));
          onChange?.(value);
          say(t.unitsSaved);
        } catch {
          say(t.failed);
        }
      });
      group.append(el('p', {}, el('label', { class: 'choice' }, radio, ` ${t.unitOptions[value]}`)));
    }
    slot.replaceChildren(
      el('section', { class: 'card', 'aria-labelledby': 'units-h' }, el('h3', { id: 'units-h' }, t.unitsHeading), el('p', {}, t.unitsIntro), group)
    );
  }
  render().catch(() => {});
}

/** Two informational switches for the risk-day prompt (FR-07). Both default to off. */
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
      el('section', { class: 'card', 'aria-labelledby': 'warn-h' }, el('h3', { id: 'warn-h' }, w.heading), el('p', {}, w.intro),
        el('p', {}, el('label', { class: 'choice' }, enabled, ` ${w.enabled}`)),
        el('p', {}, el('label', { class: 'choice' }, riskDay, ` ${w.riskDay}`)),
        el('p', {}, el('label', { class: 'choice' }, streak, ` ${w.streak}`)),
        el('p', {}, el('label', { for: 'warn-thresholds' }, w.thresholds), el('br'), thresholds, ' ', saveThresholds),
        el('p', {}, el('a', { href: '#/dotaznik' }, msg.risk.card.link)))
    );
  }
  render().catch(() => {});
}
