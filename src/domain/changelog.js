// Pure model for the About view and for the version tests: ordering, date text, problems list.
// No DOM, no storage, no Czech strings (those live in src/i18n/cs.js). Titles, feature lists and notes of an entry
// are language maps ({ cs, en, ... }); the default language `cs` is required, the others are optional.

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Compare two 'MAJOR.MINOR.PATCH' strings: negative, 0 or positive like Array.sort. */
export function compareVersions(a, b) {
  const pa = SEMVER.exec(a);
  const pb = SEMVER.exec(b);
  if (!pa || !pb) throw new Error(`Invalid version: ${!pa ? a : b}`);
  for (let i = 1; i <= 3; i += 1) {
    const diff = Number(pa[i]) - Number(pb[i]);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Entries newest first (does not mutate the input). */
export function sortedEntries(entries) {
  return [...entries].sort((a, b) => compareVersions(b.version, a.version));
}

/** True for a 'YYYY-MM-DD' text. */
export function isIsoDate(iso) {
  return typeof iso === 'string' && ISO_DATE.test(iso);
}

/** '2026-12-16' -> '16. 12. 2026'; null for anything else (the view then shows "neuvedeno"). */
export function formatDate(iso) {
  const match = typeof iso === 'string' ? ISO_DATE.exec(iso) : null;
  if (!match) return null;
  return `${Number(match[3])}. ${Number(match[2])}. ${match[1]}`;
}

/**
 * Display model of one entry: whether it is released, its date text and its build range.
 * `render` writes a valid ISO date in the active language (default: the Czech form above).
 */
export function describeEntry(entry, render = formatDate) {
  const [first, last] = entry.builds;
  return {
    released: entry.status === 'released',
    dateText: isIsoDate(entry.date) ? render(entry.date) : null,
    first,
    last,
    isRange: first !== last,
  };
}

function isText(value) {
  return typeof value === 'string' && value !== '';
}

/** Shape problems of the optional translations: every language present must be complete in itself. */
function languageProblems(entry, tag) {
  const problems = [];
  for (const [code, value] of Object.entries(entry.title ?? {})) {
    if (!isText(value)) problems.push(`${tag}: empty title (${code})`);
  }
  for (const [code, list] of Object.entries(entry.features ?? {})) {
    if (!Array.isArray(list) || list.length === 0 || !list.every(isText)) problems.push(`${tag}: invalid features (${code})`);
  }
  if (entry.buildNote !== undefined) {
    if (!isText(entry.buildNote?.cs)) problems.push(`${tag}: buildNote needs a cs text`);
    for (const [code, value] of Object.entries(entry.buildNote ?? {})) {
      if (!isText(value)) problems.push(`${tag}: empty buildNote (${code})`);
    }
  }
  return problems;
}

/**
 * Consistency problems of the changelog against the current version constants.
 * Returns a list of plain strings; empty means consistent.
 * Rules: valid shape; versions strictly descending; the top entry is APP_VERSION and contains
 * BUILD as its last build; working entry has no date and released one has a valid date; build
 * ranges of entries without `labelReused` ascend without overlap; every entry's builds stay
 * below the first build of the next newer entry unless the older one is `labelReused`.
 */
export function changelogProblems(entries, { appVersion, build, released }) {
  const problems = [];
  if (!Array.isArray(entries) || entries.length === 0) return ['changelog is empty'];

  for (const entry of entries) {
    const tag = `entry ${entry?.version}`;
    if (!SEMVER.test(entry?.version ?? '')) problems.push(`${tag}: invalid version`);
    if (entry.status !== 'released' && entry.status !== 'working') problems.push(`${tag}: invalid status`);
    if (entry.status === 'working' && entry.date !== null) problems.push(`${tag}: working entry must have date null`);
    if (entry.status === 'released' && formatDate(entry.date) === null) problems.push(`${tag}: released entry needs a date`);
    if (
      !Array.isArray(entry.builds) || entry.builds.length !== 2 ||
      !entry.builds.every((n) => Number.isInteger(n) && n > 0) || entry.builds[0] > entry.builds[1]
    ) problems.push(`${tag}: invalid builds`);
    if (!isText(entry.title?.cs)) problems.push(`${tag}: missing title`);
    if (!Array.isArray(entry.features?.cs) || entry.features.cs.length === 0) problems.push(`${tag}: no features`);
    problems.push(...languageProblems(entry, tag));
  }
  if (problems.length > 0) return problems;

  for (let i = 1; i < entries.length; i += 1) {
    if (compareVersions(entries[i - 1].version, entries[i].version) <= 0) {
      problems.push(`versions not strictly descending at ${entries[i].version}`);
    }
  }

  const top = entries[0];
  if (top.version !== appVersion) problems.push(`top entry ${top.version} is not APP_VERSION ${appVersion}`);
  if (top.builds[1] !== build) problems.push(`top entry ends at build ${top.builds[1]}, BUILD is ${build}`);
  if ((top.status === 'released') !== Boolean(released)) problems.push('top entry status does not match RELEASED');

  const sealed = entries.slice(1);
  const highestBefore = Math.max(...sealed.map((e) => e.builds[1]));
  if (top.builds[0] <= highestBefore) {
    problems.push(`top entry starts at build ${top.builds[0]}, not above the previous highest ${highestBefore}`);
  }
  for (let i = 1; i < entries.length; i += 1) {
    const newer = entries[i - 1];
    const older = entries[i];
    if (older.labelReused) continue;
    if (older.builds[1] >= newer.builds[0] && !newer.labelReused) {
      problems.push(`builds of ${older.version} overlap ${newer.version}`);
    }
  }
  return problems;
}
