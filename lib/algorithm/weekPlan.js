// ============================================================
// PROJECT X — WEEK PLAN BY CHOSEN WEEKDAYS
// Lays a week's day types onto a 7 place week. The program runs in slots, not
// weekdays (CEO, 2026-12-19): the plan generator hands this a fixed pattern of
// "slot days" for each number of throwing days (SLOT_DAYS in lib/planGenerator.js),
// and place 0 of the week is slot 1, 8, 15 ... PURE.
//
// Weekdays are numbers, Monday = 0 ... Sunday = 6.
// Hybrid roles: Hybrid A = 'intensity', Hybrid B = 'volume', Hybrid C = 'single'.
// Early Build-up has Hybrid days only. Once they graduate (at 120 ft) Hybrid A
// becomes Moderate and Hybrid B / Hybrid C become Long Toss.
// ============================================================

import { PHASES, DAY_TYPES, OUTPUT_SEQUENCES, OUTPUT_SEQUENCE, BULLPEN_WEEK_SEQUENCE } from './constants.js';

const { BULLPEN: BP, BULLPEN_TOUCH: TF, MODERATE: MOD, LIGHT_CATCH: LC, LONG_TOSS: LT, MODERATE_PREP: MP, RECOVERY: REC, OFF } = DAY_TYPES;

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
// ---- Bullpen phase (CEO decisions, 2026-12-18) ----
// Two bullpens a week (5 or more throwing days, from week 3 of the phase):
// Touch and Feel on day 1 and the Bullpen on day 4, 72 hours apart. Sets with 6
// and 7 days are the same plan; the 7th throwing day is Off (one Off day always).
const BULLPEN_TWO_ORDER = {
  5: [TF, REC, MP, BP, REC],
  6: [TF, REC, MP, BP, REC, LT],
  7: [TF, REC, MP, BP, REC, LT, OFF],
};

// One Bullpen a week, 3 throwing days. Gaps are the Off days between the throwing
// days, going round the week. Each pattern lists the day types in that order.
const BULLPEN_THREE_PATTERNS = [
  { gaps: [0, 0, 4], types: [MP, LC, BP] },
  { gaps: [0, 1, 3], types: [LC, MP, BP] },
  { gaps: [0, 3, 1], types: [LC, BP, LT] },
  { gaps: [0, 2, 2], types: [LC, BP, LT] },
  { gaps: [1, 1, 2], types: [LT, BP, MOD] },
];

// One Bullpen a week, 4 throwing days (CEO's sheet tab "Bullpen 4-7 day").
const MS = DAY_TYPES.MODERATE_MIDSLOPE;
const BULLPEN_FOUR_PATTERNS = [
  { gaps: [0, 0, 0, 3], types: [MP, LC, BP, REC] },
  { gaps: [0, 0, 1, 2], types: [MP, LC, BP, MOD] },
  { gaps: [0, 0, 2, 1], types: [MP, LC, BP, LT] },
  { gaps: [0, 1, 0, 2], types: [BP, REC, MS, LT] },
  { gaps: [0, 1, 1, 1], types: [BP, REC, MS, LT] },
];

// One Bullpen a week, 5 to 7 throwing days: the same order for every weekday
// choice (the week starts after the longest rest). Midslope is 72 hours from the Bullpen.
const BULLPEN_ONE_ORDER = {
  5: [MS, LC, MP, BP, REC],
  6: [MP, LC, BP, REC, LT, MS],
  7: [MP, LC, BP, REC, LT, MS, OFF],
};

/** Match the Off days between the throwing days (any rotation) to a pattern table. */
function bullpenPattern(days, patterns) {
  const n = days.length;
  const g = days.map((d, i) => mod7(days[(i + 1) % n] - d - 1 + (i === n - 1 ? 0 : 0)));
  // the gap after the last day wraps round the week
  g[n - 1] = days[0] + 7 - days[n - 1] - 1;
  for (let r = 0; r < n; r++) {
    const gaps = Array.from({ length: n }, (_, i) => g[(r + i) % n]);
    const hit = patterns.find((p) => p.gaps.every((x, i) => x === gaps[i]));
    if (hit) return Array.from({ length: n }, (_, i) => ({ weekday: days[(r + i) % n], type: hit.types[i], gapAfter: gaps[i] }));
  }
  return null;
}

const bullpenThree = (days) => bullpenPattern(days, BULLPEN_THREE_PATTERNS);

// One Bullpen a week, 2 throwing days: what comes before the Bullpen depends on
// the Off days between them, counted from the earlier weekday to the later one.
function bullpenTwo(days) {
  // Calendar order: the earlier weekday leads, the later weekday is the Bullpen.
  const between = days[1] - days[0] - 1;
  const lead = between <= 1 ? MP : between === 2 ? LT : DAY_TYPES.MODERATE_MIDSLOPE;
  return { first: days[0], lead, bullpenDay: days[1] };
}

export function planWeekByWeekdays({ phase = PHASES.BUILDUP, weekdays, graduated = false, twoBullpens = false }) {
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

  if (phase === PHASES.BULLPEN) {
    if (days.length === 2) {
      const t = bullpenTwo(days);
      put(t.first, t.lead);
      put(t.bullpenDay, BP);
      return week;
    }
    if (days.length === 3) {
      const t = bullpenThree(days);
      if (t) {
        t.forEach((x) => {
          const afterBullpen = (() => {
            const before = t.find((y) => mod7(y.weekday + y.gapAfter + 1) === x.weekday);
            return before?.type === BP && before.gapAfter === 0;
          })();
          put(x.weekday, x.type === LT && afterBullpen ? REC : x.type);
        });
        return week;
      }
    }
    if (days.length === 4 && !twoBullpens) {
      const t = bullpenPattern(days, BULLPEN_FOUR_PATTERNS);
      if (t) { t.forEach((x) => put(x.weekday, x.type)); return week; }
    }
    if (days.length >= 5) {
      const order = orderedThrowDays(days);
      const seq = (twoBullpens ? BULLPEN_TWO_ORDER : BULLPEN_ONE_ORDER)[Math.min(days.length, 7)];
      order.forEach((d, i) => put(d, seq[i] ?? OFF));
      return week;
    }
    // 4 days, or 5+ days on the first two weeks: not decided yet. Keep the
    // original 7 slot Bullpen week, laid on the chosen days in order.
    const order = orderedThrowDays(days);
    order.forEach((d, i) => put(d, BULLPEN_WEEK_SEQUENCE[i] ?? OFF));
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
