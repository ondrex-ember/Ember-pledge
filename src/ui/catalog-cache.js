// Keeps the pictures of the world's catalog (Můj svět) available offline (MRD 7.1, NFR-11). They are not part of the precache
// (about 18 MB for 365 pictures, and a new build would fetch them all again): the service worker holds
// them in a cache of their own and this asks it to fetch the ones that are unlocked and not stored yet.
// The message carries only the paths of public picture files; nothing is stored, read or sent anywhere else.
//
// Best effort: without a service worker, on a data saver or when the worker is the old version (it
// ignores the message), the pictures still load when they are shown, and the worker keeps what it served.

import { unlockedSprites } from '../domain/catalog.js';

let lastDays = -1;

/** Asks the active service worker to store the pictures of the objects unlocked at `days`. Once for each new day. */
export function warmCatalog({ days }) {
  if (days === lastDays) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (navigator.connection?.saveData) return;
  lastDays = days;
  navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage({ type: 'CATALOG_WARM', urls: unlockedSprites({ days }) }))
    .catch(() => {});
}
