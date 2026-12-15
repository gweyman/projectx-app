// ============================================================
// OUTPUT GATE (draft, not wired into the engine yet)
// ------------------------------------------------------------
// Decides whether a Build-up athlete is ready to move to Output.
// Pure function: give it the athlete's completed Long Toss
// sessions and reference max, get back a yes/no with the reasons.
//
// Rules (CEO, Dec 2026):
//  - At least 4 Long Toss sessions at RPE 8 or higher.
//  - Distance has reached 95% of the athlete's reference max
//    distance (or 95% of reference velocity when the athlete
//    throws into a cage and has no distance).
//  - Reaching the reference early does NOT open the gate: the
//    athlete keeps building Long Toss until the RPE count is met.
//  - Soreness: a Long Toss counts toward the 4 only if soreness
//    afterwards was below the trim level (4). DRAFT: this cap is
//    our reading of "use RPE and soreness"; confirm with CEO.
// ============================================================

export const OUTPUT_GATE = {
  MIN_HIGH_RPE_LONG_TOSSES: 4,
  HIGH_RPE: 8,
  REFERENCE_PCT: 0.95,
  MAX_SORENESS_TO_COUNT: 3, // DRAFT
};

/**
 * @param {Object} input
 * @param {Array<{rpe:number, soreness?:number, actual_distance?:number, actual_velocity?:number}>} input.longTosses
 *        completed Long Toss sessions, any order
 * @param {number|null} input.referenceDistance  athlete's previous max distance (ft)
 * @param {number|null} input.referenceVelocity  athlete's previous max velocity (mph), used when no distance
 * @returns {{open:boolean, highRpeCount:number, needed:number, referenceMet:boolean|null, reason:string}}
 */
export function checkOutputGate({ longTosses = [], referenceDistance = null, referenceVelocity = null }) {
  const counted = longTosses.filter((s) =>
    Number(s.rpe) >= OUTPUT_GATE.HIGH_RPE &&
    (s.soreness == null || Number(s.soreness) <= OUTPUT_GATE.MAX_SORENESS_TO_COUNT)
  );
  const highRpeCount = counted.length;
  const needed = OUTPUT_GATE.MIN_HIGH_RPE_LONG_TOSSES;

  let referenceMet = null; // null = no reference to compare against
  if (referenceDistance > 0) {
    const best = Math.max(0, ...longTosses.map((s) => Number(s.actual_distance) || 0));
    referenceMet = best >= referenceDistance * OUTPUT_GATE.REFERENCE_PCT;
  } else if (referenceVelocity > 0) {
    const best = Math.max(0, ...longTosses.map((s) => Number(s.actual_velocity) || 0));
    referenceMet = best >= referenceVelocity * OUTPUT_GATE.REFERENCE_PCT;
  }

  if (highRpeCount < needed) {
    return { open: false, highRpeCount, needed, referenceMet, reason: 'needs_more_high_rpe_long_tosses' };
  }
  if (referenceMet === false) {
    return { open: false, highRpeCount, needed, referenceMet, reason: 'below_reference' };
  }
  return { open: true, highRpeCount, needed, referenceMet, reason: referenceMet === null ? 'rpe_count_met_no_reference' : 'ready' };
}
