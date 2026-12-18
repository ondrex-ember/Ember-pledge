# Ember Pledge — PWA (test build)

Local-first PWA for alcohol-abstinence support. Plain HTML/CSS/JS with ES modules, zero runtime dependencies.
Product requirements: `docs/MRD.md`. Data contracts: `docs/DATA_README.md` and the `*.schema.json` files in this folder.

## Layout

```
index.html, styles.css, manifest.webmanifest, sw.js
core/                  core.mjs, core.test.mjs, SPEC_CORE.md  (unchanged; the test reads ../core_test_cases.json)
core_test_cases.json   shared JS/Kotlin reference cases (tolerance 1e-6)
model_constants.json   constants and evidence status
*.schema.json          data contracts (profile, records, bar, export, timeline)
sample_export.json     fictional export used for checks
src/main.js            bootstrap + service worker registration
src/version.js         APP_VERSION, BUILD, BUILD_DATE, RELEASED: the single source of the version shown in the header and written to exports
src/changelog.js       version history shown on About (#/o-aplikaci); src/domain/changelog.js orders it and checks it; src/ui/about.js renders it
src/core-adapter.js    only layer allowed to import core.mjs; exposes UI-approved functions
src/data/db.js         IndexedDB `abstinence-local` (stores per docs/DATA_README.md)
src/data/validate.js   validation entry point; fails closed until a validator is configured
src/data/schema-validator.js  small JSON Schema 2020-12 validator (only the keywords our schemas use)
src/data/schemas.js    loads the *.schema.json files in the browser
src/data/export.js     export/import envelope: JCS + SHA-256, version/schema/checksum/integrity checks
src/domain/streak.js   pure streak / confirmed-days logic (variant A), no storage
src/domain/today.js    pure helpers for the Dnes view (check-in record, relapse events, morning review of yesterday, relapse-mode profile)
src/domain/drinks.js   real drinks saved with a relapse event (catalogue copy or custom), pure; not the virtual bar
tests/                 unit tests (npm test); tests/browser/ = browser + accessibility tests (npm run test:browser)
src/domain/history.js  pure month view model (rows, filters, counts)
src/domain/achievements.js  milestone catalog and unlock rules (MRD 12.9, 12.22), pure
src/domain/profile.js  profile form builder, disclaimer consent helpers, pure
src/domain/risk.js     risk-day questionnaire: questions, rules (TEST WORDING, MRD 4.4a), record builder, pure
src/domain/bar.js      virtual bar: drinks, log entries, period windows, money, 7-day series, pure
src/domain/units.js    metric/imperial display conversion (storage stays kg/cm/ml), pure
src/domain/body.js     "Tělo" layer: qualitative body-system stages, evidence levels, references, flame-avatar tiers; no numbers, pure
src/domain/anchor.js   time anchor of the current run (later of profile.abstinence_started_at and the latest relapse), elapsed time, moment checks, runs; pure
src/domain/body-hours.js  hourly game layer for the first 48 h: chapters, countdown, safety strip until 72 h, "pocit" records; pure
src/domain/hour-history.js  hourly history for Historie (chapters reached, moments, earlier runs); pure
src/domain/flame-art.js  layout of the painted flame (atlas rectangles, tier sizes, coal spots; mirrors assets/atlas.json), pure geometry only
src/domain/game.js       game layer: the five needs, 6 h / daily windows, fuel (the sixth slot is a feeling or a craving that passed), keeper pose, craving counters (`gameState`), pure
src/domain/scene.js       the home of the first month (MRD 4.6e): catalogue of 30 objects for days 2-31, unlock rule, progress that never shrinks, mode ids, pure
src/domain/scene-art.js, scene-art-data.js  the painted home (MRD 4.6f): floor model (footprints, walls, depth order, shadows), per-sprite edge calibration (owner's Isometry v0.2 pack), tabletop surfaces for dishes and desk items, fireplace and flame housing, layers by day, keeper seats and poses, the widening view; calibration data first taken from the owner's asset pack, pure
assets/medieval/         room, objects and keeper poses of the home (WebP, from the owner's pack)
src/domain/craving.js    cravings (MRD 4.6d): build/close records, derived duration, 12 h "unknown", retro entries, own-numbers statistics with minimum counts, pure
src/domain/keeper-art.js abstract keeper silhouette (three poses) and its placement, pure data
src/ui/keeper.js, src/ui/needs.js  draw the keeper and the "Strážce ohně" needs card
src/ui/scene.js          the "Dům" card on Tělo (text); src/ui/scene-stage.js draws the painted home with the flame inside
src/ui/craving.js, src/ui/care.js  "Mám chuť" entry, the craving screen (hidden route #/chut), close/retro forms, statistics card; shared tick of a need
src/ui/                shell (6 tabs), body view + painted flame avatar, hourly and daily phase (src/ui/body.js), "Dal/a jsem si" with a time and drinks (src/ui/slip.js, drink-rows.js), morning card for yesterday (morning.js), series card (series.js), hourly history (src/ui/history-hours.js), hash router, views: today, history, achievements, settings (backup/restore/delete), profile form + disclaimer (test wording), risk-day questionnaire (hidden route #/dotaznik, test wording), bar (virtual portions, stats, chart, drink editor, BAC-pending card), achievements; shared checkin-form.js, dom.js
src/i18n/cs.js         all Czech user-facing strings
scripts/serve.mjs      dev static server
assets/icons/          placeholder icons
assets/*-atlas.png     painted flame art (brazier, flame frames, effects) + atlas.json; progression-reference.png is a visual reference only and is not precached
docs/                  MRD.md, DATA_README.md, timeline_review.md (+ .json overlay and schema, MRD 12.16)
```

## Commands

```
npm run serve        # http://localhost:8080/   (open it over http://localhost, not file://)
npm test             # unit tests: core, validator, export, streak, today, history, achievements, bar, profile, risk, units, body, anchor, body-hours, hour-history, drinks, morning, flame-art, game, craving, scene
npm run test:browser # 18 browser tests (Python Playwright); see tests/browser/run_all.py for setup
                     #   pip install playwright && python3 -m playwright install chromium
                     #   npm i --no-save axe-core     (enables the automated accessibility checks 09/10)
```

Everything user-facing marked "Testovací verze" (disclaimer, risk-day questionnaire) is working wording
without medical or legal review (MRD 12.3, 12.6) and must be reviewed before any public release.

## Versioning

- **Build** (`BUILD` in `src/version.js`): integer, +1 for every delivered build, never reset or reused. It equals N in `sw.js` `SHELL_VERSION = 'shell-N'`; `tests/version.test.mjs` fails when they differ. Build 18 is the first build under this scheme (versioning starts 2026-12-14, builds 13 to 17 are reconstructed in the changelog).
- **App version** (`APP_VERSION`): `0.MINOR.PATCH` until the first public release. MINOR = a larger functional whole, PATCH = a fix on top of one; it changes only at a release cut the owner asks for. `RELEASED` is false while the top changelog entry is `working`.
- The export schema version, the IndexedDB version and the MRD document version are independent counters (MRD 6.3). `app_version` in an export is `<APP_VERSION>+b<BUILD>`.
- Every change to the MRD is stamped in Appendix A (column "Verze / build").
- Per build: bump `BUILD`, `BUILD_DATE` and the shell number in `sw.js`, add the features to the top changelog entry, add new files to `PRECACHE_URLS` (the test checks every file under `src/`), then `npm test` and `npm run test:browser`.

## Rules baked into the skeleton

- A day is confirmed only after it is over (MRD 4.2a). Today is "open": an abstinent check-in dated today is refused by `buildCheckin` and ignored by `statusByDay`; a lapse (check-in "no", relapse event) counts at once. Yesterday is confirmed in the morning card on Dnes (`src/ui/morning.js`); the day boundary is local midnight. "Začít novou sérii" (`src/ui/series.js`) only moves the hour anchor and confirms no day.
- `relapse_events[].drinks` hold real drinks (a copy of the catalogue values or a custom drink); the virtual bar stays virtual. Export schema 1.4.0 (approved, MRD 12.25 e) also adds `records.care_actions`, the done needs of the keeper of the fire (MRD 4.6c). Export schema 1.5.0 adds `records.craving_episodes` (MRD 4.6d; the duration of a craving is derived, never stored, and the app promises no duration); IndexedDB is at version 4.

- No network calls; the CSP in `index.html` limits everything to the app's own origin.
- `sw.js` precaches the app shell only and never touches user data. Bump `SHELL_VERSION` whenever a precached file changes. A new worker waits until the user accepts the update banner.
- `db.js` is the only module that uses IndexedDB. `daily_checkins.date` is a unique index; import and delete run in one transaction.
- `main.js` builds the validator from the schemas at start-up. If that fails, `db.js` keeps refusing every write (fail closed). A schema that uses a keyword the validator does not implement makes start-up fail instead of silently passing; extend `schema-validator.js` and its tests first.
- No blood-concentration estimate in the UI until MRD open point 12.11 is decided (`BAC_UI_ENABLED = false`). The 0.844 deviation from the source is a documented, deliberate convention (MRD 12.14).

## Not done yet

- System notifications (in-app warnings only), PWA icon and install verification, final icons.
- Clinical and legal review of all "Testovací verze" wording, including the Tělo view (MRD 12.3, 12.6, 12.23).
- `timeline.json` stays in the project docs and the app does not load it (MRD 4.5). Its literature review is in `docs/timeline_review.md`; the overlay `docs/timeline_review.json` is not merged yet (MRD 12.16).
- BAC estimate in the UI (MRD 12.11), Android/Kotlin port.
