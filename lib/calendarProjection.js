import { plannedForSlot } from './planGenerator';
import { PHASES, DAY_TYPES, shouldDeferLongToss } from './algorithm';

// The calendar shows four weeks. The app only plans about a week ahead, so days past the
// last planned row are drawn from the weekly pattern for the athlete's current phase.
// They are a preview: a Deload, a skipped day or a move to the next phase can change them.
export const CALENDAR_DAYS = 28;

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };

/**
 * Preview days after the last planned row, up to throughDate (a 'YYYY-MM-DD').
 * Returns { 'YYYY-MM-DD': { slot, day_type, hybrid } }.
 */
export function projectDays(profile, lastSlot, lastDate, throughDate) {
  const out = {};
  if (!profile || lastSlot == null || !lastDate || !throughDate) return out;
  const phase = profile.phase ?? PHASES.BUILDUP;
  const start = parse(lastDate);
  const end = parse(throughDate);
  for (let i = 1; ; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (d > end) break;
    const slot = lastSlot + i;
    const plan = plannedForSlot(profile, slot, phase);
    const deferred = plan.day_type === DAY_TYPES.LONG_TOSS && shouldDeferLongToss(profile.shutdown, false);
    out[fmt(d)] = { slot, day_type: deferred ? DAY_TYPES.MODERATE : plan.day_type, hybrid: plan.hybrid ?? null };
  }
  return out;
}

export const lastPreviewDate = (todayStr) => {
  const t = parse(todayStr);
  return fmt(new Date(t.getFullYear(), t.getMonth(), t.getDate() + CALENDAR_DAYS - 1));
};
