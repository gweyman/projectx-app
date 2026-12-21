import {
  DAY_TYPES,
  DAY_TYPE_INTENT,
  MESSAGES,
  PHASES,
  processSessionReport,
  evaluateSessionCompletion,
  checkForPR,
  getNormalDayTarget,
  getNextLongTossTarget,
  getThrowCountBounds,
  getBaselineVelocity,
  BUILDUP_PROGRESSION,
  LONG_TOSS_RPE,
  OUTPUT_LONG_TOSS,
  BULLPEN_TOUCH,
  OUTPUT_HIGH_INTENT,
  PHASE_TRANSITIONS,
  checkOutputGate,
  DELOAD_SESSION_SPEC,
  DELOAD_STEP_BACK_WEEKS,
  getLongTossThrowCountRange,
  LONG_TOSS_FREEZE_THRESHOLD_FT,
  moderateRole,
  getModerateOpening,
  computeModerateTarget,
  shouldDeferLongToss,
  DELOAD_WEEK_SEQUENCE,
  SORENESS,
  applyUnavailableDayReduction,
} from './algorithm';
import { planWeekByWeekdays } from './algorithm/weekPlan';
import { getLightStartDistance } from './algorithm/moderate';
import { longTossVelocityForDistance, getPeakDistanceForVelocity, hybridVelocityForDistance } from './algorithm/jaeger';
import { SLOT_COUNT_MAP, addDays, slotCountAt, plannedForSlot, SLOT_DAYS, ROLE_BY_LETTER, reentryTarget } from './planGenerator';
import { DAYS_OPTIONS } from './intake';

export class ReportError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const NO_TARGETS = {
  target_throw_count: null,
  target_throw_count_min: null,
  target_throw_count_max: null,
  target_distance: null,
  target_velocity: null,
};

const num = (v) => (v == null ? null : Number(v));
const roundTo5 = (n) => Math.round(n / 5) * 5;

// ---------- input validation (server-side mirror of the locked input caps) ----------

function intIn(v, min, max, label) {
  const n = Number(v);
  if (v === '' || v == null || !Number.isInteger(n) || n < min || n > max) {
    throw new ReportError(`${label} must be a whole number from ${min} to ${max}.`, 400);
  }
  return n;
}

function optionalNumber(v, label) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new ReportError(`${label} must be a number of 0 or more.`, 400);
  return n;
}

function validateReport(body, session) {
  const soreness = intIn(body.soreness, 1, 10, 'Soreness');
  const rpe = intIn(body.rpe, 1, 10, 'RPE');
  const fatigue = intIn(body.fatigue, 1, 10, 'Fatigue');
  const painFlag = body.painFlag === true || body.painFlag === 'yes';

  const actualVelocity = optionalNumber(body.actualVelocity, 'Velocity');
  const actualDistance = optionalNumber(body.actualDistance, 'Distance');
  const throwCountRaw = optionalNumber(body.throwCount, 'Throw count');
  if (throwCountRaw != null && !Number.isInteger(throwCountRaw)) {
    throw new ReportError('Throw count must be a whole number.', 400);
  }

  // Locked input caps: throws target +5, distance target x1.20 (nearest 5 ft),
  // velocity target +8 mph. Floor of 0 for all three (checked above).
  const tc = session.target_throw_count;
  const td = num(session.target_distance);
  const tv = num(session.target_velocity);
  if (throwCountRaw != null && tc != null && throwCountRaw > tc + 5) {
    throw new ReportError(`Throw count can be at most ${tc + 5} for this session.`, 400);
  }
  if (actualDistance != null && td != null && actualDistance > roundTo5(td * 1.2)) {
    throw new ReportError(`Distance can be at most ${roundTo5(td * 1.2)} ft for this session.`, 400);
  }
  if (actualVelocity != null && tv != null && actualVelocity > tv + 8) {
    throw new ReportError(`Velocity can be at most ${tv + 8} mph for this session.`, 400);
  }

  const notes = typeof body.notes === 'string' ? body.notes.slice(0, 2000) : null;
  return { soreness, rpe, fatigue, painFlag, actualVelocity, actualDistance, throwCount: throwCountRaw, notes };
}

// ---------- derive athlete state fresh from the sessions table (Option A) ----------

function evaluateRow(row, phase) {
  return evaluateSessionCompletion({
    goalVelocity: num(row.target_velocity),
    goalDistance: num(row.target_distance),
    actualVelocity: num(row.actual_velocity),
    actualDistance: num(row.actual_distance),
    goalThrowCount: row.target_throw_count,
    actualThrowCount: row.actual_throw_count,
    dayType: row.day_type,
    phase,
  });
}

// `historyDesc` = earlier completed sessions, newest first.
function buildAthleteState(profile, session, allHistoryDesc) {
  const phase = profile.phase ?? PHASES.BUILDUP;
  // Rest/Game slots carry no performance data: they are never a pass or a
  // miss, so they stay out of every performance series below.
  const historyDesc = allHistoryDesc.filter(
    (r) => r.day_type !== DAY_TYPES.OFF && r.day_type !== DAY_TYPES.GAME
  );
  const chrono = [...historyDesc].reverse();

  // Pain-flagged sessions are excluded from the miss history entirely (locked).
  const recentResults = chrono
    .filter((r) => !r.pain_flag)
    .map((r) => ({ success: evaluateRow(r, phase).success, soreness: r.soreness ?? 0 }));

  // Pre and post readings both count toward the 2-in-a-row 5-6 rule, in order.
  const recentSorenessScores = [];
  for (const r of chrono) {
    if (r.pre_soreness != null) recentSorenessScores.push(r.pre_soreness);
    if (r.soreness != null) recentSorenessScores.push(r.soreness);
  }
  if (session.pre_soreness != null) recentSorenessScores.push(session.pre_soreness);

  // Consecutive-PR rule applies to High-Intent/peak sessions only. A
  // high-intent session that is not a PR breaks the chain.
  const consecutivePRVelocities = [];
  const recentPeakVelocities = [];
  for (const r of chrono) {
    if (DAY_TYPE_INTENT[r.day_type] !== 'high' || r.actual_velocity == null) continue;
    // Only this phase counts: a new phase (Bullpen after Output) has its own velocities, and
    // comparing across the change reads as a false drop.
    if (phase !== PHASES.BUILDUP && r.slot_number != null && r.slot_number < (profile.phase_start_slot ?? 1)) continue;
    // Build-up Long Toss velocity is derived from its distance (chart percentage), so it moves
    // with the distance and says nothing about a drop in the athlete's arm.
    if (phase === PHASES.BUILDUP && r.day_type === DAY_TYPES.LONG_TOSS) continue;
    recentPeakVelocities.push(Number(r.actual_velocity));
    const pr = checkForPR({
      goalVelocity: num(r.target_velocity),
      goalDistance: num(r.target_distance),
      actualVelocity: num(r.actual_velocity),
      actualDistance: num(r.actual_distance),
    });
    if (pr.isPR) consecutivePRVelocities.push(Number(r.actual_velocity));
    else consecutivePRVelocities.length = 0;
  }

  return {
    phase,
    currentWeekInPhase: profile.week_in_phase ?? 1,
    recentPeakVelocities: recentPeakVelocities.slice(-6),
    recentResults,
    recentSorenessScores,
    consecutivePRVelocities,
    slot5Velocities: [],
    stallWeeks: 0, // not derivable yet (needs weekly velocity history) - flagged
    sorenessStreak: false, // deprecated stored column; ladder handles soreness
    slot1AnchorVelocity: null,
  };
}

// ---------- next-slot target ----------

function pickTarget(row) {
  return {
    target_throw_count: row.target_throw_count ?? null,
    target_throw_count_min: row.target_throw_count_min ?? null,
    target_throw_count_max: row.target_throw_count_max ?? null,
    target_distance: row.target_distance != null ? Number(row.target_distance) : null,
    target_velocity: row.target_velocity != null ? Number(row.target_velocity) : null,
  };
}

// An athlete who comes back from a long shutdown opens every day type at the light-start
// distance (60 ft for 3+ weeks off), not at what their maxes would give (CEO, 2026-12-19).
function lightStartCap(t, dayType, shutdown, baselineVelocity) {
  const light = getLightStartDistance(shutdown);
  const capped = [DAY_TYPES.MODERATE_PREP, DAY_TYPES.LIGHT_CATCH, DAY_TYPES.RECOVERY];
  if (light == null || !capped.includes(dayType) || t.target_distance == null || Number(t.target_distance) <= light) return t;
  const easy = baselineVelocity ? getNormalDayTarget(DAY_TYPES.LIGHT_CATCH, baselineVelocity) : null;
  const v = t.target_velocity != null && easy?.targetVelocity != null ? Math.min(Number(t.target_velocity), easy.targetVelocity) : t.target_velocity;
  return { ...t, target_distance: light, target_velocity: v };
}

function fromNormal(dayType, baselineVelocity) {
  const t = baselineVelocity ? getNormalDayTarget(dayType, baselineVelocity) : null;
  if (!t) return { ...NO_TARGETS };
  return {
    target_throw_count: t.targetThrowCount,
    target_throw_count_min: t.targetThrowCountMin,
    target_throw_count_max: t.targetThrowCountMax,
    target_distance: t.targetDistance,
    target_velocity: t.targetVelocity,
  };
}

/**
 * Target for a day type that is about to become confirmed.
 * - No clean prior session of this type: the normal-day spec scaled from the
 *   athlete's intake velocity.
 * - Long Toss, last clean one PASSED: advance (+15 ft, +2-3 mph, throw-count
 *   ladder). The ladder keys off that last PASSED session, never a failed one.
 * - Last clean one MISSED: repeat the same target (locked).
 * - Everything else: repeat the last clean target. Moderate's active
 *   progression formula is not locked yet (needs decision) - repeating is the
 *   safe placeholder rather than inventing numbers.
 * "Clean" = not trimmed/stepped down by the soreness ladder, so a trimmed day
 * never ratchets the next target down.
 */
function isCleanDone(r) {
  return r.status === 'completed' && !r.soreness_adjustment && !r.pain_flag;
}

/** Has a passed Moderate session reached the Moderate distance cap? */
function moderateReachedCap(historyDesc, phase) {
  return historyDesc.some(
    (r) =>
      r.day_type === DAY_TYPES.MODERATE &&
      r.status === 'completed' &&
      r.target_distance != null &&
      Number(r.target_distance) >= BUILDUP_PROGRESSION.MODERATE_DISTANCE_CAP_FT &&
      evaluateRow(r, phase).success
  );
}

/** Returning athletes do Moderate in the Long Toss slot until Moderate hits its cap. */
function resolveDayType(plannedType, historyDesc, phase, shutdown) {
  if (phase !== PHASES.BUILDUP || plannedType !== DAY_TYPES.LONG_TOSS) return plannedType;
  return shouldDeferLongToss(shutdown, moderateReachedCap(historyDesc, phase)) ? DAY_TYPES.MODERATE : plannedType;
}

/** Moderate pair target (intensity / volume / single role from slot order). */
function computeModerate(historyDesc, baselineVelocity, phase, ctx) {
  // Weekday plans store each Hybrid day's role on its row; older plans use slot order.
  const roleOfRow = (r) => (r.hybrid_role ? ROLE_BY_LETTER[r.hybrid_role] : moderateRole(r.slot_number, ctx.slotCountAt(r.slot_number)));
  const role = ctx.hybridLetter ? ROLE_BY_LETTER[ctx.hybridLetter] : moderateRole(ctx.slotNumber, ctx.slotCountAt(ctx.slotNumber));
  const opening = getModerateOpening(baselineVelocity, ctx.shutdown, role) ?? { ...NO_TARGETS };
  const cleanModerates = historyDesc.filter(
    (r) => r.day_type === DAY_TYPES.MODERATE && isCleanDone(r) && r.target_distance != null
  );
  // A single-slot athlete steps from their own last single-slot session, not
  // from an extra Moderate swapped into a Long Toss slot.
  const ref =
    (role === 'single'
      ? cleanModerates.find((r) => roleOfRow(r) === 'single')
      : null) ?? cleanModerates[0];
  const frozen = historyDesc.some(
    (r) =>
      r.day_type === DAY_TYPES.LONG_TOSS &&
      r.status === 'completed' &&
      r.target_distance != null &&
      Number(r.target_distance) >= LONG_TOSS_FREEZE_THRESHOLD_FT &&
      evaluateRow(r, phase).success
  );
  const next = computeModerateTarget({
    role,
    ref,
    refRole: ref ? roleOfRow(ref) : null,
    refPassed: ref ? evaluateRow(ref, phase).success : false,
    refRpe: ref?.rpe ?? null,
    refSoreness: ref?.soreness ?? null,
    opening,
    frozen,
  });
  // Hybrid velocity depends only on the distance (CEO, 2026-12-21).
  const v = hybridVelocityForDistance(next?.target_distance, baselineVelocity);
  return v != null ? { ...next, target_velocity: v } : next;
}

/**
 * After a Deload week: where the program stood DELOAD_STEP_BACK_WEEKS weeks
 * before the Deload began. Derived from the sessions table every time.
 * Returns { deloadEnd, cutSlot } or null when there is no completed Deload.
 */
function findStepBack(historyDesc) {
  const latest = historyDesc.find((r) => r.day_type === DAY_TYPES.DELOAD && r.status === 'completed');
  if (!latest) return null;
  const week = historyDesc.filter(
    (r) => r.day_type === DAY_TYPES.DELOAD && r.status === 'completed' && r.slot_number > latest.slot_number - 7
  );
  const start = Math.min(...week.map((r) => r.slot_number));
  return { deloadEnd: latest.slot_number, cutSlot: start - 1 - 7 * DELOAD_STEP_BACK_WEEKS };
}

/**
 * Long Toss in Output: fixed at a share of the athlete's best Long Toss, easy
 * effort, never climbs. Returns null when there is no Long Toss history.
 */
/**
 * High Intent days in Output (rules doc 7.1 and 7.2). Week 1 anchor = the last
 * Build-up Long Toss velocity and distance. High Intent+ is a FIXED anchor: it
 * never goes up. High Intent++ is the progression day: it tries to add
 * OUTPUT_HIGH_INTENT.WEEKLY_MPH after each pass, and holds otherwise.
 */
function computeOutputHighIntent(dayType, historyDesc, baselineVelocity) {
  const { THROW_COUNT, WEEKLY_MPH } = OUTPUT_HIGH_INTENT;
  const withBounds = (t) => {
    const { min, max } = getThrowCountBounds(t.target_throw_count, dayType);
    return { ...t, target_throw_count_min: min, target_throw_count_max: max };
  };
  const lastSame = historyDesc.find(
    (r) => r.day_type === dayType && r.status === 'completed' && !r.soreness_adjustment && !r.pain_flag && r.target_velocity != null && r.target_distance != null
  );
  if (lastSame) {
    const repeat = { target_throw_count: lastSame.target_throw_count ?? THROW_COUNT, target_distance: Number(lastSame.target_distance), target_velocity: Number(lastSame.target_velocity) };
    if (dayType === DAY_TYPES.HIGH_INTENT_PLUS_PLUS && evaluateRow(lastSame, PHASES.OUTPUT).success) {
      const oldV = repeat.target_velocity;
      repeat.target_velocity = Math.round((oldV + WEEKLY_MPH) * 10) / 10;
      // The same +2 mph step shows up in distance too, through the chart, so athletes with no
      // radar gun (distance only) still climb. Rounded to 5 ft.
      const p0 = getPeakDistanceForVelocity(oldV);
      const p1 = getPeakDistanceForVelocity(repeat.target_velocity);
      if (p0 && p1 && p1 > p0) repeat.target_distance = Math.round((repeat.target_distance * (p1 / p0)) / 5) * 5;
    }
    return withBounds(repeat);
  }
  const anchor = historyDesc.find((r) => r.day_type === DAY_TYPES.LONG_TOSS && r.status === 'completed' && !r.pain_flag && (r.actual_velocity != null || r.target_velocity != null));
  if (!anchor) return null; // no Long Toss to anchor on: use the normal spec
  const velocity = Number(anchor.actual_velocity ?? anchor.target_velocity);
  const distance = Number(anchor.actual_distance ?? anchor.target_distance);
  if (!Number.isFinite(velocity) || !Number.isFinite(distance)) return null;
  return withBounds({ target_throw_count: THROW_COUNT, target_distance: distance, target_velocity: velocity });
}

export function computeOutputLongToss(historyDesc) {
  const lts = historyDesc.filter((r) => r.day_type === DAY_TYPES.LONG_TOSS && r.status === 'completed');
  const dists = lts.flatMap((r) => [r.target_distance, r.actual_distance]).filter((d) => d != null).map(Number);
  if (!dists.length) return null;
  const { SHARE_OF_MAX, RPE_LIMIT, ROUND_TO_FT, SHORTEN_FT, FLOOR_FT } = OUTPUT_LONG_TOSS;
  const base = Math.round((Math.max(...dists) * SHARE_OF_MAX) / ROUND_TO_FT) * ROUND_TO_FT;
  const last = lts[0];
  let distance = base;
  if (last.target_distance != null && Number(last.target_distance) <= base) {
    // Already an Output Long Toss: hold, or shorten if it came back too hard. Never lengthen.
    distance = Number(last.target_distance) - (last.rpe != null && Number(last.rpe) > RPE_LIMIT ? SHORTEN_FT : 0);
  }
  distance = Math.max(FLOOR_FT, distance);
  const goal = getLongTossThrowCountRange(distance).min;
  const { min, max } = getThrowCountBounds(goal, DAY_TYPES.LONG_TOSS);
  return { target_throw_count: goal, target_throw_count_min: min, target_throw_count_max: max, target_distance: distance, target_velocity: null };
}

/**
 * The plain Moderate day after Hybrid A graduates: 25 throws, held at its last
 * clean target. It opens at the normal Moderate spec (CEO range 90-120 ft).
 */
function computePlainModerate(historyDesc, baselineVelocity) {
  const last = historyDesc.find((r) => r.day_type === DAY_TYPES.MODERATE && !r.hybrid_role && isCleanDone(r) && r.target_distance != null);
  if (last) {
    const t = pickTarget(last);
    const { min, max } = getThrowCountBounds(t.target_throw_count ?? BUILDUP_PROGRESSION.GRADUATED_MODERATE_THROW_COUNT, DAY_TYPES.MODERATE);
    return { ...t, target_throw_count_min: min, target_throw_count_max: max };
  }
  const open = fromNormal(DAY_TYPES.MODERATE, baselineVelocity);
  if (open.target_distance == null) return { ...NO_TARGETS };
  const count = BUILDUP_PROGRESSION.GRADUATED_MODERATE_THROW_COUNT;
  const { min, max } = getThrowCountBounds(count, DAY_TYPES.MODERATE);
  return { ...open, target_throw_count: count, target_throw_count_min: min, target_throw_count_max: max };
}

// Build-up Long Toss velocity (CEO, 2026-12-19): distance and velocity rise together on one line
// that starts at the velocity of the athlete's last Hybrid day and ends at their top velocity at
// the chart max distance (see longTossVelocityForDistance). It never drops below the last Long Toss.
function computeNextTarget(dayType, historyDesc, baselineVelocity, phase, ctx = null) {
  // Re-entry weeks: a fixed easy catch, whatever the history says.
  if (dayType === DAY_TYPES.LIGHT_CATCH && ctx?.reentryUntil != null && ctx.slotNumber != null && ctx.slotNumber <= ctx.reentryUntil) {
    const r = reentryTarget();
    return { target_throw_count: r.targetThrowCount, target_throw_count_min: r.targetThrowCountMin, target_throw_count_max: r.targetThrowCountMax, target_distance: r.targetDistance, target_velocity: null };
  }
  const t = computeNextTargetBase(dayType, historyDesc, baselineVelocity, phase, ctx);
  if (dayType !== DAY_TYPES.LONG_TOSS || phase !== PHASES.BUILDUP || t?.target_distance == null || baselineVelocity == null) return t;
  const done = (r) => r.status === 'completed' && !r.pain_flag && r.target_velocity != null;
  const hybrid = historyDesc.find((r) => done(r) && r.hybrid_role && r.day_type === DAY_TYPES.MODERATE);
  const lastLT = historyDesc.find((r) => done(r) && r.day_type === DAY_TYPES.LONG_TOSS);
  const line = longTossVelocityForDistance(t.target_distance, baselineVelocity, hybrid ? Number(hybrid.target_velocity) : null, { gun: !!ctx?.hasGun });
  const v = Math.max(line ?? 0, lastLT ? Number(lastLT.target_velocity) : 0);
  return { ...t, target_velocity: Math.round(v * 10) / 10 };
}

function computeNextTargetBase(dayType, historyDesc, baselineVelocity, phase, ctx = null) {
  if (dayType === DAY_TYPES.BULLPEN_TOUCH) {
    // Touch and Feel follows the athlete's own Bullpen: 85% of its latest velocity.
    const open = fromNormal(dayType, baselineVelocity);
    const bp = historyDesc.find((r) => r.day_type === DAY_TYPES.BULLPEN && r.target_velocity != null && !r.soreness_adjustment);
    if (!bp) return open;
    return { ...open, target_velocity: Math.round(Number(bp.target_velocity) * BULLPEN_TOUCH.VELOCITY_SHARE * 10) / 10 };
  }

  // Until the athlete has trained this day type again after a Deload, work out
  // its target as if the last two weeks before the Deload had not happened yet.
  if (ctx?.stepBack && dayType !== DAY_TYPES.OFF && dayType !== DAY_TYPES.GAME && dayType !== DAY_TYPES.DELOAD) {
    const { deloadEnd, cutSlot } = ctx.stepBack;
    const resumed = historyDesc.some(
      (r) => r.day_type === dayType && r.status === 'completed' && r.slot_number > deloadEnd
    );
    if (!resumed) historyDesc = historyDesc.filter((r) => r.slot_number <= cutSlot);
  }
  // Deload is a real throwing day: 60 ft, 25 throws, easy effort (rules doc, section 6.2).
  // No velocity target, because the effort is about half intent.
  if (dayType === DAY_TYPES.DELOAD) {
    const { min, max } = getThrowCountBounds(DELOAD_SESSION_SPEC.throw_count, DAY_TYPES.RECOVERY);
    return {
      ...NO_TARGETS,
      target_distance: DELOAD_SESSION_SPEC.distance_ft,
      target_throw_count: DELOAD_SESSION_SPEC.throw_count,
      target_throw_count_min: min,
      target_throw_count_max: max,
    };
  }
  if (!DAY_TYPE_INTENT[dayType] || ['off', 'game'].includes(DAY_TYPE_INTENT[dayType])) {
    return { ...NO_TARGETS };
  }

  if (dayType === DAY_TYPES.MODERATE && phase === PHASES.BUILDUP && ctx?.graduated && !ctx.hybridLetter) {
    return computePlainModerate(historyDesc, baselineVelocity);
  }
  if (dayType === DAY_TYPES.MODERATE && phase === PHASES.BUILDUP && ctx?.slotNumber != null) {
    return computeModerate(historyDesc, baselineVelocity, phase, ctx);
  }

  if (dayType === DAY_TYPES.LONG_TOSS && (phase === PHASES.OUTPUT || phase === PHASES.BULLPEN)) {
    const out = computeOutputLongToss(historyDesc);
    if (out) return out;
  }
  if (phase === PHASES.OUTPUT && (dayType === DAY_TYPES.HIGH_INTENT_PLUS || dayType === DAY_TYPES.HIGH_INTENT_PLUS_PLUS)) {
    const hi = computeOutputHighIntent(dayType, historyDesc, baselineVelocity);
    if (hi) return hi;
  }

  const lastClean = historyDesc.find(
    (r) =>
      r.day_type === dayType &&
      r.status === 'completed' &&
      !r.soreness_adjustment &&
      !r.pain_flag &&
      (r.target_throw_count != null || r.target_distance != null)
  );
  if (!lastClean) return lightStartCap(fromNormal(dayType, baselineVelocity), dayType, ctx?.shutdown, baselineVelocity);

  const passed = evaluateRow(lastClean, phase).success;

  // RPE ceiling: at or above CEILING_RPE the athlete is at their limit. Hold,
  // or step back one step if they were also sore afterwards.
  const atCeiling = dayType === DAY_TYPES.LONG_TOSS && lastClean.rpe != null && Number(lastClean.rpe) >= LONG_TOSS_RPE.CEILING_RPE;
  if (atCeiling && lastClean.target_distance != null && lastClean.soreness != null && Number(lastClean.soreness) >= LONG_TOSS_RPE.STEP_BACK_SORENESS) {
    const open = fromNormal(dayType, baselineVelocity);
    const floorD = open.target_distance ?? Number(lastClean.target_distance);
    const distance = Math.max(floorD, Number(lastClean.target_distance) - BUILDUP_PROGRESSION.WEEKLY_DISTANCE_INCREASE_FT);
    const velocity = longTossVelocityForDistance(distance, baselineVelocity);
    const goal = getLongTossThrowCountRange(distance).min;
    const { min, max } = getThrowCountBounds(goal, dayType);
    return { target_throw_count: goal, target_throw_count_min: min, target_throw_count_max: max, target_distance: distance, target_velocity: velocity };
  }

  if (dayType === DAY_TYPES.LONG_TOSS && passed && !atCeiling && lastClean.target_distance != null) {
    const next = getNextLongTossTarget(
      Number(lastClean.target_distance),
      lastClean.target_velocity != null ? Number(lastClean.target_velocity) : null
    );
    const goal = next.targetThrowCountMin;
    const { min, max } = getThrowCountBounds(goal, dayType);
    return {
      target_throw_count: goal,
      target_throw_count_min: min,
      target_throw_count_max: max,
      target_distance: next.targetDistance,
      // Long Toss velocity comes from the Jaeger chart: worked back from the top velocity.
      target_velocity: longTossVelocityForDistance(next.targetDistance, baselineVelocity),
    };
  }

  const repeat = pickTarget(lastClean);
  if (repeat.target_throw_count != null) {
    const { min, max } = getThrowCountBounds(repeat.target_throw_count, dayType);
    repeat.target_throw_count_min = min;
    repeat.target_throw_count_max = max;
  }
  return repeat;
}

// ---------- window advance (idempotent: safe to re-run after a partial failure) ----------


// History is capped at the last 40 sessions, but the Output and Bullpen Long Toss is a share of
// the athlete's best Long Toss ever. Keep that one session in view, as the oldest entry, so the
// share does not drift down as the best one scrolls out of the window.
async function withBestLongToss(supabase, userId, historyDesc) {
  if (historyDesc.length < 40) return historyDesc;
  const { data, error } = await supabase
    .from('sessions').select('*').eq('profile_id', userId).eq('status', 'completed')
    .eq('day_type', DAY_TYPES.LONG_TOSS).order('target_distance', { ascending: false }).limit(1);
  if (error) throw error;
  const best = data?.[0];
  return best && !historyDesc.some((r) => r.id === best.id) ? [...historyDesc, best] : historyDesc;
}

const phaseMessage = (to) => (to === 'bullpen' ? MESSAGES.PHASE_TRANSITION_TO_BULLPEN : MESSAGES.PHASE_TRANSITION_TO_OUTPUT);

async function advanceWindow(supabase, userId, profile, session, historyDesc, baselineVelocity, nextSlotOverride) {
  const n = session.slot_number;
  let phase = profile.phase ?? PHASES.BUILDUP;
  const countAt = (slot) => slotCountAt(profile, slot);
  const stepBack = findStepBack(historyDesc);
  const ctxFor = (slotNumber, hybridLetter = null) => ({ slotNumber, slotCount: countAt(slotNumber), slotCountAt: countAt, shutdown: profile.shutdown, stepBack, hybridLetter, graduated: !!profile.hybrid_graduated, reentryUntil: profile.reentry_until_slot ?? null, hasGun: Array.isArray(profile.equipment) ? profile.equipment.includes('Radar gun') : String(profile.equipment ?? '').includes('Radar gun') });
  // What the program puts on a slot. Slots before a pending change of days keep the old count.
  const planFor = (slot) => plannedForSlot(profile, slot, phase);

  // 0a. A skipped Hybrid day (A, B or C) moves to the very next slot (CEO, 2026-12-19), as
  // long as that leaves at least 48 hours (2 slots) before the next Hybrid day and a throwing
  // day still comes after it. The day it lands on is replaced; the rest of the week stays put.
  // Build-up only, only while the Hybrids have not graduated, never during a Deload week.
  // Any other skip just moves on.
  if (session.status === 'skipped_unavailable' && phase === PHASES.BUILDUP && !profile.hybrid_graduated && session.hybrid_role) {
    const { data: win, error: wErr } = await supabase
      .from('sessions')
      .select('id, slot_number, day_type, status, hybrid_role')
      .eq('profile_id', userId)
      .gt('slot_number', n)
      .lte('slot_number', n + 7)
      .order('slot_number', { ascending: true });
    if (wErr) throw wErr;
    const rows = win ?? [];
    const target = rows.find((r) => r.slot_number === n + 1);
    const nextHybrid = rows.find((r) => r.slot_number > n + 1 && r.hybrid_role);
    const fits = !nextHybrid || nextHybrid.slot_number - (n + 1) >= 2;
    const throwAfter = rows.some((r) => r.slot_number > n + 1 && r.day_type !== DAY_TYPES.OFF && r.day_type !== DAY_TYPES.GAME);
    const blocked = rows.some((r) => r.day_type === DAY_TYPES.DELOAD || r.day_type === DAY_TYPES.GAME);
    if (target && fits && throwAfter && !blocked && (target.status === 'confirmed' || target.status === 'projected')) {
      const upd = { day_type: DAY_TYPES.MODERATE, hybrid_role: session.hybrid_role };
      if (target.status === 'confirmed') {
        Object.assign(upd, computeNextTarget(DAY_TYPES.MODERATE, historyDesc, baselineVelocity, phase, ctxFor(target.slot_number, session.hybrid_role)), { soreness_adjustment: null });
      }
      const { error } = await supabase.from('sessions').update(upd).eq('id', target.id).eq('profile_id', userId).eq('status', target.status);
      if (error) throw error;
    }
  }

  // 0. Hybrid graduation (CEO, 2026-12-17). Once a Hybrid day has passed at the
  // 120 ft cap (every Hybrid day in the week), the Hybrid days graduate for good: Hybrid A becomes Moderate,
  // Hybrid B and C become Long Toss. Days already confirmed stay as they are;
  // the days that are still labels are laid again from the weekday plan.
  if (phase === PHASES.BUILDUP && !profile.hybrid_graduated) {
    // Every Hybrid day in the athlete's week must have passed at the cap.
    const needed = new Set(
      planWeekByWeekdays({ phase, weekdays: SLOT_DAYS[slotCountAt(profile, n)] ?? SLOT_DAYS[3] }).map((d) => d.hybrid).filter(Boolean)
    );
    const passedAtCap = (letter) =>
      historyDesc.some(
        (r) =>
          r.hybrid_role === letter &&
          r.status === 'completed' &&
          r.target_distance != null &&
          Number(r.target_distance) >= BUILDUP_PROGRESSION.MODERATE_DISTANCE_CAP_FT &&
          evaluateRow(r, phase).success
      );
    const reachedCap = needed.size > 0 && [...needed].every(passedAtCap);
    if (reachedCap) {
      const { error: gErr } = await supabase.from('profiles').update({ hybrid_graduated: true }).eq('id', userId);
      if (gErr) throw gErr;
      profile = { ...profile, hybrid_graduated: true };
      const { data: labels, error: lErr } = await supabase
        .from('sessions')
        .select('id, slot_number, day_type, status')
        .eq('profile_id', userId)
        .gt('slot_number', n + 2);
      if (lErr) throw lErr;
      for (const row of labels ?? []) {
        if (row.status !== 'projected' || row.day_type === DAY_TYPES.GAME || row.day_type === DAY_TYPES.DELOAD) continue;
        const plan = planFor(row.slot_number);
        if (!plan) continue;
        const { error } = await supabase
          .from('sessions')
          .update({ day_type: plan.day_type, hybrid_role: plan.hybrid ?? null })
          .eq('id', row.id)
          .eq('profile_id', userId)
          .eq('status', 'projected');
        if (error) throw error;
      }
    }
  }

  // 0b. Output gate (CEO, Dec 2026): a Build-up athlete moves to Output once they
  // have 4 Long Toss sessions at RPE 8 or higher and reached 95% of their reference
  // max. Days already confirmed stay; the days that are still labels move to the
  // Output week for the athlete's number of days.
  let outputJustOpened = false;
  if (phase === PHASES.BUILDUP && profile.hybrid_graduated) {
    const longTosses = historyDesc.filter((r) => r.day_type === DAY_TYPES.LONG_TOSS && r.status === 'completed' && !r.pain_flag);
    const gate = checkOutputGate({
      longTosses,
      referenceDistance: profile.long_toss_max_ft != null ? Number(profile.long_toss_max_ft) : null,
      referenceVelocity: profile.top_velocity_mph != null ? Number(profile.top_velocity_mph) : null,
    });
    if (gate.open) {
      const { error: oErr } = await supabase.from('profiles').update({ phase: PHASES.OUTPUT, week_in_phase: 1, phase_start_slot: n + 3 }).eq('id', userId);
      if (oErr) throw oErr;
      profile = { ...profile, phase: PHASES.OUTPUT, week_in_phase: 1, phase_start_slot: n + 3 };
      phase = PHASES.OUTPUT;
      outputJustOpened = true;
      const { data: labels, error: lErr } = await supabase
        .from('sessions')
        .select('id, slot_number, day_type, status')
        .eq('profile_id', userId)
        .gt('slot_number', n + 2);
      if (lErr) throw lErr;
      for (const row of labels ?? []) {
        if (row.status !== 'projected' || row.day_type === DAY_TYPES.GAME || row.day_type === DAY_TYPES.DELOAD) continue;
        const plan = planFor(row.slot_number);
        if (!plan) continue;
        const { error } = await supabase
          .from('sessions')
          .update({ day_type: plan.day_type, hybrid_role: null })
          .eq('id', row.id)
          .eq('profile_id', userId)
          .eq('status', 'projected');
        if (error) throw error;
      }
    }
  }

  // Output ends (CEO rules, 2026-12-19): after the 4-week cap, or when the peak day stalls (the
  // same number twice in a row, velocity or distance). Mound Blend has no layout yet, so the
  // athlete goes straight to Bullpen. Never inside a Deload week.
  let phaseChange = outputJustOpened ? 'output' : null;
  if (phase === PHASES.OUTPUT && !outputJustOpened) {
    const origin = profile.phase_start_slot ?? 1;
    const weekEnds = (n - origin + 1) % 7 === 0;
    const capped = weekEnds && (profile.week_in_phase ?? 1) >= PHASE_TRANSITIONS.OUTPUT_MAX_WEEKS;
    const peaks = historyDesc
      .filter((r) => r.day_type === DAY_TYPES.HIGH_INTENT_PLUS_PLUS && r.status === 'completed' && !r.pain_flag && r.slot_number >= origin)
      .reverse();
    const series = peaks.map((r) => (r.actual_velocity != null ? Number(r.actual_velocity) : r.actual_distance != null ? Number(r.actual_distance) : null)).filter((x) => x != null);
    const stalled = series.length >= 2 && series[series.length - 1] === series[series.length - 2] && session.day_type === DAY_TYPES.HIGH_INTENT_PLUS_PLUS;
    const { data: ahead, error: aErr } = await supabase
      .from('sessions').select('day_type').eq('profile_id', userId).gt('slot_number', n).lte('slot_number', n + 7);
    if (aErr) throw aErr;
    const inDeload = session.day_type === DAY_TYPES.DELOAD || (ahead ?? []).some((r) => r.day_type === DAY_TYPES.DELOAD);
    if ((capped || stalled) && !inDeload) {
      const change = { phase: PHASES.BULLPEN, week_in_phase: 1, phase_start_slot: n + 3 };
      const { error: bErr } = await supabase.from('profiles').update(change).eq('id', userId);
      if (bErr) throw bErr;
      profile = { ...profile, ...change };
      phase = PHASES.BULLPEN;
      phaseChange = 'bullpen';
      const { data: labels, error: lErr } = await supabase
        .from('sessions').select('id, slot_number, day_type, status').eq('profile_id', userId).gt('slot_number', n + 2);
      if (lErr) throw lErr;
      for (const row of labels ?? []) {
        if (row.status !== 'projected' || row.day_type === DAY_TYPES.GAME || row.day_type === DAY_TYPES.DELOAD) continue;
        const plan = planFor(row.slot_number);
        if (!plan) continue;
        const { error } = await supabase.from('sessions').update({ day_type: plan.day_type, hybrid_role: null }).eq('id', row.id).eq('profile_id', userId).eq('status', 'projected');
        if (error) throw error;
      }
      // The new week starts on a throwing day, so the old week's last days and the new
      // week's first days can run into 7 throwing days with no Off. Open the new phase
      // with a rest day when that happens.
      const { data: around, error: rErr } = await supabase
        .from('sessions').select('id, slot_number, day_type, status').eq('profile_id', userId)
        .gte('slot_number', n - 6).lte('slot_number', n + 9).order('slot_number', { ascending: true });
      if (rErr) throw rErr;
      const typeAt = (slot) => ((around ?? []).find((x) => x.slot_number === slot && slot <= n + 2)?.day_type ?? planFor(slot)?.day_type);
      let run = 0;
      for (let slot = n - 6; slot <= n + 14; slot++) {
        const t = typeAt(slot);
        run = t === DAY_TYPES.OFF || t === DAY_TYPES.DELOAD ? 0 : run + 1;
        if (run >= 7 && slot >= n + 3) {
          const target = (around ?? []).find((x) => x.slot_number === n + 3);
          if (target && target.status === 'projected' && target.day_type !== DAY_TYPES.OFF) {
            const { error } = await supabase.from('sessions').update({ day_type: DAY_TYPES.OFF, hybrid_role: null }).eq('id', target.id).eq('profile_id', userId).eq('status', 'projected');
            if (error) throw error;
          }
          break;
        }
      }
    }
  }

  // 1. If the report triggered a safety change, rewrite the next confirmed slot.
  const override = typeof nextSlotOverride === 'string' ? { dayType: nextSlotOverride } : nextSlotOverride;
  // A Deload is a whole week, so it is written once the window is complete (step 3b).
  if (override && override.dayType !== DAY_TYPES.DELOAD) {
    const { data: nextRow, error } = await supabase
      .from('sessions')
      .select('id, day_type, planned_day_type, status, hybrid_role')
      .eq('profile_id', userId)
      .eq('slot_number', n + 1)
      .maybeSingle();
    if (error) throw error;
    // (An Off slot that is already there still needs the see-a-doctor message.)
    if (nextRow && nextRow.status === 'confirmed' && (nextRow.day_type !== override.dayType || override.reason === 'pain_see_doctor')) {
      const { error: e2 } = await supabase
        .from('sessions')
        .update({
          planned_day_type: nextRow.planned_day_type ?? nextRow.day_type,
          day_type: override.dayType,
          // Off/Deload carry no numeric targets; Recovery gets its own spec.
          hybrid_role: null,
          ...computeNextTarget(override.dayType, historyDesc, baselineVelocity, phase, ctxFor(n + 1)),
          // The athlete sees this message on the rest/deload card.
          ...(override.message
            ? { soreness_adjustment: { reason: override.reason ?? 'report_override', message: override.message } }
            : {}),
        })
        .eq('id', nextRow.id)
        .eq('profile_id', userId);
      if (e2) throw e2;
    }
  }

  // 2. Promote slot N+2 (projected -> confirmed) with real targets.
  const { data: promote, error: pErr } = await supabase
    .from('sessions')
    .select('id, day_type, status, hybrid_role')
    .eq('profile_id', userId)
    .eq('slot_number', n + 2)
    .maybeSingle();
  if (pErr) throw pErr;
  if (promote && promote.status === 'projected') {
    // A returning athlete's Long Toss slot may be Moderate for now (or back to
    // Long Toss once Moderate has reached its cap): settle it as it confirms.
    const planned = planFor(n + 2).day_type;
    const resolved = promote.day_type !== DAY_TYPES.DELOAD && (planned === DAY_TYPES.LONG_TOSS || promote.day_type === DAY_TYPES.MODERATE)
      ? resolveDayType(planned, historyDesc, phase, profile.shutdown)
      : promote.day_type;
    const targets = computeNextTarget(resolved, historyDesc, baselineVelocity, phase, ctxFor(n + 2, promote.hybrid_role));
    const { error } = await supabase
      .from('sessions')
      .update({ status: 'confirmed', day_type: resolved, hybrid_role: resolved === DAY_TYPES.MODERATE ? planFor(n + 2).hybrid ?? null : null, ...targets })
      .eq('id', promote.id)
      .eq('profile_id', userId)
      .eq('status', 'projected');
    if (error) throw error;
  }

  // 2b. Targets are set two slots ahead, so the NEXT confirmed Moderate row may
  // have been set before this session finished. Refresh it (untouched rows only).
  const { data: soon, error: soonErr } = await supabase
    .from('sessions')
    .select('id, day_type, status, pre_soreness, soreness_adjustment, hybrid_role')
    .eq('profile_id', userId)
    .eq('slot_number', n + 1)
    .maybeSingle();
  if (soonErr) throw soonErr;
  if (
    soon &&
    soon.status === 'confirmed' &&
    soon.day_type === DAY_TYPES.MODERATE &&
    soon.pre_soreness == null &&
    !soon.soreness_adjustment &&
    phase === PHASES.BUILDUP
  ) {
    const { error } = await supabase
      .from('sessions')
      .update(computeNextTarget(DAY_TYPES.MODERATE, historyDesc, baselineVelocity, phase, ctxFor(n + 1, soon.hybrid_role)))
      .eq('id', soon.id)
      .eq('profile_id', userId)
      .eq('status', 'confirmed');
    if (error) throw error;
  }

  // 3. Append slot N+7 as a projected label so the window stays 7 slots wide.
  const { data: tail, error: tErr } = await supabase
    .from('sessions')
    .select('id')
    .eq('profile_id', userId)
    .eq('slot_number', n + 7)
    .maybeSingle();
  if (tErr) throw tErr;
  if (!tail) {
    const tailPlan = planFor(n + 7);
    const dayType = resolveDayType(tailPlan.day_type, historyDesc, phase, profile.shutdown);
    const base = session.scheduled_date ?? new Date().toISOString().slice(0, 10);
    const { error } = await supabase.from('sessions').insert({
      profile_id: userId,
      slot_number: n + 7,
      scheduled_date: addDays(base, 7),
      day_type: dayType,
      hybrid_role: dayType === DAY_TYPES.MODERATE ? tailPlan.hybrid ?? null : null,
      status: 'projected',
    });
    // 23505 = the slot already exists (a double submit got there first).
    if (error && error.code !== '23505') throw error;
  }

  // 3b. A Deload is a full week; pain twice stops any Deload still ahead.
  if (override?.dayType === DAY_TYPES.DELOAD) {
    await writeDeloadWeek(supabase, userId, n, override);
  }
  if (override?.reason === 'pain_see_doctor') {
    await stopRemainingDeload(supabase, userId, n, override.message);
  }

  // 3c. A skipped (unavailable) slot trims the next throwing day by 8%.
  await applyUnavailableReductions(supabase, userId, n, profile.reentry_until_slot ?? null);

  // 4. Move the athlete's pointer last. The guard makes a double-submit a no-op.
  // The week count rolls every 7th slot. If Output just opened on that slot, the
  // new phase starts at week 1 rather than rolling straight on to week 2.
  const weekRolls = n >= (profile.phase_start_slot ?? 1) && (n - (profile.phase_start_slot ?? 1) + 1) % 7 === 0 && !phaseChange;
  const { error: profErr } = await supabase
    .from('profiles')
    .update({
      current_slot_number: n + 1,
      ...(weekRolls ? { week_in_phase: (profile.week_in_phase ?? 1) + 1 } : {}),
    })
    .eq('id', userId)
    .eq('current_slot_number', n);
  if (profErr) throw profErr;
  return { outputJustOpened, phaseChange };
}


// ---------- Deload week ----------
// CEO, 2026-12-16: a Deload is a full week. The next 7 slots follow the
// documented Deload week (Deload, Off, Deload, Off, Deload, Off, Off). A
// Recovery day stays a single day. Game slots are never touched.
async function writeDeloadWeek(supabase, userId, n, override) {
  const slots = DELOAD_WEEK_SEQUENCE.map((_, i) => n + 1 + i);
  const { data: rows, error } = await supabase
    .from('sessions')
    .select('id, slot_number, day_type, planned_day_type, status')
    .eq('profile_id', userId)
    .in('slot_number', slots);
  if (error) throw error;
  for (const row of rows ?? []) {
    if (row.status !== 'confirmed' && row.status !== 'projected') continue;
    if (row.day_type === DAY_TYPES.GAME) continue;
    const want = DELOAD_WEEK_SEQUENCE[row.slot_number - n - 1];
    if (row.day_type === want) continue;
    const patch = { planned_day_type: row.planned_day_type ?? row.day_type, day_type: want, hybrid_role: null };
    if (want === DAY_TYPES.DELOAD) {
      // Confirmed rows get their numbers now; projected rows get them when promoted.
      if (row.status === 'confirmed') Object.assign(patch, computeNextTarget(DAY_TYPES.DELOAD, [], null, null, null));
      if (override.message) patch.soreness_adjustment = { reason: override.reason ?? 'deload', message: override.message };
    } else {
      Object.assign(patch, NO_TARGETS);
    }
    const { error: uErr } = await supabase.from('sessions').update(patch).eq('id', row.id).eq('profile_id', userId);
    if (uErr) throw uErr;
  }
}

// Pain on two throwing sessions in a row: no more throwing is programmed
// for the rest of the Deload week, only rest and the see-a-doctor message.
async function stopRemainingDeload(supabase, userId, n, message) {
  const slots = DELOAD_WEEK_SEQUENCE.map((_, i) => n + 2 + i);
  const { data: rows, error } = await supabase
    .from('sessions')
    .select('id, day_type, planned_day_type, status')
    .eq('profile_id', userId)
    .in('slot_number', slots);
  if (error) throw error;
  for (const row of rows ?? []) {
    if (row.day_type !== DAY_TYPES.DELOAD) continue;
    if (row.status !== 'confirmed' && row.status !== 'projected') continue;
    const { error: uErr } = await supabase
      .from('sessions')
      .update({
        planned_day_type: row.planned_day_type ?? row.day_type,
        day_type: DAY_TYPES.OFF,
        ...NO_TARGETS,
        soreness_adjustment: { reason: 'pain_see_doctor', message },
      })
      .eq('id', row.id)
      .eq('profile_id', userId);
    if (uErr) throw uErr;
  }
}

// ---------- unavailable days ----------
// CEO rule (locked 2026-10-01): when a slot is skipped as unavailable, the next
// throwing day's throw count (and distance, only above 120 ft) drops 8%. No
// reshuffling. Derived from the sessions table each time, never stored.
async function applyUnavailableReductions(supabase, userId, n, reentryUntil = null) {
  const { data: recent, error } = await supabase
    .from('sessions')
    .select('id, slot_number, day_type, status, hybrid_role, pre_soreness, soreness_adjustment, target_throw_count, target_distance')
    .eq('profile_id', userId)
    .lt('slot_number', n + 3)
    .order('slot_number', { ascending: false })
    .limit(12);
  if (error) throw error;
  const rows = recent ?? [];
  for (const c of [n + 1, n + 2]) {
    const row = rows.find((r) => r.slot_number === c);
    if (!row || row.status !== 'confirmed' || row.pre_soreness != null || row.soreness_adjustment) continue;
    if ([DAY_TYPES.OFF, DAY_TYPES.GAME, DAY_TYPES.DELOAD].includes(row.day_type)) continue;
    if (row.target_throw_count == null) continue;
    // Hybrid days are never trimmed for a skip (CEO, 2026-12-19): it would throw off the build.
    if (row.hybrid_role) continue;
    // Re-entry catch days are fixed (20 throws, 60 ft): never trimmed.
    if (reentryUntil != null && row.slot_number <= reentryUntil) continue;
    // The throwing day this one follows: the nearest earlier slot that is not a rest slot.
    const prev = rows.find((r) => r.slot_number < c && r.day_type !== DAY_TYPES.OFF);
    if (!prev || prev.status !== 'skipped_unavailable') continue;

    const adj = applyUnavailableDayReduction({
      targetThrowCount: row.target_throw_count,
      targetDistance: row.target_distance != null ? Number(row.target_distance) : null,
    });
    const count = Math.min(row.target_throw_count, Math.max(adj.targetThrowCount, SORENESS.MIN_THROWS_FLOOR));
    const { min, max } = getThrowCountBounds(count, row.day_type);
    const { error: uErr } = await supabase
      .from('sessions')
      .update({
        target_throw_count: count,
        target_throw_count_min: min,
        target_throw_count_max: max,
        target_distance: adj.targetDistance,
        soreness_adjustment: { reason: 'unavailable_reduction', message: adj.message },
      })
      .eq('id', row.id)
      .eq('profile_id', userId)
      .eq('status', 'confirmed');
    if (uErr) throw uErr;
  }
}

// ---------- entry point ----------

export async function runSessionReport(supabase, userId, body) {
  const { sessionId, acknowledgeRest } = body ?? {};
  if (!sessionId || typeof sessionId !== 'string') throw new ReportError('sessionId is required.', 400);

  const { data: session, error: sErr } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('profile_id', userId)
    .maybeSingle();
  if (sErr) throw sErr;
  if (!session) throw new ReportError('Session not found.', 404);

  const [{ data: profile, error: pErr }, { data: hist, error: hErr }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase
      .from('sessions')
      .select('*')
      .eq('profile_id', userId)
      .lt('slot_number', session.slot_number)
      .eq('status', 'completed')
      .order('slot_number', { ascending: false })
      .limit(40),
  ]);
  if (pErr) throw pErr;
  if (hErr) throw hErr;
  const historyDesc = await withBestLongToss(supabase, userId, hist ?? []);
  const baselineVelocity = getBaselineVelocity(profile);

  const isRestSlot =
    session.day_type === DAY_TYPES.OFF ||
    session.status === 'skipped_soreness' ||
    session.status === 'skipped_unavailable';

  // ----- rest / skipped slot: acknowledge and move on, no evaluation -----
  if (isRestSlot) {
    if (!acknowledgeRest && session.status === 'confirmed') {
      throw new ReportError('This is a rest day. Acknowledge it to move on.', 409);
    }
    if (session.status === 'confirmed') {
      const { error } = await supabase
        .from('sessions')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', sessionId)
        .eq('profile_id', userId)
        .eq('status', 'confirmed');
      if (error) throw error;
    }
    if (profile.current_slot_number === session.slot_number) {
      const moved = await advanceWindow(supabase, userId, profile, session, historyDesc, baselineVelocity, null);
      if (moved?.phaseChange) {
        return { ok: true, rest: true, messages: [phaseMessage(moved.phaseChange)], flags: [{ type: 'phase_transition', reason: moved.phaseChange }] };
      }
    }
    return { ok: true, rest: true, messages: [], flags: [] };
  }

  // ----- already reported: finish any half-done advance, return what was stored -----
  if (session.status === 'completed') {
    if (profile.current_slot_number === session.slot_number) {
      await advanceWindow(supabase, userId, profile, session, historyDesc, baselineVelocity, null);
    }
    return { ok: true, alreadyReported: true, messages: [], flags: [] };
  }

  if (session.status !== 'confirmed') throw new ReportError('Only today\'s confirmed session can be reported.', 409);
  // A day that has already passed can be logged without the arm check: the
  // athlete threw without opening the app, so there is nothing to protect.
  // Only a slot dated before today qualifies, whatever the client says.
  const lateLog = body?.lateLog === true && !!session.scheduled_date && session.scheduled_date < new Date().toISOString().slice(0, 10);
  if (session.pre_soreness == null && !lateLog) {
    throw new ReportError('Complete the pre-session check first.', 409);
  }

  const input = validateReport(body, session);
  const athleteState = buildAthleteState(profile, session, historyDesc);

  const result = processSessionReport(athleteState, {
    goalVelocity: num(session.target_velocity),
    goalDistance: num(session.target_distance),
    actualVelocity: input.actualVelocity,
    actualDistance: input.actualDistance,
    rpe: input.rpe,
    soreness: input.soreness,
    fatigue: input.fatigue,
    throwCount: input.throwCount,
    goalThrowCount: session.target_throw_count,
    dayType: session.day_type,
    painFlag: input.painFlag,
  });

  const throwMin = session.target_throw_count_min;
  const throwCountMet =
    throwMin == null || input.throwCount == null ? null : input.throwCount >= throwMin;

  // Guarded write: only the first submit lands.
  const { data: written, error: wErr } = await supabase
    .from('sessions')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      actual_velocity: input.actualVelocity,
      actual_distance: input.actualDistance,
      actual_throw_count: input.throwCount,
      throw_count_met: throwCountMet,
      rpe: input.rpe,
      soreness: input.soreness,
      fatigue: input.fatigue,
      pain_flag: input.painFlag,
      notes: lateLog && session.pre_soreness == null ? ['Logged after the day.', input.notes].filter(Boolean).join('\n') : input.notes,
    })
    .eq('id', sessionId)
    .eq('profile_id', userId)
    .eq('status', 'confirmed')
    .select('id');
  if (wErr) throw wErr;
  if (!written || written.length === 0) {
    throw new ReportError('This session was already reported. Refresh to see the result.', 409);
  }

  // Pain rule (CEO, 2026-12-14): the first pain flag sends the next slot to
  // Deload. Pain again on the very next throwing session (the Deload itself
  // counts) means Off plus a see-a-doctor message; the app never keeps
  // programming through repeated pain. Rest/Game slots are not throwing
  // sessions, so they never break the "in a row" chain.
  const prevThrow = historyDesc.find((r) => r.day_type !== DAY_TYPES.OFF && r.day_type !== DAY_TYPES.GAME);
  const painTwice = input.painFlag && !!prevThrow?.pain_flag;

  // Safety outcomes rewrite the next slot (a Deload rewrites the next week). Doctor > deload/pain > forced off > recovery day.
  const types = new Set(result.flags.map((f) => f.type));
  let nextOverride = null;
  if (painTwice) {
    nextOverride = { dayType: DAY_TYPES.OFF, reason: 'pain_see_doctor', message: MESSAGES.PAIN_SEE_DOCTOR };
    result.messages = [MESSAGES.PAIN_SEE_DOCTOR];
    result.flags = [...result.flags.filter((f) => f.type !== 'deload'), { type: 'pain_see_doctor', reason: 'pain_twice' }];
  } else if (types.has('deload')) {
    // Already inside a Deload week: it keeps running, it does not restart.
    nextOverride = session.day_type === DAY_TYPES.DELOAD
      ? null
      : { dayType: DAY_TYPES.DELOAD, reason: 'deload', message: result.messages.at(-1) ?? null };
  }
  else if (types.has('forced_off')) nextOverride = DAY_TYPES.OFF;
  else if (types.has('recovery_week')) {
    nextOverride = { dayType: DAY_TYPES.RECOVERY, reason: 'two_misses', message: MESSAGES.RECOVERY_DAY_AFTER_MISSES };
  }

  // The just-completed row joins the history used for the next targets.
  const completedRow = {
    ...session,
    status: 'completed',
    actual_velocity: input.actualVelocity,
    actual_distance: input.actualDistance,
    actual_throw_count: input.throwCount,
    soreness: input.soreness,
    pain_flag: input.painFlag,
  };
  // The athlete is only told about a phase when they actually move into it (CEO, 2026-12-19).
  const exitMessages = result.flags.filter((f) => f.type === 'phase_transition').map((f) => f.message);
  result.flags = result.flags.filter((f) => f.type !== 'phase_transition');
  result.messages = (result.messages ?? []).filter((m) => !exitMessages.includes(m));
  const moved = await advanceWindow(supabase, userId, profile, session, [completedRow, ...historyDesc], baselineVelocity, nextOverride);
  if (moved?.phaseChange) {
    result.messages = [...result.messages, phaseMessage(moved.phaseChange)];
    result.flags = [...result.flags, { type: 'phase_transition', reason: moved.phaseChange }];
  }

  const { data: nextRow } = await supabase
    .from('sessions')
    .select('slot_number, day_type, status, scheduled_date, target_throw_count, target_distance, target_velocity')
    .eq('profile_id', userId)
    .eq('slot_number', session.slot_number + 1)
    .maybeSingle();

  return {
    ok: true,
    success: result.sessionResult.success,
    metric: result.sessionResult.metric,
    isPR: result.prCheck.isPR,
    messages: result.messages,
    flags: result.flags.map((f) => ({ type: f.type, reason: f.reason ?? null })),
    next: nextRow ?? null,
  };
}

// ---------- "I can't throw today" ----------

/**
 * The athlete marks today's throwing slot unavailable (or says they did not
 * throw). The slot is skipped, never counted as a pass or a miss, nothing is
 * reshuffled, and the next throwing day is trimmed 8% (advanceWindow).
 * Safe to call twice: a second call only finishes the window advance.
 */
export async function runMarkUnavailable(supabase, userId, body) {
  const { sessionId } = body ?? {};
  if (!sessionId || typeof sessionId !== 'string') throw new ReportError('sessionId is required.', 400);

  const { data: session, error: sErr } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('profile_id', userId)
    .maybeSingle();
  if (sErr) throw sErr;
  if (!session) throw new ReportError('Session not found.', 404);

  const [{ data: profile, error: pErr }, { data: hist, error: hErr }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase
      .from('sessions')
      .select('*')
      .eq('profile_id', userId)
      .lt('slot_number', session.slot_number)
      .eq('status', 'completed')
      .order('slot_number', { ascending: false })
      .limit(40),
  ]);
  if (pErr) throw pErr;
  if (hErr) throw hErr;

  if (profile.current_slot_number !== session.slot_number) {
    throw new ReportError("Only today's session can be marked unavailable.", 409);
  }
  if (session.status !== 'skipped_unavailable') {
    if (session.status !== 'confirmed') throw new ReportError("Only today's session can be marked unavailable.", 409);
    if (session.day_type === DAY_TYPES.OFF || session.day_type === DAY_TYPES.GAME) {
      throw new ReportError('Rest and game days cannot be skipped.', 409);
    }
    const { data: written, error } = await supabase
      .from('sessions')
      .update({ status: 'skipped_unavailable' })
      .eq('id', sessionId)
      .eq('profile_id', userId)
      .eq('status', 'confirmed')
      .select('id');
    if (error) throw error;
    if (!written || written.length === 0) {
      throw new ReportError('This session changed. Refresh to see the latest.', 409);
    }
  }

  const historyDesc = await withBestLongToss(supabase, userId, hist ?? []);
  await advanceWindow(supabase, userId, profile, { ...session, status: 'skipped_unavailable' }, historyDesc, getBaselineVelocity(profile), null);
  return { ok: true, skipped: true, messages: [], flags: [] };
}


// ---------- change throwing days per week ----------
// CEO, 2026-12-16: an athlete can change how many days they throw, and it
// starts with the next full week ("they cannot expect it to happen right away").
// The change takes effect at the first week start at least 3 slots away, so the
// two confirmed days and tomorrow's targets never change under the athlete.

export async function runChangeDays(supabase, userId, body) {
  const wanted = body?.daysPerWeek;
  if (!DAYS_OPTIONS.includes(wanted)) throw new ReportError('Choose how many days you can throw.', 400);

  const { data: profile, error: pErr } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (pErr) throw pErr;
  if (!profile.program_ready || profile.current_slot_number == null) {
    throw new ReportError('Finish your setup first.', 409);
  }
  const n = profile.current_slot_number;
  const pending = profile.days_change_slot != null && profile.days_change_slot > n;
  const oldDays = pending ? profile.prev_days_per_week : profile.days_per_week;

  if (wanted === profile.days_per_week && !pending) return { ok: true, unchanged: true, startsSlot: null };

  const { data: ahead, error: aErr } = await supabase
    .from('sessions')
    .select('id, slot_number, day_type, status')
    .eq('profile_id', userId)
    .gte('slot_number', n);
  if (aErr) throw aErr;
  if ((ahead ?? []).some((r) => r.day_type === DAY_TYPES.DELOAD)) {
    throw new ReportError('Your Deload week is running. You can change your days once it is done.', 409);
  }

  const reverting = wanted === oldDays;
  const origin = profile.phase_start_slot ?? 1;
  const startsSlot = origin + 7 * Math.ceil((n + 3 - origin) / 7);
  const next = reverting
    ? { days_per_week: oldDays, prev_days_per_week: null, days_change_slot: null }
    : { days_per_week: wanted, prev_days_per_week: oldDays, days_change_slot: startsSlot };
  const { error: uErr } = await supabase.from('profiles').update(next).eq('id', userId);
  if (uErr) throw uErr;

  // Re-label the rows that are still just labels (projected) from the start of that week on.
  const phase = profile.phase ?? PHASES.BUILDUP;
  const { data: hist, error: hErr } = await supabase
    .from('sessions')
    .select('*')
    .eq('profile_id', userId)
    .eq('status', 'completed')
    .order('slot_number', { ascending: false })
    .limit(40);
  if (hErr) throw hErr;
  const after = { ...profile, ...next };
  for (const row of ahead ?? []) {
    if (row.status !== 'projected' || row.day_type === DAY_TYPES.GAME) continue;
    if (!reverting && row.slot_number < startsSlot) continue;
    if (reverting && row.slot_number < (profile.days_change_slot ?? Infinity)) continue;
    const plan = plannedForSlot(after, row.slot_number, phase);
    const want = resolveDayType(plan.day_type, (await withBestLongToss(supabase, userId, hist ?? [])), phase, profile.shutdown);
    if (want === row.day_type && !plan.hybrid) continue;
    const { error } = await supabase.from('sessions').update({ day_type: want, hybrid_role: plan.hybrid ?? null }).eq('id', row.id).eq('profile_id', userId).eq('status', 'projected');
    if (error) throw error;
  }
  return { ok: true, unchanged: false, reverted: reverting, startsSlot: reverting ? null : startsSlot };
}

// ---------- fix a logged session ----------
// Board "Fix a session" (CEO, 2026-12-21): an athlete can correct a mis-typed log for any
// session from the last 7 days. The numbers change; the pain flag and the notes do not.
// Upcoming targets that are still untouched (confirmed, no arm check yet, no adjustment)
// are worked out again from the corrected history. A change of phase, a Deload or a stop
// that the first log already caused is never undone by an edit.
export const EDIT_WINDOW_DAYS = 7;

export async function runEditSession(supabase, userId, body) {
  const { sessionId } = body ?? {};
  if (!sessionId || typeof sessionId !== 'string') throw new ReportError('sessionId is required.', 400);

  const { data: session, error: sErr } = await supabase
    .from('sessions').select('*').eq('id', sessionId).eq('profile_id', userId).maybeSingle();
  if (sErr) throw sErr;
  if (!session) throw new ReportError('Session not found.', 404);
  if (session.status !== 'completed' || session.day_type === DAY_TYPES.OFF || session.day_type === DAY_TYPES.GAME) {
    throw new ReportError('Only a logged throwing session can be changed.', 409);
  }
  const limit = addDays(new Date().toISOString().slice(0, 10), -EDIT_WINDOW_DAYS);
  if (!session.scheduled_date || session.scheduled_date < limit) {
    throw new ReportError('Only the last 7 days can be changed.', 409);
  }

  // Pain stays as logged. Fatigue is not on the edit screen, so it stays too.
  const input = validateReport({
    soreness: body.soreness, rpe: body.rpe, fatigue: session.fatigue, painFlag: session.pain_flag === true,
    actualVelocity: body.actualVelocity, actualDistance: body.actualDistance, throwCount: body.throwCount,
  }, session);
  const throwMin = session.target_throw_count_min;
  const throwCountMet = throwMin == null || input.throwCount == null ? null : input.throwCount >= throwMin;
  const { error: uErr } = await supabase
    .from('sessions')
    .update({
      actual_velocity: input.actualVelocity, actual_distance: input.actualDistance, actual_throw_count: input.throwCount,
      throw_count_met: throwCountMet, rpe: input.rpe, soreness: input.soreness, edited_at: new Date().toISOString(),
    })
    .eq('id', sessionId).eq('profile_id', userId).eq('status', 'completed');
  if (uErr) throw uErr;

  const { data: profile, error: pErr } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (pErr) throw pErr;
  const phase = profile.phase ?? PHASES.BUILDUP;
  const baselineVelocity = getBaselineVelocity(profile);
  const { data: ahead, error: aErr } = await supabase
    .from('sessions').select('*').eq('profile_id', userId).gt('slot_number', session.slot_number).eq('status', 'confirmed')
    .order('slot_number', { ascending: true });
  if (aErr) throw aErr;
  let refreshed = 0;
  for (const row of ahead ?? []) {
    if (row.pre_soreness != null || row.soreness_adjustment || row.planned_day_type) continue;
    if ([DAY_TYPES.OFF, DAY_TYPES.GAME, DAY_TYPES.DELOAD].includes(row.day_type)) continue;
    const { data: hist, error: hErr } = await supabase
      .from('sessions').select('*').eq('profile_id', userId).lt('slot_number', row.slot_number).eq('status', 'completed')
      .order('slot_number', { ascending: false }).limit(40);
    if (hErr) throw hErr;
    const historyDesc = await withBestLongToss(supabase, userId, hist ?? []);
    const countAt = (slot) => slotCountAt(profile, slot);
    const ctx = {
      slotNumber: row.slot_number, slotCount: countAt(row.slot_number), slotCountAt: countAt, shutdown: profile.shutdown,
      stepBack: findStepBack(historyDesc), hybridLetter: row.hybrid_role ?? null, graduated: !!profile.hybrid_graduated, reentryUntil: profile.reentry_until_slot ?? null,
      hasGun: Array.isArray(profile.equipment) ? profile.equipment.includes('Radar gun') : String(profile.equipment ?? '').includes('Radar gun'),
    };
    const targets = computeNextTarget(row.day_type, historyDesc, baselineVelocity, phase, ctx);
    const { error } = await supabase.from('sessions').update(targets).eq('id', row.id).eq('profile_id', userId).eq('status', 'confirmed');
    if (error) throw error;
    refreshed += 1;
  }
  return { ok: true, refreshed };
}

// ---------- cleared to throw again ----------
// After "pain twice" the next days are Off with the see-a-doctor message. Once the athlete
// confirms a doctor cleared them, that stop is lifted: the Off days stay Off (they are rest
// days) but lose the stop message, so the athlete can move on through them and the plan carries
// on as laid out. No step-down is added (the plan after a stop is not decided yet; this is the
// simplest thing that does not leave the athlete stuck).
export async function runCleared(supabase, userId) {
  const { error: pErr } = await supabase.from('profiles').update({ doctor_cleared: true }).eq('id', userId);
  if (pErr) throw pErr;
  const { data: rows, error } = await supabase
    .from('sessions').select('id, status, soreness_adjustment').eq('profile_id', userId).in('status', ['confirmed', 'projected']);
  if (error) throw error;
  let lifted = 0;
  for (const r of rows ?? []) {
    if (r.soreness_adjustment?.reason !== 'pain_see_doctor') continue;
    const { error: uErr } = await supabase.from('sessions').update({ soreness_adjustment: null }).eq('id', r.id).eq('profile_id', userId);
    if (uErr) throw uErr;
    lifted += 1;
  }
  return { ok: true, lifted };
}
