import { describe, it, expect } from 'vitest';
import { setup, playDay, current, slot, U } from './helpers.js';
import { runMarkUnavailable } from '@/lib/sessionReport';

const run = async (days, shutdown) => {
  const { tables, db } = await setup({ velocity: '85–89 mph', days_per_week: days, shutdown });
  const seen = [];
  for (let i = 0; i < 24; i++) {
    const s = current(tables);
    if (!s) break;
    seen.push({ n: s.slot_number, t: s.day_type, h: s.hybrid_role, c: s.target_throw_count, d: s.target_distance, min: s.target_throw_count_min });
    await playDay(tables, db, { rpe: 5 });
  }
  return { tables, seen };
};

describe('re-entry weeks after a long shutdown', () => {
  it('3 or more weeks off: catch on slots 1, 3, 5 for two weeks, then Hybrid A', async () => {
    for (const days of ['3 days', '4 days', '5 days', '7 days']) {
      const { seen, tables } = await run(days, '4+ months');
      const types = seen.slice(0, 14).map((x) => x.t);
      expect(types, days).toEqual(['light_catch', 'off', 'light_catch', 'off', 'light_catch', 'off', 'off', 'light_catch', 'off', 'light_catch', 'off', 'light_catch', 'off', 'off']);
      for (const x of seen.slice(0, 14).filter((x) => x.t === 'light_catch')) expect([x.c, x.d, x.min]).toEqual([20, 60, 20]);
      expect(seen[14].t).toBe('moderate');
      expect(seen[14].h).toBe('A');
      expect(seen[14].d).toBe(60);
      expect(seen[14].c).toBe(20);
      // the Build-up week count starts when Hybrid A does
      expect(tables.profiles[0].reentry_until_slot).toBe(14);
    }
  });
  it('3 to 4 weeks off: one week of catch, then Hybrid A on slot 8', async () => {
    const { seen, tables } = await run('4 days', '3–4 weeks');
    expect(seen.slice(0, 7).map((x) => x.t)).toEqual(['light_catch', 'off', 'light_catch', 'off', 'light_catch', 'off', 'off']);
    expect(seen[7].t).toBe('moderate');
    expect(seen[7].h).toBe('A');
    expect(tables.profiles[0].reentry_until_slot).toBe(7);
    expect(tables.profiles[0].phase_start_slot).toBe(8);
  });
  it('2 days a week: the same, on the first two throwing slots', async () => {
    const { seen } = await run('2 days', '5–8 weeks');
    expect(seen.slice(0, 14).map((x) => x.t)).toEqual(['light_catch', 'off', 'light_catch', 'off', 'off', 'off', 'off', 'light_catch', 'off', 'light_catch', 'off', 'off', 'off', 'off']);
    expect(seen[14].t).toBe('moderate');
  });
  it('a short shutdown or none does not get re-entry weeks', async () => {
    for (const shutdown of ['Still throwing / not shut down', '1 week', '2 weeks']) {
      const { seen } = await run('4 days', shutdown);
      expect(seen[0].t).toBe('moderate');
      expect(seen[0].h).toBe('A');
    }
  });
  it('Build-up week 1 starts with Hybrid A (slot 15), so week 2 starts at slot 22', async () => {
    const { tables } = await run('4 days', '2–3 months');
    expect(tables.profiles[0].phase_start_slot).toBe(15);
    expect(tables.profiles[0].week_in_phase).toBe(2); // 24 slots played: slot 21 closed Build-up week 1
  });
  it('a skipped catch day is moved past and the next catch day is not trimmed', async () => {
    const { tables, db } = await setup({ velocity: '85–89 mph', days_per_week: '4 days', shutdown: '4+ months' });
    await runMarkUnavailable(db, U, { sessionId: current(tables).id });
    await playDay(tables, db, {});
    expect(slot(tables, 3).target_throw_count).toBe(20);
    expect(slot(tables, 3).target_distance).toBe(60);
  });
});
