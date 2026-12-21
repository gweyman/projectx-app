import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay } from './helpers';
import { runChangeDays } from '@/lib/sessionReport';
import { plannedForSlot, SLOT_DAYS } from '@/lib/planGenerator';
import { planWeekByWeekdays } from '@/lib/algorithm/weekPlan';

// The program runs in slots (CEO, 2026-12-19). Slot n is place (n - 1) % 7 of its week,
// whatever calendar day it falls on.
const sorted = (t) => [...t.sessions].sort((a, b) => a.slot_number - b.slot_number);
const DAYS = ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days'];

describe('plans are built in slots, not weekdays', () => {
  it('every day count starts on Hybrid A (Hybrid C for 2 days) in slot 1, whatever the sign-up date', async () => {
    for (const d of DAYS) {
      for (const start of ['2027-06-19', '2027-06-20', '2027-06-23', '2027-07-02']) {
        const { tables: t } = await setup({ days_per_week: d, plan_start_date: start });
        const first = sorted(t)[0];
        expect(first.slot_number, d).toBe(1);
        expect(first.scheduled_date).toBe(start);
        expect(first.hybrid_role, d).toBe(d === '2 days' ? 'C' : 'A');
        expect(sorted(t).map((r) => r.day_type), `${d} ${start}`).toEqual(sorted(await (async () => (await setup({ days_per_week: d })).tables)()).map((r) => r.day_type));
      }
    }
  });

  it('the week matches the CEO sheet for each day count', async () => {
    const want = {
      '2 days': ['moderate', 'off', 'off', 'light_catch', 'off', 'off', 'off'],
      '3 days': ['moderate', 'light_catch', 'off', 'moderate', 'off', 'off', 'off'],
      '4 days': ['moderate', 'light_catch', 'off', 'light_catch', 'moderate', 'off', 'off'],
      '5 days': ['moderate', 'light_catch', 'moderate_prep', 'light_catch', 'moderate', 'off', 'off'],
      '6 days': ['moderate', 'light_catch', 'moderate_prep', 'light_catch', 'moderate', 'recovery', 'off'],
      '7 days': ['moderate', 'light_catch', 'moderate_prep', 'recovery', 'moderate', 'recovery', 'off'],
    };
    for (const d of DAYS) {
      const { tables: t } = await setup({ days_per_week: d });
      expect(sorted(t).map((r) => r.day_type), d).toEqual(want[d]);
    }
  });

  it('as the window rolls forward every new slot follows its place in the week (Hybrid days, then graduated days)', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days' });
    for (let i = 0; i < 24; i++) await playDay(t, db);
    const early = (r) => { const p = plannedForSlot({ days_per_week: '4 days' }, r.slot_number); return r.day_type === p.day_type && (r.hybrid_role ?? null) === p.hybrid; };
    const late = (r) => { const p = plannedForSlot({ days_per_week: '4 days', hybrid_graduated: true }, r.slot_number); return r.day_type === p.day_type && (r.hybrid_role ?? null) === p.hybrid; };
    let graduatedFrom = null;
    for (const r of sorted(t)) {
      expect(early(r) || late(r), `slot ${r.slot_number}`).toBe(true);
      if (!early(r) && graduatedFrom == null) graduatedFrom = r.slot_number;
      if (graduatedFrom != null && r.slot_number >= graduatedFrom) expect(late(r), `slot ${r.slot_number}`).toBe(true);
    }
    expect(t.sessions.length).toBeGreaterThanOrEqual(31);
  });

  it('dates are only labels: one slot per day from the first day', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days', plan_start_date: '2026-12-23' });
    for (let i = 0; i < 10; i++) await playDay(t, db);
    const rows = sorted(t);
    rows.forEach((r, i) => expect(r.scheduled_date).toBe(new Date(Date.UTC(2026, 11, 23 + i)).toISOString().slice(0, 10)));
  });

  it('Hybrid B has double the throws of Hybrid A, and the Hybrid days get targets', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days' });
    for (let i = 0; i < 16; i++) await playDay(t, db);
    const done = sorted(t).filter((r) => r.status === 'completed' && r.hybrid_role);
    const a = done.find((r) => r.hybrid_role === 'A');
    const b = done.find((r) => r.hybrid_role === 'B');
    expect(a.target_throw_count).toBeGreaterThan(0);
    expect(b.target_throw_count).toBe(a.target_throw_count * 2);
  });

  it('the 3 day week puts Hybrid A and Hybrid B 72 hours apart', async () => {
    const { tables: t } = await setup({ days_per_week: '3 days' });
    const a = t.sessions.find((r) => r.hybrid_role === 'A');
    const b = t.sessions.find((r) => r.hybrid_role === 'B');
    expect(b.slot_number - a.slot_number).toBe(3);
  });

  it('changing days starts with the next full week and re-lays the labelled days', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days' });
    const before = sorted(t).map((r) => r.day_type);
    const r = await runChangeDays(db, 'u1', { daysPerWeek: '3 days' });
    expect(r.startsSlot).toBe(8);
    expect(sorted(t).map((x) => x.day_type)).toEqual(before);
    expect(t.profiles[0].days_per_week).toBe('3 days');
    expect(t.profiles[0].days_change_slot).toBe(8);
    for (let i = 0; i < 9; i++) await playDay(t, db);
    const week2 = sorted(t).filter((x) => x.slot_number >= 8 && x.slot_number <= 14);
    expect(week2.map((x) => x.day_type)).toEqual(['moderate', 'light_catch', 'off', 'moderate', 'off', 'off', 'off']);
  });

  it('the plans for every day count keep at least one Off day', () => {
    for (const n of [2, 3, 4, 5, 6, 7]) {
      for (const graduated of [false, true]) {
        const w = planWeekByWeekdays({ weekdays: SLOT_DAYS[n], graduated });
        expect(w.some((d) => d.day_type === 'off'), `${n} ${graduated}`).toBe(true);
        expect(w.filter((d) => d.day_type !== 'off').length).toBeGreaterThanOrEqual(n - 1);
      }
    }
  });

  it('Hybrid graduation: after the Hybrid days pass at 120 ft the plan switches for good', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days' });
    for (let i = 0; i < 40 && !t.profiles[0].hybrid_graduated; i++) await playDay(t, db);
    expect(t.profiles[0].hybrid_graduated).toBe(true);
    for (let i = 0; i < 12; i++) await playDay(t, db);
    const after = sorted(t).filter((r) => r.slot_number > current(t).slot_number - 5);
    expect(after.some((r) => r.hybrid_role)).toBe(false);
  });
});
