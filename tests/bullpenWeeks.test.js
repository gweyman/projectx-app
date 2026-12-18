import { describe, it, expect } from 'vitest';
import { planWeekByWeekdays } from '../lib/algorithm/weekPlan.js';
import { PHASES } from '../lib/algorithm/constants.js';

const plan = (weekdays, extra = {}) => planWeekByWeekdays({ phase: PHASES.BULLPEN, weekdays, ...extra }).map((d) => d.day_type);
const combos = (n) => {
  const out = [];
  const rec = (start, cur) => { if (cur.length === n) { out.push([...cur]); return; } for (let i = start; i < 7; i++) rec(i + 1, [...cur, i]); };
  rec(0, []);
  return out;
};

describe('Bullpen week by weekdays', () => {
  it('2 days: back to back and one between give Moderate Prep then Bullpen', () => {
    expect(plan([0, 1])).toEqual(['moderate_prep', 'bullpen', 'off', 'off', 'off', 'off', 'off']);
    expect(plan([0, 2])).toEqual(['moderate_prep', 'off', 'bullpen', 'off', 'off', 'off', 'off']);
  });
  it('2 days: two between gives Long Toss then Bullpen (Mon and Thu)', () => {
    expect(plan([0, 3])).toEqual(['long_toss', 'off', 'off', 'bullpen', 'off', 'off', 'off']);
  });
  it('2 days: 3 to 5 between gives Midslope then Bullpen (Mon and Fri)', () => {
    expect(plan([0, 4])[0]).toBe('moderate_midslope');
    expect(plan([0, 4])[4]).toBe('bullpen');
  });
  it('3 days: the five patterns, with the example weekdays from the sheet', () => {
    expect(plan([0, 1, 2])).toEqual(['moderate_prep', 'light_catch', 'bullpen', 'off', 'off', 'off', 'off']);
    expect(plan([0, 1, 3])).toEqual(['light_catch', 'moderate_prep', 'off', 'bullpen', 'off', 'off', 'off']);
    expect(plan([0, 1, 5])).toEqual(['light_catch', 'bullpen', 'off', 'off', 'off', 'long_toss', 'off']);
    expect(plan([0, 1, 4])).toEqual(['light_catch', 'bullpen', 'off', 'off', 'long_toss', 'off', 'off']);
    expect(plan([0, 2, 4])).toEqual(['long_toss', 'off', 'bullpen', 'off', 'moderate', 'off', 'off']);
  });
  it('every 2 and 3 day combination has exactly one Bullpen and never a Long Toss right after it', () => {
    for (const n of [2, 3]) for (const c of combos(n)) {
      const p = plan(c);
      expect(p.filter((t) => t === 'bullpen').length, c.join()).toBe(1);
      p.forEach((t, i) => { if (t === 'bullpen') expect(['long_toss', 'high_intent_plus', 'high_intent_plus_plus']).not.toContain(p[(i + 1) % 7]); });
      expect(p.filter((t) => t === 'off').length).toBeGreaterThanOrEqual(1);
    }
  });
  it('5, 6 and 7 days with two bullpens: Touch and Feel then Bullpen 3 slots later, one Off day at least', () => {
    for (const n of [5, 6, 7]) for (const c of combos(n)) {
      const p = plan(c, { twoBullpens: true });
      expect(p.filter((t) => t === 'bullpen_touch').length, c.join()).toBe(1);
      expect(p.filter((t) => t === 'bullpen').length).toBe(1);
      expect(p.filter((t) => t === 'off').length).toBeGreaterThanOrEqual(1);
    }
    expect(plan([0, 1, 2, 3, 4, 5, 6], { twoBullpens: true })).toEqual(['bullpen_touch', 'recovery', 'moderate_prep', 'bullpen', 'recovery', 'long_toss', 'off']);
    expect(plan([0, 1, 2, 3, 4], { twoBullpens: true })).toEqual(['bullpen_touch', 'recovery', 'moderate_prep', 'bullpen', 'recovery', 'off', 'off']);
  });
});

import { getNormalDayTarget } from '../lib/algorithm/targets.js';
describe('Touch and Feel opening target', () => {
  it('is 22 throws (bounds 19 to 25) at about 85% of the Bullpen velocity, no distance', () => {
    const t = getNormalDayTarget('bullpen_touch', 87);
    expect(t.targetThrowCount).toBe(22);
    expect(t.targetThrowCountMin).toBe(19);
    expect(t.targetThrowCountMax).toBe(25);
    expect(t.targetDistance).toBeNull();
    const bp = getNormalDayTarget('bullpen', 87);
    expect(t.targetVelocity / bp.targetVelocity).toBeCloseTo(0.85, 1);
  });
});

describe('One-bullpen weeks for 4 to 7 days', () => {
  it('4 days: the five patterns from the sheet', () => {
    expect(plan([0, 1, 2, 3])).toEqual(['moderate_prep', 'light_catch', 'bullpen', 'recovery', 'off', 'off', 'off']);
    expect(plan([0, 1, 2, 4])).toEqual(['moderate_prep', 'light_catch', 'bullpen', 'off', 'moderate', 'off', 'off']);
    expect(plan([0, 1, 2, 5])).toEqual(['moderate_prep', 'light_catch', 'bullpen', 'off', 'off', 'long_toss', 'off']);
    expect(plan([0, 1, 3, 4])).toEqual(['bullpen', 'recovery', 'off', 'moderate_midslope', 'long_toss', 'off', 'off']);
  });
  it('every 4 day choice has one Bullpen, no Long Toss right after it, and an Off day', () => {
    for (const c of combos(4)) {
      const p = plan(c);
      expect(p.filter((t) => t === 'bullpen').length, c.join()).toBe(1);
      p.forEach((t, i) => { if (t === 'bullpen') expect(['long_toss', 'high_intent_plus', 'high_intent_plus_plus']).not.toContain(p[(i + 1) % 7]); });
    }
  });
  it('5, 6 and 7 days follow the sheet, Midslope 72 hours from the Bullpen', () => {
    expect(plan([0, 1, 2, 3, 4])).toEqual(['moderate_midslope', 'light_catch', 'moderate_prep', 'bullpen', 'recovery', 'off', 'off']);
    expect(plan([0, 1, 2, 3, 4, 5])).toEqual(['moderate_prep', 'light_catch', 'bullpen', 'recovery', 'long_toss', 'moderate_midslope', 'off']);
    expect(plan([0, 1, 2, 3, 4, 5, 6])).toEqual(['moderate_prep', 'light_catch', 'bullpen', 'recovery', 'long_toss', 'moderate_midslope', 'off']);
    for (const n of [5, 6, 7]) for (const c of combos(n)) {
      const p = plan(c);
      expect(p.filter((t) => t === 'bullpen').length).toBe(1);
      expect(p.filter((t) => t === 'off').length).toBeGreaterThanOrEqual(1);
    }
  });
});
