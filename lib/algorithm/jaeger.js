// ============================================================
// PROJECT X — JAEGER CHART UTILITIES
// Backend only. Never expose to athletes.
// ============================================================

import { JAEGER_CHART, INTENT_PERCENTAGES, PR_RULES } from './constants.js';

/**
 * Distance gate for the consecutive-PR drop-back rule: the chart distance at
 * 95% intent for the velocity gate (90 mph). Computed from the chart so it
 * can never drift from it. Currently ~302 ft.
 */
export function getDistanceGateFt() {
  const peak = getPeakDistanceForVelocity(PR_RULES.VELOCITY_GATE_MPH);
  return peak === null ? null : Math.round(peak * 0.95);
}

/**
 * Find the closest Jaeger chart row for a given mound velocity.
 * Interpolates linearly between chart rows when the velocity
 * falls between two entries.
 */
export function getPeakDistanceForVelocity(velocityMph) {
  const chart = JAEGER_CHART;

  // Below the lowest entry — clamp to first row
  if (velocityMph <= chart[0].peak_velo_mph) {
    return chart[0].peak_dist_ft;
  }

  // Above the highest entry — clamp to last row
  if (velocityMph >= chart[chart.length - 1].peak_velo_mph) {
    return chart[chart.length - 1].peak_dist_ft;
  }

  // Find the two rows that bracket this velocity and interpolate
  for (let i = 0; i < chart.length - 1; i++) {
    const low = chart[i];
    const high = chart[i + 1];

    if (velocityMph >= low.peak_velo_mph && velocityMph <= high.peak_velo_mph) {
      const ratio = (velocityMph - low.peak_velo_mph) / (high.peak_velo_mph - low.peak_velo_mph);
      return Math.round(low.peak_dist_ft + ratio * (high.peak_dist_ft - low.peak_dist_ft));
    }
  }

  return null;
}

/**
 * Get the target distance for a given velocity and intent percentage.
 * Intent percentage: 0.75, 0.80, 0.85, 0.90, 0.95, or 1.00
 */
export function getTargetDistance(velocityMph, intentPercent) {
  const peakDist = getPeakDistanceForVelocity(velocityMph);
  if (peakDist === null) return null;
  return Math.round(peakDist * intentPercent);
}

/**
 * Get the full intent breakdown for a given velocity.
 * Returns an object with distances at each intent level.
 * For internal use only.
 */
export function getIntentBreakdown(velocityMph) {
  const peakDist = getPeakDistanceForVelocity(velocityMph);
  if (peakDist === null) return null;

  const breakdown = {};
  for (const pct of INTENT_PERCENTAGES) {
    const label = `${Math.round(pct * 100)}%`;
    breakdown[label] = Math.round(peakDist * pct);
  }
  return breakdown;
}

/**
 * Estimate a mound velocity from a known pulldown distance.
 * Used when mound velocity is unavailable at onboarding.
 * Approximates by reversing the chart interpolation.
 */
export function estimateVelocityFromDistance(distanceFt) {
  const chart = JAEGER_CHART;

  if (distanceFt <= chart[0].peak_dist_ft) return chart[0].peak_velo_mph;
  if (distanceFt >= chart[chart.length - 1].peak_dist_ft) return chart[chart.length - 1].peak_velo_mph;

  for (let i = 0; i < chart.length - 1; i++) {
    const low = chart[i];
    const high = chart[i + 1];

    if (distanceFt >= low.peak_dist_ft && distanceFt <= high.peak_dist_ft) {
      const ratio = (distanceFt - low.peak_dist_ft) / (high.peak_dist_ft - low.peak_dist_ft);
      return Math.round(low.peak_velo_mph + ratio * (high.peak_velo_mph - low.peak_velo_mph));
    }
  }

  return null;
}


/**
 * Long Toss velocity for a given distance (CEO, 2026-12-19). Worked backwards from the end of
 * Build-up: the athlete finishes at their top mound velocity at their chart max distance, and
 * every week back is 15 ft and 3 mph less (so forward it is +15 ft and +3 mph a week).
 * velocity = top velocity - 3 mph for every 15 ft short of the max distance (0.2 mph per ft).
 * Example, 87 mph and 300 ft: 285 ft = 84, 225 ft = 72, 135 ft = 54. Never above top velocity.
 */
export const LONG_TOSS_WEEKLY_FT = 15;
export const LONG_TOSS_WEEKLY_MPH = 3;
export function longTossVelocityForDistance(distanceFt, topVelocityMph) {
  if (distanceFt == null || topVelocityMph == null) return null;
  const peak = getPeakDistanceForVelocity(topVelocityMph);
  if (!peak) return null;
  const short = Math.max(0, peak - distanceFt);
  const v = topVelocityMph - short * (LONG_TOSS_WEEKLY_MPH / LONG_TOSS_WEEKLY_FT);
  return Math.round(Math.max(0, Math.min(topVelocityMph, v)) * 10) / 10;
}
