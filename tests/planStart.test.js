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

describe('first day is whatever the athlete picks', () => {
  afterEach(() => vi.useRealTimers());
  const base = { velocity: '85 mph', top_velocity_mph: 85, long_toss_max_ft: 250, shutdown: '1 week', hybrid_graduated: false };
  const weeks = {
    '2 days': ['Mon', 'Thu'], '3 days': ['Mon', 'Wed', 'Fri'], '4 days': ['Mon', 'Tue', 'Thu', 'Fri'],
    '5 days': ['Mon', 'Tue', 'Wed', 'Fri', 'Sat'], '6 days': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], '7 days': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  };
  for (const [label, days] of Object.entries(weeks)) {
    for (let day = 19; day <= 25; day++) {
      it(`${label}: start Dec ${day} is slot 1 = Hybrid ${label === '2 days' ? 'C' : 'A'}`, async () => {
        vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-19T15:00:00'));
        const sb = fakeSupabase();
        await generateInitialPlan(sb, 'u1', { ...base, days_per_week: label, available_days: days, plan_start_date: `2026-12-${day}` });
        const rows = sb.out.sessions;
        expect(rows[0].slot_number).toBe(1);
        expect(rows[0].scheduled_date).toBe(`2026-12-${day}`);
        expect(rows[0].hybrid_role).toBe(label === '2 days' ? 'C' : 'A');
        // spacing: a Hybrid B day never follows another Hybrid day the next day
        rows.forEach((r, i) => { if (r.hybrid_role === 'B' && rows[i - 1]) expect(['moderate', 'recovery', 'light_catch', 'off', 'moderate_prep']).toContain(rows[i - 1].day_type); });
      });
    }
  }
});

import { setup, current, slot, playDay } from './helpers';

describe('long shutdown, later days', () => {
  it('Moderate Prep and Light Catch open at 60 ft after a 4 month shutdown', async () => {
    const { tables: t, db } = await setup({ days_per_week: '5 days', velocity: '92 mph', top_velocity_mph: 92, shutdown: '4+ months' });
    for (let i = 0; i < 12; i++) await playDay(t, db);
    const throwsAt = t.sessions.filter((r) => ['moderate_prep', 'light_catch', 'recovery'].includes(r.day_type) && r.target_distance != null);
    expect(throwsAt.length).toBeGreaterThan(0);
    for (const r of throwsAt) expect(Number(r.target_distance), `slot ${r.slot_number}`).toBeLessThanOrEqual(60);
  });

  it('a Deload week leaves no Hybrid role on its rows', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days' });
    await playDay(t, db, { pain: true });
    for (let i = 0; i < 8; i++) await playDay(t, db);
    for (const r of t.sessions.filter((x) => x.day_type === 'deload' || (x.slot_number > 1 && x.slot_number < 9 && x.day_type === 'off'))) expect(r.hybrid_role ?? null, `slot ${r.slot_number}`).toBeNull();
  });
});
