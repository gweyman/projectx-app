import { colors } from './theme';
// Client-safe day-type helpers. Deliberately does NOT import the algorithm
// engine: that would ship the Jaeger chart and every rule into the browser.

export const DAY_LABELS = {
  high_intent_plus: 'High Intent+',
  high_intent_plus_plus: 'High Intent++',
  long_toss: 'Long Toss',
  moderate: 'Moderate',
  moderate_prep: 'Moderate Prep',
  moderate_midslope: 'Moderate Midslope',
  light_catch: 'Light Catch',
  recovery: 'Recovery',
  bullpen: 'Bullpen',
  bullpen_touch: 'Touch and Feel',
  deload: 'Deload',
  off: 'Off',
  game: 'Game',
};

// Build-up Moderate days are the "hybrid" days that build the arm back up
// (CEO, 2026-12-14): Hybrid A = intensity day, Hybrid B = volume day, and
// Hybrid C = the single Moderate slot of a 2-3 day week. The role comes
// from slot order alone. This mirrors moderateRole() in the engine
// (lib/algorithm/moderate.js); it is repeated here so the browser does not
// import the engine. Keep the two in step.
const MODERATE_SLOTS_BY_DAYS = { 2: [0], 3: [1], 4: [0, 2], 5: [0, 2], 6: [0, 2], 7: [0, 2] };
const DAYS_BY_ANSWER = { '2 days': 2, '3 days': 3, '4 days': 4, '5 days': 5, '6 days': 6, '7 days': 7, 'It varies': 3 };
const HYBRID_LABELS = { intensity: 'Hybrid A', volume: 'Hybrid B', single: 'Hybrid C' };

// Throwing days that apply to one slot (a change of days starts at a later week).
export function daysForSlot(profile, slot) {
  if (profile?.days_change_slot != null && profile.prev_days_per_week && slot < profile.days_change_slot) return profile.prev_days_per_week;
  return profile?.days_per_week;
}

export function moderateRole(slotNumber, daysPerWeek) {
  const days = DAYS_BY_ANSWER[daysPerWeek] ?? 3;
  const moderates = MODERATE_SLOTS_BY_DAYS[days];
  const idx = (slotNumber - 1) % 7;
  if (!moderates.includes(idx)) return 'volume'; // a Long Toss slot swapped to Moderate
  if (moderates.length < 2) return 'single';
  return moderates.indexOf(idx) === 0 ? 'intensity' : 'volume';
}

const ROLE_FROM_LETTER = { A: 'intensity', B: 'volume', C: 'single' };

// `hybridLetter` is the Hybrid role stored on the row ('A' | 'B' | 'C'); when a
// row has one it wins. Older plans work it out from slot order.
export function dayLabel(t, slotNumber, daysPerWeek, hybridLetter = null) {
  if (t === 'moderate' && hybridLetter) return HYBRID_LABELS[ROLE_FROM_LETTER[hybridLetter]];
  if (t === 'moderate' && slotNumber != null && daysPerWeek != null) {
    return HYBRID_LABELS[moderateRole(slotNumber, daysPerWeek)];
  }
  return DAY_LABELS[t] ?? t ?? '—';
}

// Short label for the 7-slot strip.
export function shortDayLabel(t, slotNumber, daysPerWeek, hybridLetter = null) {
  const label = dayLabel(t, slotNumber, daysPerWeek, hybridLetter);
  return label.startsWith('Hybrid') ? label.replace('Hybrid ', 'Hyb ') : label.split(' ')[0];
}

export function isRestSlot(s) {
  return !!s && (s.day_type === 'off' || s.status === 'skipped_soreness' || s.status === 'skipped_unavailable');
}

// Targets as the athlete sees them. Numbers come from the engine's stored
// session row; nothing here is computed client-side.
export function targetList(s) {
  if (!s) return [];
  const out = [];
  if (s.target_throw_count != null) {
    const range =
      s.target_throw_count_min != null && s.target_throw_count_max != null
        ? `${s.target_throw_count_min}+ (goal ${s.target_throw_count})`
        : `${s.target_throw_count}`;
    out.push(['Throws', range]);
  }
  if (s.target_distance != null) out.push(['Distance', `${Number(s.target_distance)} ft`]);
  if (s.target_velocity != null) out.push(['Velocity', `${Number(s.target_velocity)} mph`]);
  return out;
}

export async function postJson(url, body) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    // The request never got an answer: no signal, or the server could not be reached.
    const err = new Error("We can't reach TRO right now. Check your connection and try again.");
    err.network = true;
    throw err;
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

// ---------- display helpers for the new design ----------

export const PHASE_LABELS = {
  buildup: 'Build-up',
  output: 'Output',
  mound_blend: 'Mound Blend',
  bullpen: 'Bullpen',
  in_season: 'In-Season',
};

export function phaseLabel(phase, weekInPhase) {
  const name = PHASE_LABELS[phase] ?? 'Build-up';
  return `${name} \u00b7 Week ${weekInPhase ?? 1}`;
}

// Short code for the week calendar boxes.
const CODES = {
  high_intent_plus: 'HI+',
  high_intent_plus_plus: 'HI++',
  long_toss: 'LT',
  moderate: 'MOD',
  moderate_prep: 'MP',
  moderate_midslope: 'MS',
  light_catch: 'LC',
  recovery: 'REC',
  bullpen: 'BP',
  bullpen_touch: 'TF',
  deload: 'D',
  off: 'OFF',
  game: 'GM',
};

export function dayCode(t, slotNumber, daysPerWeek, hybridLetter = null) {
  if (t === 'moderate' && hybridLetter) return hybridLetter;
  if (t === 'moderate' && slotNumber != null && daysPerWeek != null) {
    const role = moderateRole(slotNumber, daysPerWeek);
    return role === 'intensity' ? 'A' : role === 'volume' ? 'B' : 'C';
  }
  return CODES[t] ?? '?';
}

// A 'YYYY-MM-DD' date as a local Date (no time-zone shift).
export function parseLocalDate(str) {
  if (!str) return null;
  const [y, m, d] = String(str).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

// Is this slot's date before today, in the athlete's own time zone?
export function isPastDay(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return false;
  const now = new Date();
  return d < new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// Is this slot's date after today, in the athlete's own time zone? (Their first day can be tomorrow or later.)
export function isFutureDay(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return false;
  const now = new Date();
  return d > new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// "tomorrow" or "Tue Dec 22" for a future slot date.
export function startsLabel(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return '';
  const now = new Date();
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (d.getTime() === t.getTime()) return 'tomorrow';
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getDate()}`;
}

// A throwing slot whose day has passed without a log: the app asks about it.
export function isMissedLog(s) {
  return !!s && s.status === 'confirmed' && !isRestSlot(s) && s.day_type !== 'game' && isPastDay(s.scheduled_date);
}

export const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];


// Color for a day on the calendar and the 7-day strip (CEO, 2026-12-18): Moderate days
// yellow, Bullpens blue, Long Toss green, Light Catch cyan, Recovery red, Deload pink, off gray.
export function dayTone(t) {
  if (t === 'off') return colors.quiet;
  if (t === 'long_toss') return colors.green;
  if (t === 'light_catch') return colors.cyan;
  if (t === 'recovery') return colors.red;
  if (t === 'deload') return colors.deload;
  if (t === 'bullpen' || t === 'bullpen_touch') return colors.bullpen;
  return colors.amber;
}
