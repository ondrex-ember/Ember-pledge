// View registry. Each view is `(container, ctx) => void`, where
// ctx = { db, core }. Views talk to storage only through src/data/db.js (MRD 7.3).

import { cs } from '../i18n/cs.js';
import { renderAbout } from './about.js';
import { renderAchievements } from './achievements.js';
import { renderBar } from './bar.js';
import { renderBody } from './body.js';
import { renderCraving } from './craving.js';
import { renderHistory } from './history.js';
import { renderRisk } from './risk.js';
import { renderSettings } from './settings.js';
import { renderToday } from './today.js';

export const VIEWS = Object.freeze({
  today: renderToday,
  history: renderHistory,
  bar: renderBar,
  achievements: renderAchievements,
  body: renderBody,
  settings: renderSettings,
  risk: renderRisk,
  craving: renderCraving,
  about: renderAbout,
});
