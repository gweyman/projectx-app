import { describe, it, expect } from 'vitest';
import { computeOutputLongToss } from '@/lib/sessionReport';

// History is newest first.
const lt = (d, rpe = 8) => ({ day_type: 'long_toss', status: 'completed', target_distance: d, actual_distance: d, rpe });

describe('Long Toss in Output', () => {
  it('opens at 75% of their best Long Toss, rounded to 5 ft, no velocity, no climbing', () => {
    const t = computeOutputLongToss([lt(250), lt(235), lt(220)]);
    expect(t.target_distance).toBe(190); // 187.5 -> 190
    expect(t.target_velocity).toBeNull();
  });

  it('uses the best distance even if the last Build-up session was a step back', () => {
    expect(computeOutputLongToss([lt(235), lt(250)]).target_distance).toBe(190);
  });

  it('holds when the last Output Long Toss came in at RPE 7 or below', () => {
    expect(computeOutputLongToss([lt(190, 7), lt(250)]).target_distance).toBe(190);
  });

  it('shortens 5 ft when the last one was above RPE 7, and never lengthens', () => {
    expect(computeOutputLongToss([lt(190, 8), lt(250)]).target_distance).toBe(185);
    expect(computeOutputLongToss([lt(185, 6), lt(190, 8), lt(250)]).target_distance).toBe(185);
  });

  it('never goes below 60 ft', () => {
    expect(computeOutputLongToss([lt(60, 9), lt(80)]).target_distance).toBe(60);
  });

  it('returns null with no Long Toss history', () => {
    expect(computeOutputLongToss([])).toBeNull();
  });
});
