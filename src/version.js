// Single source of truth for the application version and the build number.
//
// - BUILD is a monotonic integer, +1 for every delivery the owner approves. It is never reset
//   or reused and equals N in sw.js `SHELL_VERSION = 'shell-N'` (tests/version.test.mjs checks).
// - APP_VERSION is 0.MINOR.PATCH until the first public release: MINOR = a larger functional
//   whole, PATCH = a fix release on top of one. It changes only at a release cut the owner asks for.
// - The export schema version (export.js) and the IndexedDB version (db.js) are independent
//   counters (MRD 6.3).
// - RELEASED is false while APP_VERSION is still being worked on; the changelog entry of the
//   same version then has status 'working' and no date.

export const APP_VERSION = '0.5.0';
export const BUILD = 19;
/** Local date of the delivery of this build (YYYY-MM-DD). */
export const BUILD_DATE = '2026-12-17';
export const RELEASED = false;

/** Form for places that need one string, e.g. `app_version` in the export: `0.5.0+b18`. */
export const APP_VERSION_FULL = `${APP_VERSION}+b${BUILD}`;
