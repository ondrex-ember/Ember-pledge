// Export / import of the local data as a versioned, checksummed JSON envelope
// (MRD FR-14, 6.3; contract: export.schema.json).
//
// Checksum = SHA-256 over the RFC 8785 (JCS) canonical JSON of the envelope WITHOUT its
// `checksum` member. It detects corruption and accidental edits; it is not a signature and
// says nothing about who created the file.
//
// parseExport() checks, in this order: JSON syntax, schema_version, schema, checksum,
// referential integrity. Only after all of them pass may importExport() touch the database,
// and it then replaces everything in ONE transaction (db.js replaceSnapshot).

import { episodeProblems } from '../domain/craving.js';
import { APP_VERSION_FULL } from '../version.js';
import { readSnapshot, replaceSnapshot } from './db.js';
import { assertValid, validate } from './validate.js';

/** Version of the export contract this build writes and fully understands. */
export const EXPORT_SCHEMA_VERSION = '1.5.0';
/** Application version and build that write the export, e.g. `0.5.0+b18` (src/version.js). */
export const APP_VERSION = APP_VERSION_FULL;

export class ExportError extends Error {
  /**
   * @param {'invalid_json'|'unsupported_version'|'schema_invalid'|'checksum_mismatch'|'integrity'} code
   * @param {{code?:string, keyword?:string, path?:string}[]} [details]  never contains data values
   */
  constructor(code, details = []) {
    super(`Export rejected: ${code}`);
    this.name = 'ExportError';
    this.code = code;
    this.details = details;
  }
}

// ---------------------------------------------------------------- RFC 8785 (JCS)

/** Canonical JSON text of `value` per RFC 8785. Rejects anything JSON cannot represent. */
export function canonicalize(value) {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) throw new TypeError('Non-finite number cannot be canonicalized');
      return JSON.stringify(value); // ECMAScript Number-to-string, as JCS requires
    case 'string':
      return JSON.stringify(value);
    case 'object': {
      if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) {
        throw new TypeError('Only plain objects can be canonicalized');
      }
      // Default sort compares UTF-16 code units, which is exactly what RFC 8785 specifies.
      const members = Object.keys(value)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`);
      return `{${members.join(',')}}`;
    }
    default:
      throw new TypeError(`Cannot canonicalize a value of type ${typeof value}`);
  }
}

export async function sha256Hex(text) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Checksum member for `document` (any existing `checksum` member is ignored). */
export async function computeChecksum(document) {
  const { checksum: _ignored, ...rest } = document;
  return { algorithm: 'sha256', value: await sha256Hex(canonicalize(rest)) };
}

// ---------------------------------------------------------------- building

/**
 * Envelope for `snapshot` ({profile, records, bar}, as returned by readSnapshot()).
 * A missing profile is exported as {} because the contract requires the member; the
 * profile schema allows an empty profile.
 */
export async function buildExportFromSnapshot(
  snapshot,
  { appVersion = APP_VERSION, now = new Date() } = {}
) {
  const envelope = {
    schema_version: EXPORT_SCHEMA_VERSION,
    exported_at: now.toISOString(),
    app_version: appVersion,
    profile: snapshot.profile ?? {},
    records: {
      ...snapshot.records,
      body_moments: snapshot.records.body_moments ?? [],
      care_actions: snapshot.records.care_actions ?? [],
      craving_episodes: snapshot.records.craving_episodes ?? [],
    },
    bar: snapshot.bar,
  };
  const document = { ...envelope, checksum: await computeChecksum(envelope) };
  assertValid('export', document);
  return document;
}

export async function buildExport(db, options) {
  return buildExportFromSnapshot(await readSnapshot(db), options);
}

/** Text to write to the backup file. Formatting does not affect the checksum. */
export function serializeExport(document) {
  return JSON.stringify(document, null, 2);
}

// ---------------------------------------------------------------- parsing

function parseVersion(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function isNewerThanSupported(version) {
  const supported = parseVersion(EXPORT_SCHEMA_VERSION);
  for (let i = 0; i < 3; i += 1) {
    if (version[i] !== supported[i]) return version[i] > supported[i];
  }
  return false;
}

function checkIntegrity(document) {
  const problems = [];

  const uniqueIds = (name, items) => {
    const seen = new Set();
    items.forEach((item, index) => {
      if (seen.has(item.id)) problems.push({ code: 'duplicate_id', path: `/${name}/${index}` });
      seen.add(item.id);
    });
  };
  const { records, bar } = document;
  uniqueIds('records/daily_checkins', records.daily_checkins);
  uniqueIds('records/risk_day_questionnaires', records.risk_day_questionnaires);
  uniqueIds('records/relapse_events', records.relapse_events);
  uniqueIds('records/achievements_unlocked', records.achievements_unlocked);
  uniqueIds('records/body_moments', records.body_moments ?? []);
  uniqueIds('records/care_actions', records.care_actions ?? []);
  uniqueIds('records/craving_episodes', records.craving_episodes ?? []);
  uniqueIds('bar/drinks', bar.drinks);
  uniqueIds('bar/consumption_log', bar.consumption_log);

  const dates = new Set();
  records.daily_checkins.forEach((checkin, index) => {
    if (dates.has(checkin.date)) {
      problems.push({ code: 'duplicate_date', path: `/records/daily_checkins/${index}` });
    }
    dates.add(checkin.date);
  });

  (records.craving_episodes ?? []).forEach((episode, index) => {
    for (const code of episodeProblems(episode)) {
      problems.push({ code, path: `/records/craving_episodes/${index}` });
    }
  });

  const drinkIds = new Set(bar.drinks.map((drink) => drink.id));
  bar.consumption_log.forEach((entry, index) => {
    if (!drinkIds.has(entry.drink_id)) {
      problems.push({ code: 'unknown_drink_id', path: `/bar/consumption_log/${index}` });
    }
  });

  return problems;
}

/**
 * Verify an export file's text and return the parsed envelope.
 * @throws {ExportError}
 */
export async function parseExport(text) {
  let document;
  try {
    document = JSON.parse(text);
  } catch {
    throw new ExportError('invalid_json');
  }

  if (typeof document?.schema_version === 'string') {
    const version = parseVersion(document.schema_version);
    if (version && (version[0] !== parseVersion(EXPORT_SCHEMA_VERSION)[0] || isNewerThanSupported(version))) {
      throw new ExportError('unsupported_version');
    }
  }

  const result = validate('export', document);
  if (!result.ok) throw new ExportError('schema_invalid', result.errors);

  const expected = await computeChecksum(document);
  if (expected.value !== document.checksum.value) throw new ExportError('checksum_mismatch');

  const problems = checkIntegrity(document);
  if (problems.length > 0) throw new ExportError('integrity', problems);

  return document;
}

// ---------------------------------------------------------------- importing

/**
 * Replace ALL local data with the contents of an export file. Nothing is written unless
 * the whole file verifies; the write itself is a single IndexedDB transaction.
 * @throws {ExportError}
 */
export async function importExport(db, text) {
  const document = await parseExport(text);
  await replaceSnapshot(db, {
    profile: document.profile,
    records: document.records,
    bar: document.bar,
  });
  return document;
}
