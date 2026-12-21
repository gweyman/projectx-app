// ============================================================
// PROJECT X — CONSTANTS & REFERENCE DATA
// Source: Algorithm Rules & Design Decisions v3
// ============================================================

// ----------------------------------------------------------
// PHASES
// ----------------------------------------------------------
export const PHASES = {
  BUILDUP: 'buildup',
  OUTPUT: 'output',
  MOUND_BLEND: 'mound_blend',
  BULLPEN: 'bullpen',
  IN_SEASON: 'in_season',
};

// Phase priority hierarchy — most protected (1) to most expendable (4)
export const PHASE_PRIORITY = {
  [PHASES.BUILDUP]: 1,
  [PHASES.IN_SEASON]: 2,
  [PHASES.BULLPEN]: 3,
  [PHASES.OUTPUT]: 4,
};

// ----------------------------------------------------------
// DAY TYPES
// ----------------------------------------------------------
export const DAY_TYPES = {
  HIGH_INTENT_PLUS: 'high_intent_plus',       // Output Slot 1 — fixed anchor
  HIGH_INTENT_PLUS_PLUS: 'high_intent_plus_plus', // Output Slot 5 — peak progression
  LONG_TOSS: 'long_toss',
  MODERATE: 'moderate',
  MODERATE_PREP: 'moderate_prep',
  MODERATE_MIDSLOPE: 'moderate_midslope',
  LIGHT_CATCH: 'light_catch',
  RECOVERY: 'recovery',
  BULLPEN: 'bullpen',
  BULLPEN_TOUCH: 'bullpen_touch',       // light Touch and Feel bullpen (CEO, 2026-12-18)
  DELOAD: 'deload',
  OFF: 'off',
  GAME: 'game',
};

// Intent level of each day type — used for never-do checks
export const DAY_TYPE_INTENT = {
  [DAY_TYPES.HIGH_INTENT_PLUS_PLUS]: 'high',
  [DAY_TYPES.HIGH_INTENT_PLUS]: 'high',
  [DAY_TYPES.LONG_TOSS]: 'high',
  [DAY_TYPES.BULLPEN]: 'high',
  [DAY_TYPES.BULLPEN_TOUCH]: 'moderate',
  [DAY_TYPES.MODERATE]: 'moderate',
  [DAY_TYPES.MODERATE_PREP]: 'moderate',
  [DAY_TYPES.MODERATE_MIDSLOPE]: 'moderate',
  [DAY_TYPES.LIGHT_CATCH]: 'low',
  [DAY_TYPES.RECOVERY]: 'low',
  [DAY_TYPES.DELOAD]: 'low',
  [DAY_TYPES.OFF]: 'off',
  [DAY_TYPES.GAME]: 'game',
};

// ----------------------------------------------------------
// WEEKLY SEQUENCES — BUILD-UP PHASE (Section 9.1)
// ----------------------------------------------------------
export const BUILDUP_SEQUENCES = {
  2: [DAY_TYPES.MODERATE, DAY_TYPES.LONG_TOSS],
  3: [DAY_TYPES.LIGHT_CATCH, DAY_TYPES.MODERATE, DAY_TYPES.LONG_TOSS],
  4: [DAY_TYPES.MODERATE, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.MODERATE, DAY_TYPES.LONG_TOSS],
  5: [DAY_TYPES.MODERATE, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.MODERATE, DAY_TYPES.RECOVERY, DAY_TYPES.LONG_TOSS],
  6: [DAY_TYPES.MODERATE, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.MODERATE, DAY_TYPES.RECOVERY, DAY_TYPES.LONG_TOSS, DAY_TYPES.RECOVERY],
  7: [DAY_TYPES.MODERATE, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.MODERATE, DAY_TYPES.RECOVERY, DAY_TYPES.LONG_TOSS, DAY_TYPES.RECOVERY, DAY_TYPES.OFF],
};

// ----------------------------------------------------------
// OUTPUT PHASE SEQUENCE (Section 9.2) — always 5 slots
// ----------------------------------------------------------
export const OUTPUT_SEQUENCE = [
  DAY_TYPES.HIGH_INTENT_PLUS,   // Slot 1 — fixed anchor
  DAY_TYPES.LIGHT_CATCH,        // Slot 2
  DAY_TYPES.MODERATE_PREP,      // Slot 3
  DAY_TYPES.RECOVERY,           // Slot 4
  DAY_TYPES.HIGH_INTENT_PLUS_PLUS, // Slot 5 — peak progression
];

// Output weeks by number of throwing days (CEO, 2026-12-18). Output follows
// the Build-up week for the same number of days; the heavy days become High
// Intent days. 4 and 5 day weeks have ONE High Intent day (High Intent++);
// 6 and 7 day weeks have two (+ and ++). The first day of the 4 and 5 day
// weeks is an easy Long Toss (see OUTPUT_LONG_TOSS). Order only: the Off days
// between throwing days come from the athlete's chosen weekdays. 2 and 3 day
// Output weeks are not decided yet, so they keep the old slice of OUTPUT_SEQUENCE.
export const OUTPUT_SEQUENCES = {
  4: [DAY_TYPES.LONG_TOSS, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.HIGH_INTENT_PLUS_PLUS],
  5: [DAY_TYPES.LONG_TOSS, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.MODERATE_PREP, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.HIGH_INTENT_PLUS_PLUS],
  6: [DAY_TYPES.HIGH_INTENT_PLUS, DAY_TYPES.RECOVERY, DAY_TYPES.MODERATE_PREP, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.HIGH_INTENT_PLUS_PLUS, DAY_TYPES.RECOVERY],
  7: [DAY_TYPES.HIGH_INTENT_PLUS, DAY_TYPES.RECOVERY, DAY_TYPES.MODERATE_PREP, DAY_TYPES.RECOVERY, DAY_TYPES.HIGH_INTENT_PLUS_PLUS, DAY_TYPES.RECOVERY, DAY_TYPES.OFF],
};

// ----------------------------------------------------------
// OTHER CONFIRMED SEQUENCES (Section 9.3)
// ----------------------------------------------------------
export const BULLPEN_WEEK_SEQUENCE = [
  DAY_TYPES.BULLPEN,
  DAY_TYPES.RECOVERY,
  DAY_TYPES.OFF,
  DAY_TYPES.MODERATE_MIDSLOPE,
  DAY_TYPES.LONG_TOSS,
  DAY_TYPES.RECOVERY,
  DAY_TYPES.MODERATE_PREP,
];

// Touch and Feel bullpen velocity is a suggestion: this share of the athlete's
// own latest Bullpen target (CEO, 2026-12-18).
export const BULLPEN_TOUCH = { VELOCITY_SHARE: 0.85 };

export const DELOAD_WEEK_SEQUENCE = [
  DAY_TYPES.DELOAD,
  DAY_TYPES.OFF,
  DAY_TYPES.DELOAD,
  DAY_TYPES.OFF,
  DAY_TYPES.DELOAD,
  DAY_TYPES.OFF,
  DAY_TYPES.OFF,
];

export const GAME_WEEK_7DAY_SEQUENCE = [
  DAY_TYPES.GAME,
  DAY_TYPES.RECOVERY,
  DAY_TYPES.OFF,
  DAY_TYPES.MODERATE_PREP,
  DAY_TYPES.BULLPEN,
  DAY_TYPES.RECOVERY,
  DAY_TYPES.OFF,
];

export const GAME_WEEK_5DAY_SEQUENCE = [
  DAY_TYPES.GAME,
  DAY_TYPES.OFF,
  DAY_TYPES.MODERATE_PREP,
  DAY_TYPES.BULLPEN,
  DAY_TYPES.MODERATE_PREP,
];

// ----------------------------------------------------------
// DELOAD WEEK STRUCTURE (Section 6.2)
// ----------------------------------------------------------
// After a Deload week the athlete re-enters this many weeks BACK (CEO,
// 2026-12-16): each day type restarts at the target the program had
// prescribed that many weeks before the Deload began, so they can feel good
// and get their bearings before climbing again.
export const DELOAD_STEP_BACK_WEEKS = 2;

export const DELOAD_SESSION_SPEC = {
  distance_ft: 60,
  throw_count: 25,
  intent_percent: 50,
};

// ----------------------------------------------------------
// SORENESS BANDS (CEO ladder editor export, locked 2026-10-21)
// 1-3 green | 4 same day type, trimmed (HI -> Long Toss) |
// 5-6 step down the ladder | 7-8 Recovery | 9-10 Off
// ----------------------------------------------------------
export const SORENESS = {
  GREEN_MAX: 3,
  TRIM: 4,
  STEP_DOWN_MIN: 5,
  STEP_DOWN_MAX: 6,
  RECOVERY_MIN: 7,
  RECOVERY_MAX: 8,
  OFF_MIN: 9,
  SPIKE_DELTA: 3,        // +3 vs last reading (pre and post series)
  MIN_THROWS_FLOOR: 5,   // a trimmed throw count never drops below 5
};

// ----------------------------------------------------------
// SORENESS TRIM TABLE — score 4, same day type (CEO-entered, FIXED mph).
// throwsPct / distancePct are percent changes; mphCut is subtracted.
// Applied to the athlete's OWN personalized target, never a universal number.
// High Intent (+/++) row is applied when the day converts to Long Toss.
// ----------------------------------------------------------
export const SORENESS_TRIM_AT_4 = {
  [DAY_TYPES.LONG_TOSS]:             { throwsPct: -15, distancePct: -15, mphCut: 4.5 },
  [DAY_TYPES.MODERATE]:              { throwsPct: 0,   distancePct: -12, mphCut: 2.5 },
  [DAY_TYPES.MODERATE_PREP]:         { throwsPct: -20, distancePct: -10, mphCut: 3.5 },
  [DAY_TYPES.MODERATE_MIDSLOPE]:     { throwsPct: -20, distancePct: 0,   mphCut: 3.5 },
  // OPEN: ladder text says Light Catch throws -25% (no mph cut); trim table says -20% / -2 mph.
  [DAY_TYPES.LIGHT_CATCH]:           { throwsPct: -20, distancePct: 0,   mphCut: 2 },
  [DAY_TYPES.RECOVERY]:              { throwsPct: 0,   distancePct: 0,   mphCut: 0 },
  [DAY_TYPES.BULLPEN]:               { throwsPct: -15, distancePct: 0,   mphCut: 3.5 },
  [DAY_TYPES.HIGH_INTENT_PLUS]:      { throwsPct: 0,   distancePct: -5,  mphCut: 4.5 },
  [DAY_TYPES.HIGH_INTENT_PLUS_PLUS]: { throwsPct: 0,   distancePct: -5,  mphCut: 4.5 },
};

// ----------------------------------------------------------
// SORENESS 5-6 STEP-DOWN LADDER (CEO-entered). `to: null` for Long Toss
// means "the last Moderate-type day the athlete had" (caller supplies it).
// Modifiers are applied to the athlete's target for the NEW day type.
// ----------------------------------------------------------
export const SORENESS_STEP_DOWN = {
  [DAY_TYPES.HIGH_INTENT_PLUS_PLUS]: { to: DAY_TYPES.MODERATE,          mod: { throwsPct: 0,   distancePct: 0,   mphCut: 0 } },
  [DAY_TYPES.HIGH_INTENT_PLUS]:      { to: DAY_TYPES.MODERATE,          mod: { throwsPct: 0,   distancePct: 0,   mphCut: 0 } },
  [DAY_TYPES.LONG_TOSS]:             { to: null,                        mod: { throwsPct: 0,   distancePct: 0,   mphCut: 0 } },
  [DAY_TYPES.BULLPEN]:               { to: DAY_TYPES.MODERATE_MIDSLOPE, mod: { throwsPct: 0,   distancePct: 0,   mphCut: 2.5 } },
  [DAY_TYPES.MODERATE_MIDSLOPE]:     { to: DAY_TYPES.MODERATE,          mod: { throwsPct: -25, distancePct: 0,   mphCut: 0 } },
  [DAY_TYPES.MODERATE_PREP]:         { to: DAY_TYPES.LIGHT_CATCH,       mod: { throwsPct: 0,   distancePct: 0,   mphCut: 0 } },
  // PENDING (CEO): Moderate stays Moderate, trimmed harder than score 4.
  // Distance -12% carried from the score-4 trim (not in the export) — confirm.
  [DAY_TYPES.MODERATE]:              { to: DAY_TYPES.MODERATE,          mod: { throwsPct: -20, distancePct: -12, mphCut: 2.5 } },
  [DAY_TYPES.LIGHT_CATCH]:           { to: DAY_TYPES.RECOVERY,          mod: { throwsPct: 0,   distancePct: 0,   mphCut: 0 } },
  [DAY_TYPES.RECOVERY]:              { to: DAY_TYPES.RECOVERY,          mod: { throwsPct: -25, distancePct: 0,   mphCut: 0 } },
};

// Day types whose soreness replacement repeats the same target next time
export const SORENESS_REPEAT_TARGET_DAY_TYPES = [
  DAY_TYPES.LONG_TOSS,
  DAY_TYPES.HIGH_INTENT_PLUS,
  DAY_TYPES.HIGH_INTENT_PLUS_PLUS,
];

// ----------------------------------------------------------
// SORENESS SCALE DESCRIPTIONS (Section 8.1)
// ----------------------------------------------------------
export const SORENESS_DESCRIPTIONS = {
  1: 'No soreness. Arm feels fresh, no awareness of previous session.',
  2: 'No soreness. Arm feels fresh, no awareness of previous session.',
  3: 'Mild awareness. Slight fatigue but loosens up immediately when throwing.',
  4: 'Noticeable soreness. Aware of it at rest, but arm responds normally once warmed up.',
  5: 'Moderate soreness. Affects warmup, arm feels heavy or stiff through first few throws.',
  6: 'Moderate soreness. Affects warmup, arm feels heavy or stiff through first few throws.',
  7: 'Significant soreness. Affects mechanics and effort level during session.',
  8: 'Significant soreness. Affects mechanics and effort level during session.',
  9: 'Severe. Would alter throwing motion to compensate.',
  10: 'Cannot throw.',
};

// ----------------------------------------------------------
// BAD DAY THRESHOLDS (Section 3.4)
// ----------------------------------------------------------
export const BAD_DAY_THRESHOLD = {
  [PHASES.BUILDUP]: 0.95,   // at or above 95% = within tolerance
  [PHASES.OUTPUT]: 0.965,   // at or above 96.5% = within tolerance
};

// ----------------------------------------------------------
// THROW-COUNT COMPLETION BUFFERS (locked 2026-09-29)
// Session success requires velocity OR distance in range AND
// throw count within this many throws of the goal count.
// A day type with no entry here is NOT throw-count-gated —
// currently only Deload (pure recovery, no pass/fail; still
// requires a post-session completion log, just not evaluated
// for success/miss).
// ----------------------------------------------------------
export const THROW_COUNT_BUFFER = {
  [DAY_TYPES.RECOVERY]: 5,
  [DAY_TYPES.MODERATE]: 5,
  [DAY_TYPES.MODERATE_PREP]: 5,
  [DAY_TYPES.MODERATE_MIDSLOPE]: 5,
  [DAY_TYPES.LONG_TOSS]: 6,
  [DAY_TYPES.LIGHT_CATCH]: 6,
  [DAY_TYPES.BULLPEN]: 8,
  [DAY_TYPES.BULLPEN_TOUCH]: 3,
  [DAY_TYPES.HIGH_INTENT_PLUS]: 2,
  [DAY_TYPES.HIGH_INTENT_PLUS_PLUS]: 2,
};

// ----------------------------------------------------------
// DELOAD TRIGGERS (Section 6.1)
// ----------------------------------------------------------
export const DELOAD_TRIGGERS = {
  BUILDUP_VELOCITY_DROP_PERCENT: 0.05,   // >5% drop over 2 sessions
  OUTPUT_VELOCITY_DROP_PERCENT: 0.035,   // >3.5% drop over 2 sessions
  STALL_WEEKS: 3,                        // velocity stalls for 3 weeks
  CONSECUTIVE_MISSES_WITH_SORENESS: 2,   // 2 consecutive misses + soreness 4+
};

// ----------------------------------------------------------
// PR RULES (Section 4)
// ----------------------------------------------------------
export const PR_RULES = {
  VELOCITY_GATE_MPH: 90,          // velocity gate for mandatory drop-back
  // The distance equivalent of the 90 mph gate is NOT a constant: it is read
  // from the Jaeger chart at runtime (see getDistanceGateFt in jaeger.js).
  // The old hardcoded 315 was wrong; the chart gives ~302 ft (95% of ~318 ft).
  DROP_BACK_PERCENT: 0.03,        // ~3% drop-back
  DROP_BACK_WEEKS: 2,             // drop-back lasts 2 weeks
  CONSECUTIVE_PRS_FOR_DROPBACK: 2,
};

// ----------------------------------------------------------
// PHASE TRANSITION RULES (Section 5.3)
// ----------------------------------------------------------
export const PHASE_TRANSITIONS = {
  OUTPUT_MAX_WEEKS: 4,                // 4-week Output cap
  OUTPUT_STALL_SESSIONS: 2,           // stall for 2+ consecutive peak sessions
};

// ----------------------------------------------------------
// SCHEDULING RULES
// ----------------------------------------------------------
export const SCHEDULING = {
  MIN_SLOTS_PER_WEEK: 2,              // never turns athlete away below this
  OPTIMAL_SLOTS_PER_WEEK: 3,
  GAME_ADVANCE_NOTICE_DAYS: 3,        // min days notice for full protection
  BULLPEN_GAME_BUFFER_HOURS: 48,      // no bullpen within 48h of game
};

// ----------------------------------------------------------
// JAEGER CHART — VELOCITY TO DISTANCE REFERENCE (Section 2.3)
// Backend only. Never displayed to athletes.
// ----------------------------------------------------------
export const JAEGER_CHART = [
  { peak_velo_mph: 67,  peak_dist_ft: 210 },
  { peak_velo_mph: 72,  peak_dist_ft: 240 },
  { peak_velo_mph: 77,  peak_dist_ft: 260 },
  { peak_velo_mph: 82,  peak_dist_ft: 280 },
  { peak_velo_mph: 87,  peak_dist_ft: 300 },
  { peak_velo_mph: 92,  peak_dist_ft: 330 },
  { peak_velo_mph: 97,  peak_dist_ft: 360 },
  { peak_velo_mph: 100, peak_dist_ft: 410 },
];

export const INTENT_PERCENTAGES = [0.75, 0.80, 0.85, 0.90, 0.95, 1.00];

// ----------------------------------------------------------
// APP COMMUNICATION MESSAGES (Section 12.2)
// ----------------------------------------------------------
export const MESSAGES = {
  DROP_BACK_AFTER_PR:
    "Your arm just hit a new level. We're giving it 2 weeks to adapt before pushing further.",
  DELOAD_TRIGGERED:
    "Your arm has missed its target two sessions in a row and is showing some soreness. We're giving you a full recovery week before getting back after it.",
  SESSION_DOWNGRADED_SORENESS:
    "Your soreness is elevated today so we've dialed back the session. Take care of your arm and we'll push next time.",
  SORENESS_OFF:
    "Your arm is too sore to throw today. Don't throw. Rest so it can recover and feel better, and we'll pick back up when you're ready.",
  PHASE_TRANSITION_TO_OUTPUT:
    "You've completed your build-up phase. Time to shift gears — we're moving into your Output phase where we'll start pushing your ceiling.",
  LONG_TOSS_REPEATED:
    "Last week's Long Toss session was replaced due to soreness. We're hitting the same target this week before moving forward.",
  ROLLING_AVERAGE_RESET:
    "Your baseline has been recalibrated after your recovery week. We're building back from a clean slate.",
  PHASE_TRANSITION_TO_BULLPEN:
    "Your Output phase is done: your arm has found its current ceiling. Time to take it to the mound, so we're moving you into your Bullpen phase.",
  OUTPUT_STALL_TO_MOUND_BLEND:
    "Your velocity has found its current ceiling. That's a good thing — time to take that output to the mound.",
  SLOT_COUNT_LOW:
    "This is a lighter week than ideal — we'll make the most of what you have.",
  GAME_SHORT_NOTICE:
    "This game was entered with less than 3 days notice — we may not be able to fully protect your arm going into this game.",
  GAME_SORENESS_NOTICE:
    "Your arm is a little sore going into this game. We can't change a game day, so warm up thoroughly and let your coach know how it feels. If anything feels sharp or wrong, stop.", // PROVISIONAL copy — CEO/medical review pending
  FORCED_OFF_CONSECUTIVE_MODERATE:
    "You've had moderate soreness two sessions in a row, so today is a full off day. Hard rule — this one isn't adjustable.",
  PAIN_FLAGGED_DELOAD:
    "You flagged pain during that session, so your next week is a Deload: short, easy throws with rest days between, no questions asked. This doesn't count against your progress, and it's not a miss.",
  RECOVERY_DAY_AFTER_MISSES:
    "Your arm has missed its target two sessions in a row. We're giving you a recovery day before getting back after it.",
  // COPY NEEDS MEDICAL/LEGAL REVIEW before public launch. Shown when pain is
  // flagged on two throwing sessions in a row (CEO decision 2026-12-14).
  PAIN_SEE_DOCTOR:
    "You've reported pain two sessions in a row. Please stop throwing and see a doctor or other qualified medical professional before you throw again. This app can't diagnose or treat pain.",
  UNAVAILABLE_DAY_REDUCTION_APPLIED:
    "You missed your last scheduled slot, so we've trimmed today's session a bit to ease back in.",
};

// ----------------------------------------------------------
// BUILD-UP STARTING-POINT TIERING (CEO decision, locked 2026-10-02)
// ----------------------------------------------------------
// Keys are the exact intake option strings from app/onboarding/page.js's
// "shutdown" field. CEO-approved as a v1 draft — explicitly expected to
// be refined with real coaching numbers later, not a permanent table.
// Starting week only sets the baseline shown to the athlete. It does NOT
// fast-track the Output gate (4 Long Toss sessions at RPE 8+, see outputGate.js).
export const STARTUP_WEEK_BY_SHUTDOWN = {
  'Still throwing / not shut down': 3,
  '1–2 weeks': 2,
  '1 week': 2,
  '2 weeks': 2,
  '3–4 weeks': 1,
  '5–8 weeks': 1,
  '2–3 months': 1,
  '4+ months': 1,
};
// Always fall back to the most conservative option on a missing or
// unrecognized answer — never guess upward on arm health.
export const DEFAULT_STARTUP_WEEK = 1;

// ----------------------------------------------------------
// BUILD-UP PROGRESSION — LONG TOSS / MODERATE (CEO decision, locked
// 2026-10-01/02, algorithm-decisions.md)
// ----------------------------------------------------------
// Long Toss distance -> throw-count range. 121–135ft explicitly folds
// into the 135 band per CEO clarification (closes the only remaining
// gap in this ladder). 181ft+ throw count changes again once the
// athlete reaches the existing Output phase — not handled here.
export const LONG_TOSS_THROW_COUNT_LADDER = [
  { maxDistanceFt: 120, min: 20, max: 40 },
  { maxDistanceFt: 150, min: 15, max: 30 },
  { maxDistanceFt: 180, min: 10, max: 20 },
  { maxDistanceFt: Infinity, min: 5, max: 10 },
];

// Once Long Toss crosses this distance, Moderate freezes PERMANENTLY —
// stops progressing for the rest of Build-up, repeats its last clean
// target indefinitely. Long Toss keeps climbing past this point; this
// is the one trigger with two effects, not two separate rules.
export const LONG_TOSS_FREEZE_THRESHOLD_FT = 180;

export const BUILDUP_PROGRESSION = {
  WEEKLY_DISTANCE_INCREASE_FT: 15,
  WEEKLY_VELOCITY_INCREASE_MPH_MIN: 2,
  WEEKLY_VELOCITY_INCREASE_MPH_MAX: 3,
  MODERATE_DISTANCE_CAP_FT: 120,          // Moderate never throws past this
  MODERATE_BASELINE_THROW_COUNT: 20,      // reset point after a miss-then-retry pass
  GRADUATED_MODERATE_THROW_COUNT: 25,     // plain Moderate after Hybrid A graduates (CEO 2026-12-17: 90-120 ft, 25 throws)
  MODERATE_RPE_BASELINE: 6,               // flat scaffold until athlete has own history
  LONG_TOSS_RPE_BASELINE: 8,              // flat scaffold until athlete has own history
};

// ----------------------------------------------------------
// UNAVAILABLE-DAY HANDLING (CEO decision, locked 2026-10-01)
// ----------------------------------------------------------
// If an athlete marks a scheduled slot unavailable, the NEXT throwing
// day's throw count and distance are reduced by this percent. Distance
// is only reduced if it's currently above the floor below — short
// distances don't get cut further. No week reshuffling.
export const UNAVAILABLE_DAY_REDUCTION = {
  PERCENT: 0.08,
  DISTANCE_REDUCTION_FLOOR_FT: 120,
};
// ----------------------------------------------------------
// NORMAL THROW DAYS (soreness 1-3) — CEO-entered, 2026-10-21
// The CEO's editor rows are the spec for a REFERENCE athlete
// (87 mph mound velocity -> 300 ft peak on the chart). Every real
// athlete gets these SCALED from their own intake velocity:
//   distance = chartPeakDistance(athleteVelo) * distanceRatio
//   velocity = athleteVelo * velocityRatio
// Throw counts are fixed per day type (Long Toss uses the distance
// ladder). After the first week of the athlete's own data, the
// progression engine takes over from these opening targets.
// null = not specified yet (not shown / not gated).
// ----------------------------------------------------------
export const NORMAL_DAY_REFERENCE = { velocityMph: 87, peakDistanceFt: 300 };

export const NORMAL_DAY_SPEC = {
  [DAY_TYPES.LONG_TOSS]:             { throwCount: null /* from LONG_TOSS_THROW_COUNT_LADDER */, distanceFt: 135, velocityMph: 85 },
  [DAY_TYPES.MODERATE]:              { throwCount: 20, distanceFt: 105,  velocityMph: 78 },
  [DAY_TYPES.MODERATE_PREP]:         { throwCount: 15, distanceFt: 90,   velocityMph: 76 },
  [DAY_TYPES.MODERATE_MIDSLOPE]:     { throwCount: 25, distanceFt: null, velocityMph: 75 },
  [DAY_TYPES.LIGHT_CATCH]:           { throwCount: 35, distanceFt: 90,   velocityMph: 68 },
  [DAY_TYPES.RECOVERY]:              { throwCount: 20, distanceFt: 60,   velocityMph: null },
  [DAY_TYPES.BULLPEN]:               { throwCount: 30, distanceFt: null, velocityMph: 82 },
  // Touch and Feel: 20 to 25 throws at about 85% of Bullpen velocity (82 x 0.85 = 69.7).
  [DAY_TYPES.BULLPEN_TOUCH]:         { throwCount: 22, distanceFt: null, velocityMph: 69.7 },
  [DAY_TYPES.HIGH_INTENT_PLUS]:      { throwCount: 8,  distanceFt: 300,  velocityMph: 87 },
  [DAY_TYPES.HIGH_INTENT_PLUS_PLUS]: { throwCount: 8,  distanceFt: 300,  velocityMph: 87 },
};

// Beta: everyone starts Build-up at week 1, day 1 (CEO, 2026-10-21).
// getStartingWeek() tiering is kept in buildup.js but not used while true.
export const BETA_START_AT_WEEK_ONE = true;

// ----------------------------------------------------------
// MODERATE PAIR + LIGHT START (CEO decisions, 2026-12-14)
// ----------------------------------------------------------
// 4+ throwing days: the first Moderate slot of the week is the INTENSITY
// day (baseline count at the new distance/velocity); the second is the
// VOLUME day (same distance/velocity, count doubled). Athletes with one
// Moderate slot step intensity and volume together. Counts stay on the
// existing distance ladder (<=120 ft = 20/40); RPE-based count tiers are
// not built yet. Moderate stops progressing at its 120 ft cap.
export const MODERATE_PAIR = {
  VOLUME_MULTIPLIER: 2,
  SINGLE_SLOT_COUNT_STEP: 10,
  SINGLE_SLOT_COUNT_MAX: 40,
  // RPE rule for Hybrid (Build-up Moderate) days. RPE at or above this is "too
  // much" for a Moderate day (Moderate runs about 6): the target holds instead
  // of stepping up. Draft threshold set by the CEO 2026-12-15 ("use 7 for now").
  RPE_TOO_MUCH: 7,
  // Too much AND post-session soreness at or above this: step back one step.
  STEP_BACK_SORENESS: 4,
};

// Long Toss ceiling rule (CEO 2026-12-15). Long Toss distance is found by
// effort, not by a number: RPE at or above CEILING_RPE means the athlete is at
// their ceiling for now, so the target HOLDS instead of climbing. Ceiling RPE
// plus post-session soreness at or above STEP_BACK_SORENESS steps back one step
// (never below the opening). Below the ceiling the target climbs as before.
// 9 may move once we settle how the RPE scale is taught to athletes.
export const LONG_TOSS_RPE = {
  CEILING_RPE: 9,
  STEP_BACK_SORENESS: 4,
};

// Long Toss in Output (CEO 2026-12-17). Once the athlete is in Output, Long Toss
// never climbs again. It is a fixed, easy day (a warm-up for High Intent): a set
// share of their best Long Toss distance, held at RPE 7 or below. If a session
// comes back above the RPE limit the next one is shortened a little, never
// lengthened. No velocity target.
export const OUTPUT_LONG_TOSS = {
  SHARE_OF_MAX: 0.75,
  RPE_LIMIT: 7,
  ROUND_TO_FT: 5,
  SHORTEN_FT: 5,
  FLOOR_FT: 60,
};

// High Intent days in Output (rules doc 7.1 / 7.2). Throw count stays at the
// opening spec (8, inside the 5 to 15 range); High Intent++ tries to add
// WEEKLY_MPH after each pass. High Intent+ is a fixed anchor and never climbs.
export const OUTPUT_HIGH_INTENT = {
  THROW_COUNT: 8,
  WEEKLY_MPH: 2,
};

// Returning athletes (off throwing a while) start Build-up light, as a
// Deload-like week, and build back up. Keys are the exact intake options.
// "Still throwing" (or an unknown answer) starts at the normal opening.
// Distances are absolute feet. The "1-2 weeks" option cannot tell 1 from 2,
// so it opens at the safer 75 ft (CEO: err on the safe side).
// Long Toss waits until Moderate has reached the cap.
export const LIGHT_START_MODERATE_FT = {
  '1 week': 90,   // CEO 2026-12: one week off opens Moderate at 90 ft
  '2 weeks': 75,  // two weeks off opens at 75 ft
  '1\u20132 weeks': 75, // legacy answer from intake v1
  '3\u20134 weeks': 60,
  '5\u20138 weeks': 60,
  '2\u20133 months': 60,
  '4+ months': 60,
};

// Re-entry weeks (CEO, 2026-12-21): an athlete shut down for a while starts with two weeks of easy
// catch before Hybrid A. 60 ft, 20 throws, throwing on slots 1, 3 and 5 of each week (Off between),
// or slots 1 and 3 for a 2-day athlete. Then the Build-up week begins with Hybrid A.
// ASSUMPTION: "a while" = the intake answers below (3 weeks or more). Waiting for the CEO to confirm.
export const REENTRY = {
  // 3-4 weeks off: one week of easy catch. Anything longer: two weeks.
  SLOTS_BY_SHUTDOWN: { '3\u20134 weeks': 7, '5\u20138 weeks': 14, '2\u20133 months': 14, '4+ months': 14 },
  THROW_COUNT: 20,
  THROW_COUNT_MAX: 25,
  DISTANCE_FT: 60,
  THROW_SLOT_INDEXES: { 2: [0, 2], other: [0, 2, 4] },
};
export const reentrySlots = (shutdown) => REENTRY.SLOTS_BY_SHUTDOWN[shutdown] ?? 0;
export const needsReentry = (shutdown) => reentrySlots(shutdown) > 0;
