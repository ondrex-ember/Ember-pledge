// IndexedDB data layer (MRD 6.2). The only module that touches indexedDB.
//
// Rules enforced here:
//  - every write is validated first (validate.js fails closed until configured);
//  - one daily check-in per calendar day, enforced by a UNIQUE index on `date` (FR-03);
//  - import (replaceSnapshot) and delete (clearAllData) run in ONE transaction across
//    all stores, so a failure leaves the previous data untouched (FR-14, FR-15);
//  - no network access of any kind.

import { assertValid } from './validate.js';

export const DB_NAME = 'abstinence-local';
export const DB_VERSION = 4; // database version; independent of the export schema_version

export const STORE = Object.freeze({
  PROFILE: 'profile',
  DAILY_CHECKINS: 'daily_checkins',
  RISK_DAY_QUESTIONNAIRES: 'risk_day_questionnaires',
  RELAPSE_EVENTS: 'relapse_events',
  ACHIEVEMENTS_UNLOCKED: 'achievements_unlocked',
  BAR_DRINKS: 'bar_drinks',
  BAR_CONSUMPTION_LOG: 'bar_consumption_log',
  BODY_MOMENTS: 'body_moments',
  CARE_ACTIONS: 'care_actions',
  CRAVING_EPISODES: 'craving_episodes',
  METADATA: 'metadata',
});

const PROFILE_KEY = 'current';

const ALL_STORES = Object.freeze(Object.values(STORE));
// Stores that are part of an export/import snapshot (metadata is local-only).
const SNAPSHOT_STORES = ALL_STORES.filter((name) => name !== STORE.METADATA);

const KIND_BY_STORE = Object.freeze({
  [STORE.PROFILE]: 'profile',
  [STORE.DAILY_CHECKINS]: 'daily_checkin',
  [STORE.RISK_DAY_QUESTIONNAIRES]: 'risk_day_questionnaire',
  [STORE.RELAPSE_EVENTS]: 'relapse_event',
  [STORE.ACHIEVEMENTS_UNLOCKED]: 'achievement_unlocked',
  [STORE.BAR_DRINKS]: 'bar_drink',
  [STORE.BAR_CONSUMPTION_LOG]: 'bar_consumption',
  [STORE.BODY_MOMENTS]: 'body_moment',
  [STORE.CARE_ACTIONS]: 'care_action',
  [STORE.CRAVING_EPISODES]: 'craving_episode',
});

// ---------------------------------------------------------------- helpers

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Create this BEFORE issuing requests, then `await` it after the last one.
// Only `abort` rejects: a failed request aborts the transaction and tx.error then holds
// the real cause (e.g. ConstraintError). A bubbling request `error` event carries no
// tx.error yet, so rejecting there would lose the cause.
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));
  });
}

// ---------------------------------------------------------------- open / migrate

/**
 * @param {{onBlocked?: () => void}} [options]
 * @returns {Promise<IDBDatabase>}
 */
export function openDb({ onBlocked } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => migrate(request.result, event.oldVersion);
    request.onblocked = () => onBlocked?.();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      // Another tab upgrades the database: close so it is not blocked by this one.
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function migrate(db, oldVersion) {
  if (oldVersion < 1) createSchemaV1(db);
  if (oldVersion < 2) createSchemaV2(db);
  if (oldVersion < 3) createSchemaV3(db);
  if (oldVersion < 4) createSchemaV4(db);
  // Future migrations: `if (oldVersion < 5) { ... }` — each one needs a test (MRD 6.3).
}

// v2: hourly "pocit" log for the Tělo tab (export schema 1.3.0). Additive only: existing
// stores and their data are untouched by the upgrade.
function createSchemaV2(db) {
  const moments = db.createObjectStore(STORE.BODY_MOMENTS, { keyPath: 'id' });
  moments.createIndex('occurred_at', 'occurred_at', { unique: false });
}

// v3: care actions of the game layer (export schema 1.4.0). Additive only.
function createSchemaV3(db) {
  const actions = db.createObjectStore(STORE.CARE_ACTIONS, { keyPath: 'id' });
  actions.createIndex('occurred_at', 'occurred_at', { unique: false });
}

// v4: recorded cravings (export schema 1.5.0). Additive only.
function createSchemaV4(db) {
  const episodes = db.createObjectStore(STORE.CRAVING_EPISODES, { keyPath: 'id' });
  episodes.createIndex('started_at', 'started_at', { unique: false });
}

function createSchemaV1(db) {
  db.createObjectStore(STORE.PROFILE); // out-of-line key, always PROFILE_KEY

  const checkins = db.createObjectStore(STORE.DAILY_CHECKINS, { keyPath: 'id' });
  checkins.createIndex('date', 'date', { unique: true }); // one check-in per day

  db.createObjectStore(STORE.RISK_DAY_QUESTIONNAIRES, { keyPath: 'id' });
  db.createObjectStore(STORE.RELAPSE_EVENTS, { keyPath: 'id' });

  // keyPath `id` = one unlock per achievement. Open point MRD 12.9 (repeatable unlocks
  // would need a compound key [id, unlocked_at]).
  db.createObjectStore(STORE.ACHIEVEMENTS_UNLOCKED, { keyPath: 'id' });

  db.createObjectStore(STORE.BAR_DRINKS, { keyPath: 'id' });
  const consumption = db.createObjectStore(STORE.BAR_CONSUMPTION_LOG, { keyPath: 'id' });
  consumption.createIndex('drink_id', 'drink_id', { unique: false });

  db.createObjectStore(STORE.METADATA, { keyPath: 'key' });
}

// ---------------------------------------------------------------- profile

export async function getProfile(db) {
  const value = await promisify(
    db.transaction(STORE.PROFILE, 'readonly').objectStore(STORE.PROFILE).get(PROFILE_KEY)
  );
  return value ?? null;
}

export async function saveProfile(db, profile) {
  assertValid('profile', profile);
  const tx = db.transaction(STORE.PROFILE, 'readwrite');
  const done = transactionDone(tx);
  tx.objectStore(STORE.PROFILE).put(profile, PROFILE_KEY);
  await done;
  return profile;
}

// ---------------------------------------------------------------- daily check-ins

export async function getCheckinByDate(db, date) {
  const value = await promisify(
    db
      .transaction(STORE.DAILY_CHECKINS, 'readonly')
      .objectStore(STORE.DAILY_CHECKINS)
      .index('date')
      .get(date)
  );
  return value ?? null;
}

/**
 * Create or edit the check-in of `checkin.date`. If that day already has a record, it is
 * replaced in place (same id) instead of creating a duplicate (FR-03).
 */
export async function saveCheckin(db, checkin) {
  assertValid('daily_checkin', checkin);
  const tx = db.transaction(STORE.DAILY_CHECKINS, 'readwrite');
  const done = transactionDone(tx);
  const store = tx.objectStore(STORE.DAILY_CHECKINS);
  const existing = await promisify(store.index('date').get(checkin.date));
  const record = existing ? { ...checkin, id: existing.id } : checkin;
  store.put(record);
  await done;
  return record;
}

// ---------------------------------------------------------------- generic records

/** Insert or replace a record in any store except profile and daily_checkins. */
export async function putRecord(db, storeName, record) {
  if (storeName === STORE.PROFILE || storeName === STORE.DAILY_CHECKINS) {
    throw new Error(`Use saveProfile()/saveCheckin() for ${storeName}`);
  }
  const kind = KIND_BY_STORE[storeName];
  if (!kind) throw new RangeError(`Not a record store: ${storeName}`);
  assertValid(kind, record);
  const tx = db.transaction(storeName, 'readwrite');
  const done = transactionDone(tx);
  tx.objectStore(storeName).put(record);
  await done;
  return record;
}

export function getAll(db, storeName) {
  return promisify(db.transaction(storeName, 'readonly').objectStore(storeName).getAll());
}

export async function getById(db, storeName, id) {
  const value = await promisify(
    db.transaction(storeName, 'readonly').objectStore(storeName).get(id)
  );
  return value ?? null;
}

export async function deleteById(db, storeName, id) {
  const tx = db.transaction(storeName, 'readwrite');
  const done = transactionDone(tx);
  tx.objectStore(storeName).delete(id);
  await done;
}

// ---------------------------------------------------------------- metadata (local only)

export async function getMeta(db, key) {
  const row = await getById(db, STORE.METADATA, key);
  return row ? row.value : null;
}

export async function setMeta(db, key, value) {
  const tx = db.transaction(STORE.METADATA, 'readwrite');
  const done = transactionDone(tx);
  tx.objectStore(STORE.METADATA).put({ key, value });
  await done;
}

// ---------------------------------------------------------------- snapshot / import / delete

/**
 * Consistent read of everything that belongs in an export, in the shape of
 * export.schema.json (without envelope fields): { profile, records, bar }.
 */
export async function readSnapshot(db) {
  const tx = db.transaction(SNAPSHOT_STORES, 'readonly');
  const done = transactionDone(tx);
  const all = (name) => promisify(tx.objectStore(name).getAll());
  const [profile, checkins, questionnaires, relapses, achievements, drinks, consumption, moments, careActions, cravings] =
    await Promise.all([
      promisify(tx.objectStore(STORE.PROFILE).get(PROFILE_KEY)),
      all(STORE.DAILY_CHECKINS),
      all(STORE.RISK_DAY_QUESTIONNAIRES),
      all(STORE.RELAPSE_EVENTS),
      all(STORE.ACHIEVEMENTS_UNLOCKED),
      all(STORE.BAR_DRINKS),
      all(STORE.BAR_CONSUMPTION_LOG),
      all(STORE.BODY_MOMENTS),
      all(STORE.CARE_ACTIONS),
      all(STORE.CRAVING_EPISODES),
    ]);
  await done;
  return {
    profile: profile ?? null,
    records: {
      daily_checkins: checkins,
      risk_day_questionnaires: questionnaires,
      relapse_events: relapses,
      achievements_unlocked: achievements,
      body_moments: moments,
      care_actions: careActions,
      craving_episodes: cravings,
    },
    bar: { drinks, consumption_log: consumption },
  };
}

/**
 * Replace ALL exported data with `snapshot` ({profile, records, bar}) in ONE transaction.
 * Every item is validated up front; any constraint error (e.g. duplicate check-in date)
 * aborts the transaction and leaves the existing data untouched. Metadata is not touched.
 */
export async function replaceSnapshot(db, snapshot) {
  const items = [
    [STORE.DAILY_CHECKINS, snapshot.records.daily_checkins],
    [STORE.RISK_DAY_QUESTIONNAIRES, snapshot.records.risk_day_questionnaires],
    [STORE.RELAPSE_EVENTS, snapshot.records.relapse_events],
    [STORE.ACHIEVEMENTS_UNLOCKED, snapshot.records.achievements_unlocked],
    [STORE.BAR_DRINKS, snapshot.bar.drinks],
    [STORE.BAR_CONSUMPTION_LOG, snapshot.bar.consumption_log],
    // Absent in exports older than 1.3.0.
    [STORE.BODY_MOMENTS, snapshot.records.body_moments ?? []],
    // Absent in exports older than 1.4.0.
    [STORE.CARE_ACTIONS, snapshot.records.care_actions ?? []],
    // Absent in exports older than 1.5.0.
    [STORE.CRAVING_EPISODES, snapshot.records.craving_episodes ?? []],
  ];

  if (snapshot.profile !== null) assertValid('profile', snapshot.profile);
  for (const [storeName, records] of items) {
    for (const record of records) assertValid(KIND_BY_STORE[storeName], record);
  }

  const tx = db.transaction(SNAPSHOT_STORES, 'readwrite');
  const done = transactionDone(tx);
  try {
    for (const name of SNAPSHOT_STORES) tx.objectStore(name).clear();
    if (snapshot.profile !== null) tx.objectStore(STORE.PROFILE).put(snapshot.profile, PROFILE_KEY);
    for (const [storeName, records] of items) {
      const store = tx.objectStore(storeName);
      for (const record of records) store.add(record);
    }
  } catch (error) {
    tx.abort();
    await done.catch(() => {});
    throw error;
  }
  await done;
}

/** Delete all application data (every store, metadata included) in ONE transaction. */
export async function clearAllData(db) {
  const tx = db.transaction(ALL_STORES, 'readwrite');
  const done = transactionDone(tx);
  for (const name of ALL_STORES) tx.objectStore(name).clear();
  await done;
}

// ---------------------------------------------------------------- persistence

/**
 * Ask the browser not to evict the data (MRD 6.2). Call from a user-initiated moment,
 * e.g. after the first saved check-in, because some browsers show a prompt.
 */
export async function requestPersistentStorage() {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return { supported: false, persisted: false };
  }
  if (await navigator.storage.persisted()) return { supported: true, persisted: true };
  return { supported: true, persisted: await navigator.storage.persist() };
}
