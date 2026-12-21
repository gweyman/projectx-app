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
 * Hybrid (Build-up Moderate) velocity for a distance (CEO, 2026-12-21). It depends only on the
 * distance and the athlete's top velocity, so everyone at the same distance throws the same
 * share of their top velocity, however long they were off. A straight line from 78.2% of top at
 * 60 ft to 92.5% at 120 ft (87 mph athlete: 68 at 60 ft, 80.5 at 120 ft, about +3 mph per 15 ft).
 */
export const HYBRID_LADDER = { fromFt: 60, toFt: 120, fromShare: 68 / 87, toShare: 80.5 / 87 };
export function hybridVelocityForDistance(distanceFt, topVelocityMph) {
  if (distanceFt == null || topVelocityMph == null) return null;
  const { fromFt, toFt, fromShare, toShare } = HYBRID_LADDER;
  const k = Math.max(0, Math.min(1, (distanceFt - fromFt) / (toFt - fromFt)));
  return Math.round(topVelocityMph * (fromShare + (toShare - fromShare) * k) * 10) / 10;
}

/**
 * Long Toss velocity for a given distance (CEO, 2026-12-19 and 12-21). Distance and velocity are
 * two measures of the same intensity, so they rise together on one straight line: it starts at
 * the velocity of the athlete's last Hybrid day at the opening Long Toss distance (135 ft, scaled
 * to their chart max and rounded to 5 ft) and ends at their top mound velocity at their chart max
 * distance. Past the chart max it holds the top velocity. With no Hybrid velocity known the start
 * is what a Hybrid day reaches at 120 ft.
 * Athletes with a radar gun climb faster: a fixed step per 15 ft (gunStepMph) instead of the line,
 * capped at the top velocity.
 * Example, 87 mph, last Hybrid 80.5, chart max 300 ft: 135 ft = 80.5, 225 ft = 84, 300 ft = 87.
 */
export const LONG_TOSS_START_FT = 135;
export const LONG_TOSS_GUN_STEP_MPH = 1.5;
export function longTossStartDistance(topVelocityMph) {
  const peak = getPeakDistanceForVelocity(topVelocityMph);
  if (!peak) return LONG_TOSS_START_FT;
  return Math.round((LONG_TOSS_START_FT * peak) / 300 / 5) * 5;
}
export function longTossVelocityForDistance(distanceFt, topVelocityMph, startVelocityMph = null, { gun = false } = {}) {
  if (distanceFt == null || topVelocityMph == null) return null;
  const peak = getPeakDistanceForVelocity(topVelocityMph);
  if (!peak) return null;
  const start = Math.min(topVelocityMph, startVelocityMph ?? hybridVelocityForDistance(HYBRID_LADDER.toFt, topVelocityMph));
  const d0 = Math.min(longTossStartDistance(topVelocityMph), peak);
  if (peak <= d0) return Math.round(topVelocityMph * 10) / 10;
  const climbed = Math.max(0, distanceFt - d0);
  const v = gun
    ? start + LONG_TOSS_GUN_STEP_MPH * (climbed / 15)
    : start + (topVelocityMph - start) * Math.min(1, climbed / (peak - d0));
  return Math.round(Math.min(topVelocityMph, v) * 10) / 10;
}
