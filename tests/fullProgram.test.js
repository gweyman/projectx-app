import { describe, it, expect } from 'vitest';
import { setup, current, playDay } from './helpers';
import { PHASES } from '@/lib/algorithm';

// Whole program, start to finish, for every day count: Build-up -> Output -> Bullpen.
const HEAVY = ['long_toss', 'bullpen', 'high_intent_plus', 'high_intent_plus_plus'];

describe('the whole program runs through every phase', () => {
  for (const d of ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days']) {
    it(`${d}: Build-up, Output, then Bullpen, with sensible weeks`, async () => {
      const { tables: t, db } = await setup({ days_per_week: d, hybrid_graduated: true, long_toss_max_ft: 135, top_velocity_mph: 70 });
      const phases = [];
      const problems = [];
      for (let i = 0; i < 260 && !(t.profiles[0].phase === PHASES.BULLPEN && t.profiles[0].current_slot_number > (t.profiles[0].phase_start_slot ?? 1) + 21); i++) {
        await playDay(t, db, { rpe: 8, sore: 2 });
        const p = t.profiles[0];
        if (phases.at(-1) !== p.phase) phases.push(p.phase);
        const rows = t.sessions.filter((x) => x.slot_number >= p.current_slot_number && x.status !== 'completed').sort((a, b) => a.slot_number - b.slot_number);
        for (let k = 0; k + 1 < rows.length; k++) {
          const a = rows[k], b = rows[k + 1];
          if (b.slot_number !== a.slot_number + 1) continue;
          if (a.day_type === 'bullpen' && (b.day_type === 'bullpen' || b.day_type === 'long_toss' || b.day_type.startsWith('high_intent'))) problems.push(`slot ${a.slot_number}: ${a.day_type} then ${b.day_type}`);
        }
        if (rows.length >= 7 && !rows.slice(0, 7).some((x) => x.day_type === 'off' || x.day_type === 'deload')) problems.push(`slot ${p.current_slot_number}: no off day`);
        for (const r of rows) if (r.status === 'confirmed' && r.day_type === 'bullpen' && r.target_throw_count == null) problems.push(`slot ${r.slot_number}: bullpen has no targets`);
      }
      expect(phases).toEqual([PHASES.BUILDUP, PHASES.OUTPUT, PHASES.BULLPEN]);
      expect([...new Set(problems)]).toEqual([]);
      const bp = t.sessions.filter((x) => x.day_type === 'bullpen');
      expect(bp.length, d).toBeGreaterThan(0);
      const out = t.sessions.filter((x) => x.day_type.startsWith('high_intent') && x.status === 'completed');
      expect(out.length, d).toBeGreaterThan(0);
    });
  }

  it('High Intent++ climbs in distance as well as velocity, so athletes with no radar gun still progress', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days', hybrid_graduated: true, long_toss_max_ft: 135, top_velocity_mph: 70 });
    for (let i = 0; i < 200 && t.profiles[0].phase !== PHASES.BULLPEN; i++) await playDay(t, db, { rpe: 8, sore: 2 });
    const hi = t.sessions.filter((x) => x.day_type === 'high_intent_plus_plus' && x.target_distance != null).map((x) => Number(x.target_distance));
    expect(hi.length).toBeGreaterThan(1);
    expect(hi.at(-1)).toBeGreaterThanOrEqual(hi[0]);
  });
});
