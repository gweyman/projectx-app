import { describe, it, expect } from 'vitest';
import { plannedForSlot } from '@/lib/planGenerator';
import { PHASES } from '@/lib/algorithm';

const HEAVY = new Set(['long_toss', 'high_intent_plus', 'high_intent_plus_plus', 'bullpen']);
const isHeavy = (p) => HEAVY.has(p.day_type) || p.hybrid === 'B' || p.hybrid === 'C';
const isMod = (p) => (p.day_type === 'moderate' && !p.hybrid) || p.hybrid === 'A';
const cases = [[PHASES.BUILDUP, false], [PHASES.BUILDUP, true], [PHASES.OUTPUT, false], [PHASES.BULLPEN, false]];

describe('every phase, every day count, any starting slot', () => {
  it('keeps the spacing rules, one Off day, and the same week every week', () => {
    const bad = [];
    for (const [phase, graduated] of cases) {
      for (const n of [2, 3, 4, 5, 6, 7]) {
        for (const origin of [1, 2, 5, 9, 12, 20]) {
          const prof = { days_per_week: `${n} days`, hybrid_graduated: graduated, phase_start_slot: origin };
          const seq = [];
          for (let s = origin; s < origin + 21; s++) seq.push(plannedForSlot(prof, s, phase));
          const tag = `${phase}${graduated ? '+grad' : ''} ${n}d origin ${origin}`;
          // the same every week
          for (let i = 0; i < 7; i++) if (seq[i].day_type !== seq[i + 7].day_type) bad.push(`${tag}: weeks differ`);
          if (!seq.slice(0, 7).some((p) => p.day_type === 'off')) bad.push(`${tag}: no Off day`);
          if (seq[0].day_type === 'off') bad.push(`${tag}: first day is Off`);
          for (let i = 1; i < 21; i++) {
            if (isHeavy(seq[i - 1]) && isHeavy(seq[i])) bad.push(`${tag}: heavy then heavy at ${i}`);
            if (isHeavy(seq[i - 1]) && isMod(seq[i])) bad.push(`${tag}: moderate right after heavy at ${i}`);
          }
          const throwing = seq.slice(0, 7).filter((p) => p.day_type !== 'off').length;
          if (throwing !== n && throwing !== n - 1) bad.push(`${tag}: ${throwing} throwing days`);
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });
});
