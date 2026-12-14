// Small JSON Schema (draft 2020-12) validator covering exactly the keywords used by the
// project schemas (profile, records, bar, export). Pure and synchronous: no DOM, no fetch,
// so it runs unchanged in the browser and in Node tests.
//
// Safety properties:
//  - a schema using a keyword this file does not implement makes createValidator() THROW,
//    so extending a schema can never silently weaken validation;
//  - error objects carry only a keyword and an instance path, never instance values,
//    because instances are personal data (MRD NFR-03).

import { KIND_SCHEMA } from './validate.js';

const ANNOTATIONS = new Set([
  '$schema', '$id', '$comment', '$defs', 'title', 'description', 'readOnly',
]);

const ASSERTIONS = new Set([
  'type', 'properties', 'required', 'additionalProperties', 'items',
  'minimum', 'maximum', 'exclusiveMinimum', 'enum', 'const', 'minLength',
  'uniqueItems', 'format', 'pattern', '$ref',
]);

const FORMATS = new Set(['date', 'date-time']);

// ---------------------------------------------------------------- helpers

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    return a.length === b.length && a.every((item, index) => deepEqual(item, b[index]));
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  return keysA.length === keysB.length && keysA.every((key) => key in b && deepEqual(a[key], b[key]));
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function matchesType(type, value) {
  switch (type) {
    case 'null': return value === null;
    case 'boolean': return typeof value === 'boolean';
    case 'object': return isPlainObject(value);
    case 'array': return Array.isArray(value);
    case 'string': return typeof value === 'string';
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'integer': return typeof value === 'number' && Number.isInteger(value);
    default: throw new Error(`Unsupported type in schema: ${type}`);
  }
}

function isValidDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

// RFC 3339 date-time with mandatory offset ("Z" or ±hh:mm).
function isValidDateTime(text) {
  const match =
    /^(\d{4}-\d{2}-\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(\.\d+)?([Zz]|[+-](\d{2}):(\d{2}))$/.exec(text);
  if (!match) return false;
  if (!isValidDate(match[1])) return false;
  const [hour, minute, second] = [Number(match[2]), Number(match[3]), Number(match[4])];
  if (hour > 23 || minute > 59 || second > 60) return false;
  if (match[7] !== undefined && (Number(match[7]) > 23 || Number(match[8]) > 59)) return false;
  return true;
}

function resolvePointer(document, fragment) {
  if (fragment === '' || fragment === '#') return document;
  const pointer = decodeURIComponent(fragment.replace(/^#/, ''));
  if (!pointer.startsWith('/')) throw new Error(`Unsupported $ref fragment: ${fragment}`);
  let node = document;
  for (const raw of pointer.slice(1).split('/')) {
    const key = raw.replace(/~1/g, '/').replace(/~0/g, '~');
    if (node === null || typeof node !== 'object' || !(key in node)) {
      throw new Error(`Unresolvable $ref fragment: ${fragment}`);
    }
    node = node[key];
  }
  return node;
}

// ---------------------------------------------------------------- compile-time checks

function assertSupported(schema, where) {
  if (typeof schema === 'boolean') return;
  if (!isPlainObject(schema)) throw new Error(`Schema at ${where} is not an object`);
  for (const [keyword, value] of Object.entries(schema)) {
    if (!ANNOTATIONS.has(keyword) && !ASSERTIONS.has(keyword)) {
      throw new Error(`Unsupported JSON Schema keyword "${keyword}" at ${where}`);
    }
    if (keyword === 'format' && !FORMATS.has(value)) {
      throw new Error(`Unsupported format "${value}" at ${where}`);
    }
    if (keyword === 'pattern') new RegExp(value, 'u'); // throws on an invalid pattern
    if (keyword === 'properties') {
      for (const [name, sub] of Object.entries(value)) assertSupported(sub, `${where}/properties/${name}`);
    }
    if (keyword === '$defs') {
      for (const [name, sub] of Object.entries(value)) assertSupported(sub, `${where}/$defs/${name}`);
    }
    if (keyword === 'items') assertSupported(value, `${where}/items`);
    if (keyword === 'additionalProperties') assertSupported(value, `${where}/additionalProperties`);
  }
}

// ---------------------------------------------------------------- validator

/**
 * @param {object[]} schemaDocuments  Parsed schema files; each needs an absolute `$id`.
 * @returns {(kind:string, value:unknown) => {ok:boolean, errors:{keyword:string, path:string}[]}}
 *   Plug it into configureValidator() from validate.js.
 */
export function createValidator(schemaDocuments) {
  const byId = new Map();
  const byFile = new Map();
  for (const document of schemaDocuments) {
    if (typeof document.$id !== 'string') throw new Error('Every schema document needs a $id');
    assertSupported(document, document.$id);
    byId.set(document.$id, document);
    byFile.set(document.$id.slice(document.$id.lastIndexOf('/') + 1), document);
  }

  function locate(reference, base) {
    const resolved = new URL(reference, base);
    const fragment = resolved.hash;
    resolved.hash = '';
    const document = byId.get(resolved.href);
    if (!document) throw new Error(`Unresolvable $ref: ${reference}`);
    return { schema: resolvePointer(document, fragment), base: document.$id };
  }

  function check(schema, value, base, path, errors) {
    if (schema === true) return;
    if (schema === false) {
      errors.push({ keyword: 'false schema', path });
      return;
    }
    const fail = (keyword) => errors.push({ keyword, path });

    if (schema.$ref !== undefined) {
      const target = locate(schema.$ref, base);
      check(target.schema, value, target.base, path, errors);
    }

    if (schema.type !== undefined) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.some((type) => matchesType(type, value))) {
        fail('type');
        return; // other keywords would only add noise for a wrong-typed instance
      }
    }
    if (schema.const !== undefined && !deepEqual(schema.const, value)) fail('const');
    if (schema.enum !== undefined && !schema.enum.some((option) => deepEqual(option, value))) {
      fail('enum');
    }

    if (typeof value === 'string') {
      if (schema.minLength !== undefined && [...value].length < schema.minLength) fail('minLength');
      if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) fail('pattern');
      if (schema.format === 'date' && !isValidDate(value)) fail('format');
      if (schema.format === 'date-time' && !isValidDateTime(value)) fail('format');
    }

    if (typeof value === 'number') {
      if (schema.minimum !== undefined && value < schema.minimum) fail('minimum');
      if (schema.maximum !== undefined && value > schema.maximum) fail('maximum');
      if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
        fail('exclusiveMinimum');
      }
    }

    if (Array.isArray(value)) {
      if (schema.items !== undefined) {
        value.forEach((item, index) => check(schema.items, item, base, `${path}/${index}`, errors));
      }
      if (schema.uniqueItems === true) {
        const duplicate = value.some((item, index) =>
          value.some((other, otherIndex) => otherIndex > index && deepEqual(item, other))
        );
        if (duplicate) fail('uniqueItems');
      }
    }

    if (isPlainObject(value)) {
      for (const name of schema.required ?? []) {
        if (!(name in value)) errors.push({ keyword: 'required', path: `${path}/${name}` });
      }
      const properties = schema.properties ?? {};
      for (const [name, sub] of Object.entries(properties)) {
        if (name in value) check(sub, value[name], base, `${path}/${name}`, errors);
      }
      if (schema.additionalProperties !== undefined) {
        for (const name of Object.keys(value)) {
          if (name in properties) continue;
          check(schema.additionalProperties, value[name], base, `${path}/${name}`, errors);
        }
      }
    }
  }

  // Resolve every kind once, so a wrong KIND_SCHEMA entry fails at start-up, not on first write.
  const roots = new Map();
  for (const [kind, spec] of Object.entries(KIND_SCHEMA)) {
    const hash = spec.indexOf('#');
    const file = hash === -1 ? spec : spec.slice(0, hash);
    const fragment = hash === -1 ? '' : spec.slice(hash);
    const document = byFile.get(file);
    if (!document) throw new Error(`Schema file missing for kind ${kind}: ${file}`);
    roots.set(kind, { schema: resolvePointer(document, fragment), base: document.$id });
  }

  return function validateKind(kind, value) {
    const root = roots.get(kind);
    if (!root) throw new RangeError(`Unknown validation kind: ${kind}`);
    const errors = [];
    check(root.schema, value, root.base, '', errors);
    return { ok: errors.length === 0, errors };
  };
}
