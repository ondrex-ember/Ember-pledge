// Guards the versioning rules (docs/MRD.md 6.3, skill ember-pledge-versioning):
// one build number, kept equal to the service worker's shell number, with new files precached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { APP_VERSION, APP_VERSION_FULL, BUILD, BUILD_DATE, RELEASED } from '../src/version.js';
import { APP_VERSION as EXPORT_APP_VERSION } from '../src/data/export.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const sw = read('sw.js');

test('version constants have the expected shape', () => {
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.ok(Number.isInteger(BUILD) && BUILD > 0);
  assert.match(BUILD_DATE, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(typeof RELEASED, 'boolean');
  assert.equal(APP_VERSION_FULL, `${APP_VERSION}+b${BUILD}`);
});

test('the shell number in sw.js equals BUILD (sw.js cannot import ES modules)', () => {
  const match = /const SHELL_VERSION = 'shell-(\d+)';/.exec(sw);
  assert.ok(match, 'SHELL_VERSION literal not found in sw.js');
  assert.equal(Number(match[1]), BUILD);
});

test('the export records the application version and build', () => {
  assert.equal(EXPORT_APP_VERSION, APP_VERSION_FULL);
});

function precached() {
  const block = /const PRECACHE_URLS = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(block, 'PRECACHE_URLS not found in sw.js');
  return new Set([...block[1].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]));
}

test('the files of the version feature are precached', () => {
  const list = precached();
  for (const file of ['src/version.js', 'src/changelog.js', 'src/domain/changelog.js', 'src/ui/about.js']) {
    assert.ok(list.has(file), `${file} missing from PRECACHE_URLS`);
  }
});

test('every module under src/ is precached (offline start would break otherwise)', () => {
  const list = precached();
  const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []);
  const missing = walk('src').filter((file) => !list.has(file));
  assert.deepEqual(missing, []);
});
