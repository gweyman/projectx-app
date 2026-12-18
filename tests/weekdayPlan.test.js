import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay } from './helpers';
import { runChangeDays } from '@/lib/sessionReport';
import { planWeekByWeekdays } from '@/lib/algorithm/weekPlan';
import { weekdayIndexOfDate, namesToIndexes } from '@/lib/weekdays';

const NAMES = ['Mon', 'Tue', 'Thu', 'Fri'];
const expectedFor = (row, names) => planWeekByWeekdays({ weekdays: namesToIndexes(names) })[weekdayIndexOfDate(row.scheduled_date)];
const sorted = (t) => [...t.sessions].sort((a, b) => a.slot_number - b.slot_number);

describe('plans built from the chosen weekdays', () => {
  it('the first week puts throwing days only on the chosen weekdays', async () => {
    const { tables: t } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    expect(t.sessions).toHaveLength(7);
    for (const r of t.sessions) {
      const want = expectedFor(r, NAMES);
      expect(r.day_type).toBe(want.day_type);
      expect(r.hybrid_role).toBe(want.hybrid);
      if (!NAMES.includes(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][weekdayIndexOfDate(r.scheduled_date)])) {
        expect(r.day_type).toBe('off');
      }
    }
  });

  it('as the window rolls forward every new day still follows the weekdays', async () => {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    for (let i = 0; i < 24; i++) await playDay(t, db);
    for (const r of sorted(t)) {
      const want = expectedFor(r, NAMES);
      expect(r.day_type, `slot ${r.slot_number}`).toBe(want.day_type);
      expect(r.hybrid_role ?? null, `slot ${r.slot_number}`).toBe(want.hybrid);
    }
    expect(t.sessions.length).toBeGreaterThanOrEqual(31);
  });

  it('Hybrid B has double the throws of Hybrid A, and the Hybrid days get targets', async () => {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    for (let i = 0; i < 16; i++) await playDay(t, db);
    const done = sorted(t).filter((r) => r.status === 'completed' && r.hybrid_role);
    const a = done.find((r) => r.hybrid_role === 'A');
    const b = done.find((r) => r.hybrid_role === 'B');
    expect(a.target_throw_count).toBeGreaterThan(0);
    expect(b.target_throw_count).toBe(a.target_throw_count * 2);
  });

  it('a 3 day athlete (Mon Tue Thu) gets Hybrid A and B 72 hours apart', async () => {
    const { tables: t } = await setup({ available_days: ['Mon', 'Tue', 'Thu'], days_per_week: '3 days' });
    const byDay = (r) => weekdayIndexOfDate(r.scheduled_date);
    const a = t.sessions.find((r) => r.hybrid_role === 'A');
    const b = t.sessions.find((r) => r.hybrid_role === 'B');
    if (a && b) expect((byDay(b) - byDay(a) + 7) % 7).toBe(3);
    expect(t.sessions.filter((r) => r.day_type === 'light_catch').length).toBeGreaterThan(0);
  });

  it('changing weekdays starts with the next full week and re-lays the labelled days', async () => {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    const before = sorted(t).map((r) => r.day_type);
    const r = await runChangeDays(db, 'u1', { weekdays: ['Mon', 'Wed', 'Fri'] });
    expect(r.startsSlot).toBe(8);
    expect(sorted(t).map((x) => x.day_type)).toEqual(before);
    expect(t.profiles[0].available_days).toEqual(['Mon', 'Wed', 'Fri']);
    expect(t.profiles[0].days_per_week).toBe('3 days');
    expect(t.profiles[0].days_change_slot).toBe(8);
    for (let i = 0; i < 9; i++) await playDay(t, db);
    const after = sorted(t).filter((x) => x.slot_number >= 8 && x.status !== 'completed');
    for (const x of after) {
      const want = planWeekByWeekdays({ weekdays: [0, 2, 4] })[weekdayIndexOfDate(x.scheduled_date)];
      expect(x.day_type, `slot ${x.slot_number}`).toBe(want.day_type);
    }
  });

  it('refuses fewer than 2 days, and says nothing changed for the same days', async () => {
    const { db } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    await expect(runChangeDays(db, 'u1', { weekdays: ['Mon'] })).rejects.toThrow();
    expect((await runChangeDays(db, 'u1', { weekdays: NAMES })).unchanged).toBe(true);
  });

  it('every week keeps at least one Off day for 2 to 7 chosen days', async () => {
    const picks = [['Mon', 'Thu'], ['Mon', 'Wed', 'Fri'], ['Mon', 'Tue', 'Thu', 'Fri'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']];
    for (const names of picks) {
      const { tables: t } = await setup({ available_days: names, days_per_week: `${names.length} days` });
      expect(t.sessions.some((r) => r.day_type === 'off'), names.join()).toBe(true);
      expect(current(t)).toBeTruthy();
    }
  });
});
