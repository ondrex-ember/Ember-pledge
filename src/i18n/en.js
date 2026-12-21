// English overlay of the Czech catalog (src/i18n/cs.js), complete since build 35 (L1). The texts are split by area in the
// files of this folder; this module only puts them together and exports the helpers of the language (plurals, dates, month
// names) next to the catalog, as cs.js does.
//
//   en-helpers.js  plural forms, the milestone line of a run, dates and month names
//   en-account.js  frame, Profile and settings, virtual savings, milestones, disclaimer, footer
//   en-daily.js    About, Today, Feelings, Calendar
//   en-body.js     Body and the flame (keeper, hourly journey, body systems and their sources)
//   en-craving.js  craving
//   en-safety.js   risk-day questionnaire
//   en-world.js    the home and My world
//   en-names.js    names of the 365 objects
//
// The English texts (L0, L1) are working translations, not reviewed wording (owner, 18. 12. 2026); the health and safety
// texts are working wording without clinical or legal review (MRD 12.3, 12.6). The region of the English version is the
// Czech one (emergency numbers 155, 112 and 116 123, default drinks and prices).

import { enAccount } from './en-account.js';
import { enBody } from './en-body.js';
import { enCraving } from './en-craving.js';
import { enDaily } from './en-daily.js';
import { enSafety } from './en-safety.js';
import { enWorld } from './en-world.js';

export {
  MONTH_NAMES,
  formatDate,
  formatDateTime,
  pluralCravings,
  pluralDays,
  pluralMonths,
  pluralYears,
} from './en-helpers.js';

export const en = Object.freeze({
  ...enAccount,
  ...enDaily,
  ...enBody,
  ...enCraving,
  ...enSafety,
  ...enWorld,
});
