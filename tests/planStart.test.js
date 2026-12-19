import { describe, it, expect, vi, afterEach } from 'vitest';
import { generateInitialPlan } from '@/lib/planGenerator';

// Regression (2026-12-19): the setup route did not hand the plan builder the athlete's
// shutdown time or throwing days, so a 4-month shutdown athlete opened at 115 ft.
function fakeSupabase() {
  const out = { sessions: null };
  const chain = (rows) => ({ delete: () => ({ eq: async () => ({ error: null }) }), insert: async (r) => { out.sessions = r; return { error: null }; }, update: () => ({ eq: async () => ({ error: null }) }) });
  return { out, from: () => chain() };
}

describe('first plan for a long shutdown', () => {
  const profile = { days_per_week: '6 days', available_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], velocity: '92 mph', top_velocity_mph: 92, long_toss_max_ft: 300, shutdown: '4+ months', hybrid_graduated: false };
  for (const shutdown of ['3–4 weeks', '5–8 weeks', '2–3 months', '4+ months']) {
    it(`opens at 60 ft after ${shutdown}, whatever the max`, async () => {
      const sb = fakeSupabase();
      await generateInitialPlan(sb, 'u1', { ...profile, shutdown });
      const first = sb.out.sessions.filter((s) => s.target_distance != null);
      expect(first.length).toBeGreaterThan(0);
      for (const s of first) expect(Number(s.target_distance)).toBeLessThanOrEqual(60);
      expect(sb.out.sessions.every((s) => s.day_type !== 'long_toss')).toBe(true);
    });
  }
});

describe('same first day whenever the athlete signs up', () => {
  afterEach(() => vi.useRealTimers());
  const profile = { days_per_week: '4 days', available_days: ['Mon', 'Tue', 'Thu', 'Fri'], velocity: '85 mph', top_velocity_mph: 85, long_toss_max_ft: 250, shutdown: '1 week', hybrid_graduated: false };
  for (let day = 14; day <= 20; day++) {
    it(`sign-up on Dec ${day} starts on Hybrid A`, async () => {
      vi.useFakeTimers(); vi.setSystemTime(new Date(`2026-12-${day}T15:00:00`));
      const sb = fakeSupabase();
      await generateInitialPlan(sb, 'u1', profile);
      const first = sb.out.sessions[0];
      expect(first.slot_number).toBe(1);
      expect(first.hybrid_role).toBe('A');
      expect(sb.out.sessions.map((s) => s.day_type).slice(0, 3)).toEqual(['moderate', 'light_catch', 'off']);
    });
  }
});
