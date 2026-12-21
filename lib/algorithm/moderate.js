// ============================================================
// PROJECT X — MODERATE PAIR, LIGHT START (CEO decisions 2026-12-14)
// Pure functions. No database access, so they are easy to test.
//
// 4+ throwing days a week: the FIRST Moderate slot of the week is the
// intensity day, the SECOND is the volume day (same distance/velocity,
// count doubled). One Moderate slot a week: intensity and volume step
// together. Returning athletes open light and build back up; Long Toss
// waits until Moderate has reached its cap.
// ============================================================

import {
  DAY_TYPES,
  PHASES,
  MODERATE_PAIR,
  LIGHT_START_MODERATE_FT,
  BUILDUP_PROGRESSION,
  NORMAL_DAY_SPEC,
} from './constants.js';
import { getWeekSequence } from './scheduling.js';
import { getNormalDayTarget, getThrowCountBounds } from './targets.js';
import { hybridVelocityForDistance } from './jaeger.js';

const round1 = (n) => Math.round(n * 10) / 10;

/** Light-start Moderate distance for an intake shutdown answer, or null. */
export function getLightStartDistance(shutdown) {
  return LIGHT_START_MODERATE_FT[shutdown] ?? null;
}

/**
 * Which Moderate role a slot plays, from slot order alone (no schema change).
 * 'intensity' | 'volume' | 'single'. A Long Toss slot swapped to Moderate for
 * a returning athlete plays a volume role (it repeats the week's intensity).
 */
export function moderateRole(slotNumber, slotCount) {
  const seq = getWeekSequence(PHASES.BUILDUP, slotCount);
  const idx = (slotNumber - 1) % 7;
  if (seq[idx] !== DAY_TYPES.MODERATE) return 'volume';
  const moderates = seq.flatMap((t, i) => (t === DAY_TYPES.MODERATE ? [i] : []));
  if (moderates.length < 2) return 'single';
  return moderates.indexOf(idx) === 0 ? 'intensity' : 'volume';
}

/** Long Toss waits for returning athletes until Moderate has hit its cap. */
export function shouldDeferLongToss(shutdown, moderateReachedCap) {
  return getLightStartDistance(shutdown) != null && !moderateReachedCap;
}

function baseCount() {
  return NORMAL_DAY_SPEC[DAY_TYPES.MODERATE].throwCount;
}

function roleCount(role, intensityCount) {
  return role === 'volume' ? intensityCount * MODERATE_PAIR.VOLUME_MULTIPLIER : intensityCount;
}

function make(distance, velocity, count) {
  const { min, max } = getThrowCountBounds(count, DAY_TYPES.MODERATE);
  return {
    target_throw_count: count,
    target_throw_count_min: min,
    target_throw_count_max: max,
    target_distance: distance,
    target_velocity: velocity,
  };
}

/**
 * Opening Moderate target (no clean history yet). Returning athletes open at
 * the light-start distance (never above the normal opening) and at the Light
 * Catch velocity; everyone else gets the normal-day spec scaled from intake.
 * Returns null when there is no usable baseline velocity.
 */
export function getModerateOpening(baselineVelocity, shutdown, role = 'intensity') {
  const normal = baselineVelocity ? getNormalDayTarget(DAY_TYPES.MODERATE, baselineVelocity) : null;
  if (!normal) return null;
  let distance = normal.targetDistance;
  let velocity = normal.targetVelocity;
  const light = getLightStartDistance(shutdown);
  if (light != null && distance != null && light < distance) {
    distance = light;
    const catchTarget = getNormalDayTarget(DAY_TYPES.LIGHT_CATCH, baselineVelocity);
    if (catchTarget?.targetVelocity != null) velocity = Math.min(velocity, catchTarget.targetVelocity);
  }
  // Hybrid velocity depends only on the distance (CEO, 2026-12-21).
  velocity = hybridVelocityForDistance(distance, baselineVelocity) ?? velocity;
  return make(distance, velocity, roleCount(role, normal.targetThrowCount));
}

/**
 * Next Moderate target from the last CLEAN Moderate session.
 *   role      'intensity' | 'volume' | 'single' (this slot)
 *   ref       last clean Moderate row (snake_case session row) or null
 *   refRole   the role that row played
 *   refPassed whether it passed
 *   opening   result of getModerateOpening for this role (used with no ref)
 *   frozen    Long Toss reached the freeze distance: Moderate stops
 * Moderate also stops once it reaches its distance cap.
 */
export function computeModerateTarget({ role, ref, refRole, refPassed, opening, frozen, refRpe = null, refSoreness = null }) {
  if (!ref) return opening;
  const cap = BUILDUP_PROGRESSION.MODERATE_DISTANCE_CAP_FT;
  const D = Number(ref.target_distance);
  const V = ref.target_velocity != null ? Number(ref.target_velocity) : null;
  const C = ref.target_throw_count ?? baseCount();
  const stopped = frozen || D >= cap;

  const bumpD = Math.min(cap, D + BUILDUP_PROGRESSION.WEEKLY_DISTANCE_INCREASE_FT);
  const stepV =
    (BUILDUP_PROGRESSION.WEEKLY_VELOCITY_INCREASE_MPH_MIN + BUILDUP_PROGRESSION.WEEKLY_VELOCITY_INCREASE_MPH_MAX) / 2;
  const bumpV = V == null ? null : round1(V + stepV);

  // Repeat: same intensity, the count this role asks for.
  const repeat = () => make(D, V, role === 'single' ? C : roleCount(role, baseCount()));
  // RPE rule (Hybrid days): too hard for a Moderate day -> hold, no step up.
  // Too hard AND sore -> step back one step (never below the opening).
  const tooMuch = refRpe != null && Number(refRpe) >= MODERATE_PAIR.RPE_TOO_MUCH;
  if (tooMuch && refSoreness != null && Number(refSoreness) >= MODERATE_PAIR.STEP_BACK_SORENESS) {
    const floorD = opening?.target_distance != null ? Number(opening.target_distance) : D;
    const floorV = opening?.target_velocity != null ? Number(opening.target_velocity) : V;
    const backD = Math.max(floorD, D - BUILDUP_PROGRESSION.WEEKLY_DISTANCE_INCREASE_FT);
    const backV = V == null ? null : Math.max(floorV ?? V, round1(V - stepV));
    const backCount =
      role === 'single'
        ? Math.max(baseCount(), C - MODERATE_PAIR.SINGLE_SLOT_COUNT_STEP)
        : roleCount(role, baseCount());
    return make(backD, backV, backCount);
  }
  if (tooMuch) return repeat();

  if (stopped || !refPassed) return repeat();

  if (role === 'intensity') {
    // The week's volume partner (or a single day) passed: step up. If the
    // reference is itself an intensity day, its partner has not been done
    // cleanly yet, so repeat.
    return refRole === 'intensity' ? repeat() : make(bumpD, bumpV, baseCount());
  }
  if (role === 'volume') {
    // Same intensity the intensity day just passed, count doubled.
    return make(D, V, roleCount('volume', baseCount()));
  }
  // single slot: intensity and volume step together.
  const nextCount = Math.min(MODERATE_PAIR.SINGLE_SLOT_COUNT_MAX, C + MODERATE_PAIR.SINGLE_SLOT_COUNT_STEP);
  return make(bumpD, bumpV, nextCount);
}
