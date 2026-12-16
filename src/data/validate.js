// Validation entry point of the data layer (MRD 6.2, 7.3).
//
// This is a STUB by design: no JSON Schema validator is bundled yet (the app has zero
// runtime dependencies). Until configureValidator() is called, validate() fails closed,
// so db.js refuses every write. Wiring a real validator against the *.schema.json files
// in the repository root is the next task.

/** Kinds understood by the data layer, and the schema each one belongs to. */
export const KIND_SCHEMA = Object.freeze({
  profile: 'profile.schema.json',
  daily_checkin: 'records.schema.json#/properties/daily_checkins/items',
  risk_day_questionnaire: 'records.schema.json#/properties/risk_day_questionnaires/items',
  relapse_event: 'records.schema.json#/properties/relapse_events/items',
  achievement_unlocked: 'records.schema.json#/properties/achievements_unlocked/items',
  body_moment: 'records.schema.json#/properties/body_moments/items',
  care_action: 'records.schema.json#/properties/care_actions/items',
  craving_episode: 'records.schema.json#/properties/craving_episodes/items',
  bar_drink: 'bar.schema.json#/properties/drinks/items',
  bar_consumption: 'bar.schema.json#/properties/consumption_log/items',
  export: 'export.schema.json',
});

export const KINDS = Object.freeze(Object.keys(KIND_SCHEMA));

/** @type {null | ((kind:string, value:unknown) => {ok:boolean, errors?:object[]})} */
let validator = null;

/**
 * @param {(kind:string, value:unknown) => {ok:boolean, errors?:object[]}} fn
 *   Must be synchronous and must not include user data in error objects.
 */
export function configureValidator(fn) {
  if (typeof fn !== 'function') throw new TypeError('validator must be a function');
  validator = fn;
}

export function isValidatorConfigured() {
  return validator !== null;
}

export class ValidationError extends Error {
  constructor(kind, errors) {
    super(`Validation failed for ${kind}`);
    this.name = 'ValidationError';
    this.kind = kind;
    this.errors = errors;
  }
}

export function validate(kind, value) {
  if (!KINDS.includes(kind)) throw new RangeError(`Unknown validation kind: ${kind}`);
  if (validator === null) {
    return { ok: false, errors: [{ code: 'validator_not_configured', kind }] };
  }
  const result = validator(kind, value);
  return { ok: result.ok === true, errors: result.errors ?? [] };
}

export function assertValid(kind, value) {
  const result = validate(kind, value);
  if (!result.ok) throw new ValidationError(kind, result.errors);
}
