import { describe, it, expect } from 'vitest';
import { getWeekSequence, PHASES, DAY_TYPES, checkNeverDos } from '@/lib/algorithm';

const out = (n) => getWeekSequence(PHASES.OUTPUT, n);
const count = (seq, t) => seq.filter((d) => d === t).length;

describe('Output weeks by number of throwing days', () => {
  it('4 and 5 day weeks have one High Intent day, and it is ++', () => {
    for (const n of [4, 5]) {
      expect(count(out(n), DAY_TYPES.HIGH_INTENT_PLUS)).toBe(0);
      expect(count(out(n), DAY_TYPES.HIGH_INTENT_PLUS_PLUS)).toBe(1);
      expect(out(n)).toHaveLength(n);
    }
  });

  it('4 and 5 day weeks open with an easy Long Toss, not a Moderate', () => {
    expect(out(4)[0]).toBe(DAY_TYPES.LONG_TOSS);
    expect(out(5)[0]).toBe(DAY_TYPES.LONG_TOSS);
    expect(out(5)[2]).toBe(DAY_TYPES.MODERATE_PREP);
  });

  it('6 and 7 day weeks have both High Intent days, + first', () => {
    for (const n of [6, 7]) {
      expect(out(n)[0]).toBe(DAY_TYPES.HIGH_INTENT_PLUS);
      expect(count(out(n), DAY_TYPES.HIGH_INTENT_PLUS_PLUS)).toBe(1);
    }
    expect(out(6)).toEqual(['high_intent_plus', 'recovery', 'moderate_prep', 'light_catch', 'high_intent_plus_plus', 'recovery']);
    expect(out(7)[6]).toBe(DAY_TYPES.OFF);
  });

  it('no week puts two High Intent days back to back', () => {
    for (const n of [4, 5, 6, 7]) {
      const seq = out(n);
      for (let i = 1; i < seq.length; i++) {
        const hi = (d) => d === DAY_TYPES.HIGH_INTENT_PLUS || d === DAY_TYPES.HIGH_INTENT_PLUS_PLUS;
        expect(hi(seq[i]) && hi(seq[i - 1])).toBe(false);
      }
    }
  });
});
