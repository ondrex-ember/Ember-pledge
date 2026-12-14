// Hourly history for Historie: the current run's chapters (derived from the anchor, so they
// always fit retroactively), the optional "pocit" moments, and earlier runs. Pure.

import { MS_PER_HOUR, anchorOf, instantOf, runsOf } from './anchor.js';
import { HOURLY_PHASE_HOURS, reachedChapters } from './body-hours.js';

/**
 * @param {{profile:object|null, relapses:object[], moments:object[], nowMs:number}} input
 * @returns {{current:null|{startMs:number, source:string, hours:number, chapters:{id:string, atMs:number}[], moments:object[]},
 *            earlier:{startMs:number, endMs:number, hours:number, moments:number}[],
 *            loose:object[]}}
 */
export function hourHistory({ profile, relapses, moments, nowMs }) {
  const anchor = anchorOf({ profile, relapses });
  const runs = runsOf({ profile, relapses, nowMs });
  const stamped = (moments ?? [])
    .map((moment) => ({ moment, ms: instantOf(moment.occurred_at) }))
    .filter((entry) => entry.ms !== null)
    .sort((a, b) => b.ms - a.ms); // newest first

  const inRun = (run, ms) => ms >= run.startMs && (run.endMs === null || ms < run.endMs);
  const assigned = new Set();
  const earlier = [];
  for (const run of runs) {
    if (run.endMs === null) continue;
    const own = stamped.filter((entry) => inRun(run, entry.ms));
    own.forEach((entry) => assigned.add(entry));
    earlier.push({ startMs: run.startMs, endMs: run.endMs, hours: (run.endMs - run.startMs) / MS_PER_HOUR, moments: own.length });
  }
  earlier.reverse(); // newest first

  let current = null;
  const open = runs.find((run) => run.endMs === null);
  if (open && anchor) {
    const own = stamped.filter((entry) => inRun(open, entry.ms));
    own.forEach((entry) => assigned.add(entry));
    const hours = Math.max(0, (nowMs - open.startMs) / MS_PER_HOUR);
    current = {
      startMs: open.startMs,
      source: open.source,
      hours,
      // Only the first 48 hours are hourly chapters; the rest of the run is daily.
      chapters: reachedChapters({ anchorMs: open.startMs, nowMs }).filter((c) => (c.atMs - open.startMs) / MS_PER_HOUR < HOURLY_PHASE_HOURS),
      moments: own.map((entry) => entry.moment),
    };
  }
  const loose = stamped.filter((entry) => !assigned.has(entry)).map((entry) => entry.moment);
  return { current, earlier, loose };
}
