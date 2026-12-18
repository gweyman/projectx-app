// ============================================================
// PROJECT X — WEEK PLAN BY CHOSEN WEEKDAYS
// The athlete picks which weekdays they throw (CEO, 2026-12-17). This turns
// those weekdays into a 7 day plan: Off on the other days, and the week's day
// types laid on the chosen days in order. PURE and not wired into the plan
// generator yet (see claude/build-log-2026-12-18.md).
//
// Weekdays are numbers, Monday = 0 ... Sunday = 6.
// Hybrid roles: Hybrid A = 'intensity', Hybrid B = 'volume', Hybrid C = 'single'.
// Early Build-up has Hybrid days only. Once they graduate (at 120 ft) Hybrid A
// becomes Moderate and Hybrid B / Hybrid C become Long Toss.
// ============================================================

import { PHASES, DAY_TYPES, OUTPUT_SEQUENCES, OUTPUT_SEQUENCE } from './constants.js';

const { MODERATE: MOD, LIGHT_CATCH: LC, LONG_TOSS: LT, MODERATE_PREP: MP, RECOVERY: REC, OFF } = DAY_TYPES;

// Build-up order of day types by number of throwing days. 'A', 'B', 'C' are the
// Hybrid days; everything else is a normal day type. The 3 day week is placed
// by spacing instead (see buildupThree).
const BUILDUP_ORDER = {
  2: ['C', LC],
  4: ['A', LC, LC, 'B'],
  5: ['A', LC, MP, LC, 'B'],
  6: ['A', LC, MP, LC, 'B', REC],
  7: ['A', LC, MP, REC, 'B', REC, OFF],
};

const mod7 = (n) => ((n % 7) + 7) % 7;

/** Chosen weekdays, cleaned: unique, 0 to 6, ascending. */
export function cleanWeekdays(weekdays) {
  return [...new Set((weekdays ?? []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
}

/**
 * Chosen weekdays in plan order. The plan starts on the first chosen day after
 * the longest gap of Off days (ties go to the earliest weekday).
 */
export function orderedThrowDays(weekdays) {
  const days = cleanWeekdays(weekdays);
  if (days.length < 2) return days;
  let startIdx = 0;
  let best = -1;
  days.forEach((d, i) => {
    const prev = days[(i + days.length - 1) % days.length];
    const gap = mod7(d - prev) || 7;
    if (gap > best) { best = gap; startIdx = i; }
  });
  return [...days.slice(startIdx), ...days.slice(0, startIdx)];
}

/**
 * 3 day Build-up: Hybrid A and Hybrid B go on the two days 72 hours apart when
 * there are any, otherwise 48 hours apart (then 96). The third day is the light
 * day. A comes first, then B. Returns { A, B, light } as weekdays.
 */
function buildupThree(days) {
  const dist = (from, to) => mod7(to - from);
  for (const want of [3, 2, 4, 1, 5]) {
    for (const a of days) {
      for (const b of days) {
        if (a !== b && dist(a, b) === want) {
          return { A: a, B: b, light: days.find((d) => d !== a && d !== b) };
        }
      }
    }
  }
  return null;
}

/**
 * The 7 day plan for the chosen weekdays.
 * Returns an array of 7 entries (index = weekday, Monday first):
 *   { day_type, hybrid }  where hybrid is 'A' | 'B' | 'C' | null.
 * hybrid is set only for early Build-up Hybrid days (they are Moderate type days).
 */
export function planWeekByWeekdays({ phase = PHASES.BUILDUP, weekdays, graduated = false }) {
  const days = cleanWeekdays(weekdays);
  const week = Array.from({ length: 7 }, () => ({ day_type: OFF, hybrid: null }));
  if (days.length < 2) return week;

  const put = (weekday, token) => {
    if (token === 'A') week[weekday] = graduated ? { day_type: MOD, hybrid: null } : { day_type: MOD, hybrid: 'A' };
    else if (token === 'B') week[weekday] = graduated ? { day_type: LT, hybrid: null } : { day_type: MOD, hybrid: 'B' };
    else if (token === 'C') week[weekday] = graduated ? { day_type: LT, hybrid: null } : { day_type: MOD, hybrid: 'C' };
    else week[weekday] = { day_type: token, hybrid: null };
  };

  if (phase === PHASES.OUTPUT) {
    const order = orderedThrowDays(days);
    const seq = OUTPUT_SEQUENCES[Math.min(days.length, 7)] ?? OUTPUT_SEQUENCE.slice(0, days.length);
    order.forEach((d, i) => put(d, seq[i] ?? OFF));
    return week;
  }

  // Build-up (other phases are not laid out by weekday yet).
  if (days.length === 3) {
    const t = buildupThree(days);
    put(t.A, 'A');
    put(t.B, 'B');
    put(t.light, LC);
    return week;
  }
  const order = orderedThrowDays(days);
  const seq = BUILDUP_ORDER[Math.min(days.length, 7)];
  order.forEach((d, i) => put(d, seq[i] ?? OFF));
  return week;
}
