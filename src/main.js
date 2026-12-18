// Bootstrap: open IndexedDB, load the calculation core via the adapter, mount the shell,
// register the service worker. No network requests other than loading the app's own files.

import * as core from './core-adapter.js';
import { openDb } from './data/db.js';
import { createValidator } from './data/schema-validator.js';
import { loadSchemas } from './data/schemas.js';
import { configureValidator } from './data/validate.js';
import { msg } from './i18n/index.js';
import { initTheme } from './ui/appearance.js';
import { mountShell } from './ui/shell.js';

async function registerServiceWorker(offerUpdate) {
  if (!('serviceWorker' in navigator)) return;

  // Reload on takeover only when this page was already controlled; otherwise the very
  // first install (clients.claim) would reload a page that is already fresh.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });

  const offer = (worker) =>
    offerUpdate(() => worker.postMessage({ type: 'SKIP_WAITING' }));

  const watch = (worker) => {
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
    });
  };

  if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
  if (registration.installing) watch(registration.installing);
  registration.addEventListener('updatefound', () => watch(registration.installing));
}

async function boot() {
  initTheme(); // theme-boot.js has set it before the first paint; this keeps the document and the stored choice in line
  const root = document.getElementById('app');

  let db = null;
  let storageFailed = false;
  try {
    db = await openDb();
  } catch {
    storageFailed = true;
  }

  // Without a working validator db.js refuses every write (fail closed), so a failure
  // here is safe to ignore at start-up.
  try {
    configureValidator(createValidator(await loadSchemas()));
  } catch {
    // keep the stub
  }

  const shell = mountShell(root, { db, core });
  if (storageFailed) shell.showFatal(msg.errors.storage);

  try {
    await registerServiceWorker(shell.showUpdateBanner);
  } catch {
    // The app works without a service worker; it just will not be available offline.
  }
}

boot();
