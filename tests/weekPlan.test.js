import { describe, it, expect } from 'vitest';
import { planWeekByWeekdays, orderedThrowDays, cleanWeekdays } from '@/lib/algorithm/weekPlan';
import { PHASES } from '@/lib/algorithm';

const MON = 0, TUE = 1, WED = 2, THU = 3, FRI = 4, SAT = 5, SUN = 6;
const names = (w) => w.map((d) => (d.hybrid ? `hybrid_${d.hybrid.toLowerCase()}` : d.day_type));

// every choice of n weekdays
function combos(n) {
  const out = [];
  const go = (start, cur) => {
    if (cur.length === n) { out.push([...cur]); return; }
    for (let i = start; i < 7; i++) go(i + 1, [...cur, i]);
  };
  go(0, []);
  return out;
}
const HEAVY = new Set(['long_toss', 'high_intent_plus', 'high_intent_plus_plus', 'bullpen']);

describe('week plan from chosen weekdays', () => {
  it('cleans and orders weekdays; the plan starts after the longest rest', () => {
    expect(cleanWeekdays([3, 0, 0, 9, 'x'])).toEqual([0, 3]);
    expect(orderedThrowDays([MON, TUE, THU, FRI])).toEqual([MON, TUE, THU, FRI]);
    expect(orderedThrowDays([MON, TUE, SAT])).toEqual([SAT, MON, TUE]);
  });

  it('Off on every day that was not chosen', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      for (const days of combos(n)) {
        for (const phase of [PHASES.BUILDUP, PHASES.OUTPUT]) {
          const w = planWeekByWeekdays({ phase, weekdays: days });
          w.forEach((d, i) => { if (!days.includes(i)) expect(d.day_type).toBe('off'); });
        }
      }
    }
  });

  it('every week keeps at least one Off day', () => {
    for (let n = 2; n <= 7; n++) {
      for (const days of combos(n)) {
        for (const phase of [PHASES.BUILDUP, PHASES.OUTPUT]) {
          for (const graduated of [false, true]) {
            const w = planWeekByWeekdays({ phase, weekdays: days, graduated });
            expect(w.some((d) => d.day_type === 'off')).toBe(true);
          }
        }
      }
    }
  });

  it('4 day Mon Tue Thu Fri matches the sheet: Hybrid A, Light Catch, Off, Light Catch, Hybrid B', () => {
    const w = planWeekByWeekdays({ weekdays: [MON, TUE, THU, FRI] });
    expect(names(w)).toEqual(['hybrid_a', 'light_catch', 'off', 'light_catch', 'hybrid_b', 'off', 'off']);
  });

  it('5 day Mon to Fri matches the sheet', () => {
    expect(names(planWeekByWeekdays({ weekdays: [MON, TUE, WED, THU, FRI] }))).toEqual(
      ['hybrid_a', 'light_catch', 'moderate_prep', 'light_catch', 'hybrid_b', 'off', 'off']);
  });

  it('after graduating, Hybrid A is Moderate and Hybrid B is Long Toss', () => {
    const w = planWeekByWeekdays({ weekdays: [MON, TUE, THU, FRI], graduated: true });
    expect(names(w)).toEqual(['moderate', 'light_catch', 'off', 'light_catch', 'long_toss', 'off', 'off']);
  });

  it('2 day week: Hybrid C plus Light Catch, and Hybrid C becomes Long Toss', () => {
    expect(names(planWeekByWeekdays({ weekdays: [MON, THU] }))).toEqual(['hybrid_c', 'off', 'off', 'light_catch', 'off', 'off', 'off']);
    expect(names(planWeekByWeekdays({ weekdays: [MON, THU], graduated: true }))[0]).toBe('long_toss');
  });

  it('3 day: Hybrid A and B go on the two days 72 hours apart, light day next to one (Mon Tue Thu)', () => {
    expect(names(planWeekByWeekdays({ weekdays: [MON, TUE, THU] }))).toEqual(['hybrid_a', 'light_catch', 'off', 'hybrid_b', 'off', 'off', 'off']);
  });

  it('3 day: every choice has one A, one B and one light day, A and B 48 to 96 hours apart', () => {
    for (const days of combos(3)) {
      const w = planWeekByWeekdays({ weekdays: days });
      const a = w.findIndex((d) => d.hybrid === 'A');
      const b = w.findIndex((d) => d.hybrid === 'B');
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(w.filter((d) => d.day_type === 'light_catch')).toHaveLength(1);
      const gap = (b - a + 7) % 7;
      expect([2, 3, 4]).toContain(gap);
    }
  });

  it('Output 4 day has one High Intent++ day; 6 day has both', () => {
    const four = planWeekByWeekdays({ phase: PHASES.OUTPUT, weekdays: [MON, TUE, THU, FRI] });
    expect(names(four)).toEqual(['long_toss', 'light_catch', 'off', 'light_catch', 'high_intent_plus_plus', 'off', 'off']);
    const six = planWeekByWeekdays({ phase: PHASES.OUTPUT, weekdays: [MON, TUE, WED, THU, FRI, SAT] });
    expect(names(six).filter((d) => d.startsWith('high_intent'))).toEqual(['high_intent_plus', 'high_intent_plus_plus']);
  });

  it('a heavy day is never followed by a Moderate day, in Build-up 4 to 7 days', () => {
    for (let n = 4; n <= 7; n++) {
      for (const days of combos(n)) {
        const w = planWeekByWeekdays({ weekdays: days, graduated: true });
        for (let i = 0; i < 7; i++) {
          if (HEAVY.has(w[i].day_type)) {
            expect(w[(i + 1) % 7].day_type).not.toBe('moderate');
          }
        }
      }
    }
  });
});
