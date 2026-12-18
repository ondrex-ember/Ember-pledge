import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Keeps the text of the app in one place (MRD NFR-14): outside src/i18n/ no Czech string literal may appear, no module may
// import the Czech catalog directly (it would bypass the active language) and no module may fix a locale tag.

const root = new URL('..', import.meta.url).pathname;

const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? walk(path) : path.endsWith('.js') ? [path] : [];
});

const files = walk('src').map((path) => relative(root, join(root, path)));

// Files that hold language data themselves, or data that is not translated text.
const LANGUAGE_DATA = new Set(['src/changelog.js', 'src/domain/catalog-data.js']);
// Czech-market data that is not UI text yet (region data, a later decision): at most this many literals each.
const REGION_DATA = Object.freeze({
  'src/domain/bar.js': 3, // names of the preset drinks (Czech region)
  'src/domain/body.js': 1, // a bibliographic reference
});

const DIACRITICS = /[áéěíóúůýčďňřšťžÁÉĚÍÓÚŮÝČĎŇŘŠŤŽ]/;

/** Source without comments (strings are kept, so a "//" inside a string survives). */
function withoutComments(source) {
  let out = '';
  let quote = null;
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (quote) {
      out += c;
      if (c === '\\') { out += source[i + 1] ?? ''; i += 1; } else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; out += c; continue; }
    if (c === '/' && source[i + 1] === '/') { while (i < source.length && source[i] !== '\n') i += 1; out += '\n'; continue; }
    if (c === '/' && source[i + 1] === '*') { i = source.indexOf('*/', i + 2); if (i < 0) break; i += 1; continue; }
    out += c;
  }
  return out;
}

const LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
const czechLiterals = (source) => (withoutComments(source).match(LITERAL) ?? []).filter((text) => DIACRITICS.test(text));

test('the scanner sees a Czech literal and ignores comments', () => {
  assert.deepEqual(czechLiterals("const a = 'Dům'; // Přeskočit\n/* Ještě */ const b = \"ok\";"), ["'Dům'"]);
  assert.deepEqual(czechLiterals("const url = 'http://x'; const t = `Řádek ${1}`;"), ['`Řádek ${1}`']);
  assert.deepEqual(czechLiterals('// jen komentář: Žádný'), []);
});

test('no Czech string literal outside src/i18n/ (except language data and the listed region data)', () => {
  const found = {};
  for (const file of files) {
    if (file.startsWith('src/i18n/') || LANGUAGE_DATA.has(file)) continue;
    const literals = czechLiterals(readFileSync(join(root, file), 'utf8'));
    if (literals.length > 0) found[file] = literals.length;
  }
  const allowed = {};
  for (const [file, count] of Object.entries(found)) {
    if (file in REGION_DATA) {
      assert.ok(count <= REGION_DATA[file], `${file} has ${count} Czech literals, allowed ${REGION_DATA[file]}`);
    } else allowed[file] = count;
  }
  assert.deepEqual(allowed, {}, 'move these texts to src/i18n/cs.js and use msg');
});

test('the allowed region data still exists (an entry that no longer applies must be removed)', () => {
  for (const [file, count] of Object.entries(REGION_DATA)) {
    assert.ok(czechLiterals(readFileSync(join(root, file), 'utf8')).length > 0, `${file} no longer has Czech literals; drop it from REGION_DATA`);
    assert.ok(count > 0);
  }
});

test('no module outside src/i18n/ imports the Czech catalog or a locale module directly', () => {
  const direct = /from\s+['"][^'"]*i18n\/(cs|en)\.js['"]/;
  const offenders = files.filter((file) => !file.startsWith('src/i18n/') && direct.test(readFileSync(join(root, file), 'utf8')));
  assert.deepEqual(offenders, [], 'import from src/i18n/index.js');
});

test('no module outside src/i18n/ fixes a locale tag or a collation', () => {
  const fixed = /['"](?:cs|en)(?:-[A-Z]{2})?['"]/;
  const offenders = [];
  for (const file of files) {
    if (file.startsWith('src/i18n/') || LANGUAGE_DATA.has(file)) continue;
    const source = withoutComments(readFileSync(join(root, file), 'utf8'));
    if (/(?:Intl\.\w+|localeCompare|toLocale\w+)\s*\([^)]*['"](?:cs|en)/.test(source) || (/Intl\./.test(source) && fixed.test(source))) offenders.push(file);
  }
  assert.deepEqual(offenders, [], 'use intlDateTime, intlNumber and compareText from src/i18n/index.js');
});
