import { describe, it, expect } from 'vitest';
import { setup, playDay } from './helpers';
import { PHASES } from '@/lib/algorithm';

// In Bullpen nothing climbs: every day type settles on a fixed target and stays there.
describe('Bullpen weeks settle and stay the same', () => {
  for (const d of ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days']) {
    it(d, async () => {
      const { tables: t, db } = await setup({ days_per_week: d, hybrid_graduated: true, long_toss_max_ft: 135, top_velocity_mph: 70 });
      for (let i = 0; i < 260 && t.profiles[0].phase !== PHASES.BULLPEN; i++) await playDay(t, db, { rpe: 8, sore: 2 });
      expect(t.profiles[0].phase).toBe(PHASES.BULLPEN);
      const start = t.profiles[0].phase_start_slot;
      for (let i = 0; i < 70; i++) await playDay(t, db, { rpe: 7, sore: 2 });
      const by = {};
      for (const r of t.sessions.filter((x) => x.slot_number >= start && x.status === 'completed' && x.target_throw_count != null)) {
        (by[r.day_type] ??= []).push(`${r.target_throw_count}/${r.target_distance}/${r.target_velocity}`);
      }
      const out = [];
      for (const [k, v] of Object.entries(by)) {
        if (k === 'deload' || k === 'recovery') continue;
        // after the first two of a kind, the numbers must not change
        const tail = v.slice(2);
        if (new Set(tail).size > 1) out.push(`${k}: ${v.join(' | ')}`);
      }
      expect(out).toEqual([]);
      expect((by.bullpen ?? []).length).toBeGreaterThan(3);
    });
  }
});
