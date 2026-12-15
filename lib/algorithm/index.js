// ============================================================
// PROJECT X — ALGORITHM ENGINE
// Main entry point. Import this to interact with the algorithm.
// ============================================================

export * from './constants.js';
export * from './jaeger.js';
export * from './soreness.js';
export * from './session.js';
export * from './scheduling.js';
export * from './phase.js';
export * from './buildup.js';
export * from './targets.js';
export * from './outputGate.js';

// ----------------------------------------------------------
// TOP-LEVEL ORCHESTRATION
// ----------------------------------------------------------
// These functions combine multiple sub-modules to answer the
// two most common questions the app will ask the algorithm:
//   1. "What should the athlete do next?"
//   2. "What do we do with what the athlete just reported?"
// ----------------------------------------------------------

import { checkDeloadTriggers, checkOutputPhaseExit } from './phase.js';
import { applySorenessResponse, checkConsecutiveModerate } from './soreness.js';
import { evaluateSessionCompletion, evaluateConsecutiveMisses, checkForPR, evaluateConsecutivePRs } from './session.js';
import { getWeekSequence, validateSlotCount, checkNeverDos } from './scheduling.js';
import { PHASES, DAY_TYPES, MESSAGES } from './constants.js';

/**
 * Process a post-session report submitted by the athlete.
 * This is the intelligence loop — fed after every session.
 *
 * Input: athleteState + sessionReport
 * Output: updated flags, messages to show, and next session preview
 *
 * athleteState shape:
 * {
 *   phase: PHASES.*,
 *   currentWeekInPhase: number,
 *   recentPeakVelocities: number[],
 *   recentResults: Array<{ success: boolean, soreness: number }>,
 *   consecutivePRVelocities: number[],
 *   slot5Velocities: number[],
 *   stallWeeks: number,
 *   sorenessStreak: boolean,
 *   slot1AnchorVelocity: number | null,  // Output phase only
 * }
 *
 * sessionReport shape:
 * {
 *   goalVelocity: number | null,
 *   goalDistance: number | null,
 *   actualVelocity: number | null,
 *   actualDistance: number | null,
 *   rpe: number,        // 1–10
 *   soreness: number,   // 1–10
 *   fatigue: number,    // 1–10
 *   throwCount: number,        // actual throws completed
 *   goalThrowCount: number,    // programmed target for this slot (see THROW_COUNT_BUFFER)
 *   dayType: DAY_TYPES.*,
 *   painFlag: boolean,         // athlete flagged sharp pain/popping during the session
 * }
 */
export function processSessionReport(athleteState, sessionReport) {
  const flags = [];
  const messages = [];

  // 0. Pain mid-session is a hard safety override (CEO decision, locked
  // 2026-10-01): immediate deload, and this session does NOT count toward
  // the consecutive-miss streak at all — it's excluded from that history
  // entirely, not just marked as a non-miss. No PR check, no drop-back
  // eval, no deload-trigger scoring — pain short-circuits everything else.
  // Health overrides performance, full stop; the athlete never has the
  // option to push through it.
  if (sessionReport.painFlag) {
    messages.push(MESSAGES.PAIN_FLAGGED_DELOAD);
    flags.push({ type: 'deload', reason: 'pain_flag', bypassedMissCounter: true });

    return {
      sessionResult: { success: true, metric: 'not_gated' },
      prCheck: { isPR: false, velocity: false, distance: false, prVelocity: null, prDistance: null },
      dropBackRequired: false,
      missEval: { consecutiveMisses: athleteState.recentResults?.length
        ? evaluateConsecutiveMisses(athleteState.recentResults).consecutiveMisses
        : 0, responseNeeded: null },
      deloadCheck: { deloadRequired: true, reason: 'pain_flag', message: MESSAGES.PAIN_FLAGGED_DELOAD },
      phaseTransition: null,
      flags,
      messages,
    };
  }

  // 1. Evaluate session completion
  const sessionResult = evaluateSessionCompletion({
    goalVelocity: sessionReport.goalVelocity,
    goalDistance: sessionReport.goalDistance,
    actualVelocity: sessionReport.actualVelocity,
    actualDistance: sessionReport.actualDistance,
    goalThrowCount: sessionReport.goalThrowCount,
    actualThrowCount: sessionReport.throwCount,
    dayType: sessionReport.dayType,
    phase: athleteState.phase,
  });

  // 2. Check for PR
  const prCheck = checkForPR({
    goalVelocity: sessionReport.goalVelocity,
    goalDistance: sessionReport.goalDistance,
    actualVelocity: sessionReport.actualVelocity,
    actualDistance: sessionReport.actualDistance,
  });

  let dropBackRequired = false;
  if (prCheck.isPR && sessionReport.actualVelocity) {
    const updatedPRVelocities = [...(athleteState.consecutivePRVelocities ?? []), sessionReport.actualVelocity];
    const prEval = evaluateConsecutivePRs(updatedPRVelocities);
    if (prEval.dropBackRequired) {
      dropBackRequired = true;
      messages.push(prEval.message);
      flags.push({ type: 'drop_back', ...prEval });
    }
  }

  // 3. Evaluate consecutive misses
  const updatedResults = [
    ...(athleteState.recentResults ?? []),
    { success: sessionResult.success, soreness: sessionReport.soreness },
  ];
  const missEval = evaluateConsecutiveMisses(updatedResults);
  if (missEval.responseNeeded) {
    messages.push(missEval.message);
    flags.push({ type: missEval.responseNeeded, ...missEval });
  }

  // 4. Check deload triggers
  const deloadCheck = checkDeloadTriggers({
    phase: athleteState.phase,
    recentPeakVelocities: athleteState.recentPeakVelocities,
    stallWeeks: athleteState.stallWeeks,
    consecutiveMisses: missEval.consecutiveMisses,
    currentSoreness: sessionReport.soreness,
    sorenessStreak: athleteState.sorenessStreak,
  });
  if (deloadCheck.deloadRequired) {
    messages.push(deloadCheck.message);
    flags.push({ type: 'deload', reason: deloadCheck.reason });
  }
  // Hard rule (v3 §8.2): 5–6 soreness for 2 consecutive slots forces OFF
const updatedSorenessScores = [...(athleteState.recentSorenessScores ?? []), sessionReport.soreness];
const forcedOff = checkConsecutiveModerate(updatedSorenessScores);
if (forcedOff) {
  messages.push(MESSAGES.FORCED_OFF_CONSECUTIVE_MODERATE);
  flags.push({ type: 'forced_off', reason: 'consecutive_moderate_soreness' });
 }
  // 5. Output phase — check exit conditions
  let phaseTransition = null;
  if (athleteState.phase === PHASES.OUTPUT) {
    const exitCheck = checkOutputPhaseExit({
      weeksInOutput: athleteState.currentWeekInPhase,
      peakSessionVelocities: athleteState.recentPeakVelocities,
      moundBlendFitsTimeline: athleteState.moundBlendFitsTimeline ?? true,
    });
    if (exitCheck.shouldExit) {
      phaseTransition = exitCheck;
      messages.push(exitCheck.message);
      flags.push({ type: 'phase_transition', ...exitCheck });
    }
  }

  return {
    sessionResult,
    prCheck,
    dropBackRequired,
    missEval,
    deloadCheck,
    phaseTransition,
    flags,
    messages,
  };
}

/**
 * Generate the upcoming week schedule for an athlete.
 *
 * Input:
 * {
 *   phase: PHASES.*,
 *   availableSlots: number,
 *   availableDates: Date[],
 *   isDeloadWeek: boolean,
 *   isGameWeek: boolean,
 *   gameDayCount: number | null,
 * }
 *
 * Output: array of { date, dayType } with any warnings/messages
 */
export function generateWeekSchedule({
  phase,
  availableSlots,
  availableDates,
  isDeloadWeek = false,
  isGameWeek = false,
  gameDayCount = null,
}) {
  const slotValidation = validateSlotCount(availableSlots);

  if (!slotValidation.valid) {
    return {
      schedule: [],
      valid: false,
      message: slotValidation.message,
    };
  }

  const sequence = getWeekSequence(phase, availableSlots, isDeloadWeek, isGameWeek, gameDayCount);
  const violations = checkNeverDos(sequence);

  const schedule = availableDates.slice(0, sequence.length).map((date, i) => ({
    date,
    dayType: sequence[i],
  }));

  return {
    schedule,
    valid: true,
    warning: slotValidation.warning ?? false,
    message: slotValidation.message,
    neverDoViolations: violations,
  };
}
export * from './moderate.js';
