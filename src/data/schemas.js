// Loads the JSON Schema files shipped with the app (precached by sw.js).
// Browser only; the Node tests read the same files from disk.

import { KIND_SCHEMA } from './validate.js';

const FILES = [...new Set(Object.values(KIND_SCHEMA).map((spec) => spec.split('#')[0]))];

export async function loadSchemas() {
  const root = new URL('../../', import.meta.url);
  return Promise.all(
    FILES.map(async (file) => {
      const response = await fetch(new URL(file, root));
      if (!response.ok) throw new Error(`Cannot load ${file}`);
      return response.json();
    })
  );
}
