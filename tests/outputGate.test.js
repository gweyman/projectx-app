import { describe, it, expect } from 'vitest';
import { checkOutputGate } from '@/lib/algorithm/outputGate';

const lt = (rpe, dist, soreness = 2) => ({ rpe, soreness, actual_distance: dist, actual_velocity: 85 });

describe('Output gate', () => {
  it('stays closed with fewer than 4 high-RPE Long Tosses', () => {
    const r = checkOutputGate({ longTosses: [lt(8, 190), lt(8, 200), lt(9, 210)], referenceDistance: 200 });
    expect(r.open).toBe(false);
    expect(r.reason).toBe('needs_more_high_rpe_long_tosses');
  });
  it('reaching the reference early does not open the gate', () => {
    const r = checkOutputGate({ longTosses: [lt(6, 200), lt(7, 205)], referenceDistance: 200 });
    expect(r.open).toBe(false);
    expect(r.referenceMet).toBe(true);
  });
  it('4 high-RPE tosses but below 95% of reference stays closed', () => {
    const r = checkOutputGate({ longTosses: [lt(8, 150), lt(8, 160), lt(9, 170), lt(8, 180)], referenceDistance: 250 });
    expect(r.open).toBe(false);
    expect(r.reason).toBe('below_reference');
  });
  it('4 high-RPE tosses and 95% of reference opens the gate', () => {
    const r = checkOutputGate({ longTosses: [lt(8, 150), lt(8, 200), lt(9, 230), lt(8, 240)], referenceDistance: 250 });
    expect(r.open).toBe(true);
  });
  it('a sore Long Toss does not count toward the 4', () => {
    const r = checkOutputGate({ longTosses: [lt(8, 240), lt(8, 240), lt(8, 240), lt(9, 240, 5)], referenceDistance: 250 });
    expect(r.highRpeCount).toBe(3);
    expect(r.open).toBe(false);
  });
  it('without a reference, the RPE count alone decides', () => {
    const r = checkOutputGate({ longTosses: [lt(8, 150), lt(8, 150), lt(8, 150), lt(8, 150)] });
    expect(r.open).toBe(true);
    expect(r.reason).toBe('rpe_count_met_no_reference');
  });
  it('velocity reference is used when there is no distance reference', () => {
    const low = checkOutputGate({ longTosses: Array(4).fill(lt(8, 150)), referenceVelocity: 95 }); // best 85 < 90.25
    expect(low.open).toBe(false);
  });
});
