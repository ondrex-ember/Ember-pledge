// Disclaimer (TEST WORDING, MRD 12.6): a non-blocking notice until the user acknowledges it,
// and a permanent copy in Profil a nastavení. Acknowledging only records a time stamp; nothing
// in the app is locked behind it (MRD NFR-08).

import { cs } from '../i18n/cs.js';
import { getProfile, saveProfile } from '../data/db.js';
import { localTimestamp } from '../domain/bar.js';
import { disclaimerAcceptedAt, profileWithDisclaimerAccepted } from '../domain/profile.js';
import { el } from './dom.js';

const t = cs.disclaimer;
const CHANGED = 'pledge:disclaimer-changed';

function formatWhen(iso) {
  try {
    return new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Render the notice into `slot` and keep it in step with the stored consent.
 * `always`: also show it after acknowledgement (Settings); otherwise it disappears.
 */
export function mountDisclaimer(slot, { db }, { always = false } = {}) {
  if (!db) return;
  const message = el('p', { class: 'muted', role: 'status' });

  async function refresh() {
    const profile = await getProfile(db);
    if (!slot.isConnected) return;
    const acceptedAt = disclaimerAcceptedAt(profile);
    if (acceptedAt && !always) {
      slot.replaceChildren();
      return;
    }
    const id = always ? 'disclaimer-settings-h' : 'disclaimer-h';
    const card = el(
      'section',
      { class: always ? 'card' : 'card notice', id: always ? 'disclaimer-settings' : 'disclaimer-card', 'aria-labelledby': id },
      el(always ? 'h3' : 'h2', { id }, always ? t.settingsHeading : t.heading, ' ', el('span', { class: 'badge' }, t.badge)),
      el('p', { class: 'muted' }, t.testNote),
      el('ul', { class: 'plain-list' }, ...t.points.map((point) => el('li', {}, point)))
    );
    if (acceptedAt) {
      card.append(el('p', { id: 'disclaimer-status' }, t.acceptedAt(formatWhen(acceptedAt))));
    } else {
      const accept = el('button', { type: 'button', id: 'disclaimer-accept' }, t.accept);
      accept.addEventListener('click', async () => {
        accept.disabled = true;
        try {
          const current = await getProfile(db);
          await saveProfile(db, profileWithDisclaimerAccepted(current, localTimestamp(new Date())));
          window.dispatchEvent(new Event(CHANGED));
          message.textContent = t.saved;
        } catch {
          accept.disabled = false;
          message.textContent = t.failed;
        }
      });
      card.append(always ? el('p', { class: 'muted' }, t.notAccepted) : '', el('p', { class: 'actions' }, accept), message);
    }
    slot.replaceChildren(card);
  }

  const onChange = () => {
    if (slot.isConnected) refresh().catch(() => {});
    else window.removeEventListener(CHANGED, onChange);
  };
  window.addEventListener(CHANGED, onChange);
  refresh().catch(() => {});
}
