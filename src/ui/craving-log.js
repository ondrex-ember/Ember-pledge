// Záznamy > Chutě (build 31, MRD 12.38): the overview of the cravings. Start a craving (or return to the running one),
// back-fill an earlier one, read the statistics and find the help. The running craving itself lives on #/chut
// (src/ui/craving.js); no rule or number is computed here, everything comes from src/domain/craving.js through craving.js.

import { msg } from '../i18n/index.js';
import { runningEpisode } from '../domain/craving.js';
import { cravingCard, cravingRetroCard, cravingStartCard, helpCard, loadCravings, statsCard } from './craving.js';
import { el } from './dom.js';

const c = msg.craving;

export function renderCravingLog(container, ctx) {
  const { db } = ctx;
  container.append(el('h2', {}, msg.views.cravings.title, ' ', el('span', { class: 'badge' }, c.badge)));
  if (!db) {
    container.append(el('p', { role: 'alert' }, msg.errors.storage));
    return;
  }

  const status = el('p', { id: 'cravings-message', role: 'status' });
  const body = el('div', { id: 'cravings-body' });
  container.append(el('p', { class: 'muted' }, c.log.intro), status, body);

  async function load(message = '') {
    const nowMs = Date.now();
    const episodes = await loadCravings(db, nowMs);
    if (!body.isConnected) return;
    status.textContent = message;
    const running = runningEpisode(episodes);
    body.replaceChildren(
      running ? cravingCard({ db, episode: running, nowMs }) : cravingStartCard({ db }),
      cravingRetroCard({ db, onSaved: () => load(c.retro.saved) }),
      statsCard(episodes, nowMs),
      helpCard()
    );
  }

  load().catch(() => {
    if (body.isConnected) body.textContent = c.errors.load;
  });
}
