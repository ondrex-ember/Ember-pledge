// View registry. Each view is `(container, ctx) => void | (() => void)`, where ctx = { db, core }. A view that starts
// timers returns the function that stops them; the shell calls it before the next view replaces this one (MRD 12.35).
// Views talk to storage only through src/data/db.js (MRD 7.3).

import { renderAbout } from './about.js';
import { renderAchievements } from './achievements.js';
import { renderBar } from './bar.js';
import { renderBody } from './body.js';
import { renderBodySystems } from './body-systems.js';
import { renderCraving } from './craving.js';
import { renderCravingLog } from './craving-log.js';
import { renderFeelings } from './feelings.js';
import { renderHistory } from './history.js';
import { renderRisk } from './risk.js';
import { renderSettings } from './settings.js';
import { renderToday } from './today.js';

export const VIEWS = Object.freeze({
  today: renderToday,
  history: renderHistory,
  cravings: renderCravingLog,
  feelings: renderFeelings,
  bar: renderBar,
  achievements: renderAchievements,
  body: renderBody,
  bodySystems: renderBodySystems,
  settings: renderSettings,
  risk: renderRisk,
  craving: renderCraving,
  about: renderAbout,
});
