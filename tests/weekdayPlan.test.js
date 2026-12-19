import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay } from './helpers';
import { runChangeDays } from '@/lib/sessionReport';
import { plannedForDate } from '@/lib/planGenerator';
import { planWeekByWeekdays } from '@/lib/algorithm/weekPlan';
import { weekdayIndexOfDate, namesToIndexes } from '@/lib/weekdays';

const NAMES = ['Mon', 'Tue', 'Thu', 'Fri'];
// The week is turned so the athlete's first day (slot 1) is Hybrid A. START is that first day.
let START = null;
const expectedFor = (row, names, graduated = false) => plannedForDate({ available_days: names, plan_start_date: START, hybrid_graduated: graduated }, row.scheduled_date);
const sorted = (t) => [...t.sessions].sort((a, b) => a.slot_number - b.slot_number);

describe('plans built from the chosen weekdays', () => {
  it('the first week puts throwing days only on the chosen weekdays', async () => {
    const { tables: t } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    expect(t.sessions).toHaveLength(7);
    START = sorted(t)[0].scheduled_date;
    expect(sorted(t)[0].hybrid_role).toBe('A');
    for (const r of t.sessions) {
      const want = expectedFor(r, NAMES);
      expect(r.day_type).toBe(want.day_type);
      expect(r.hybrid_role).toBe(want.hybrid);
    }
  });

  it('as the window rolls forward every new day still follows the weekdays (Hybrid days, then graduated days)', async () => {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    START = sorted(t)[0].scheduled_date;
    for (let i = 0; i < 24; i++) await playDay(t, db);
    const rows = sorted(t);
    const early = (r) => r.day_type === expectedFor(r, NAMES).day_type && (r.hybrid_role ?? null) === expectedFor(r, NAMES).hybrid;
    const late = (r) => r.day_type === expectedFor(r, NAMES, true).day_type && (r.hybrid_role ?? null) === expectedFor(r, NAMES, true).hybrid;
    // Every day matches one plan, and once a day only matches the graduated plan nothing goes back.
    let graduatedFrom = null;
    for (const r of rows) {
      expect(early(r) || late(r), `slot ${r.slot_number}`).toBe(true);
      if (!early(r) && graduatedFrom == null) graduatedFrom = r.slot_number;
      if (graduatedFrom != null && r.slot_number >= graduatedFrom) expect(late(r), `slot ${r.slot_number}`).toBe(true);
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
      const plain = planWeekByWeekdays({ weekdays: [0, 2, 4] })[weekdayIndexOfDate(x.scheduled_date)];
      const grad = planWeekByWeekdays({ weekdays: [0, 2, 4], graduated: true })[weekdayIndexOfDate(x.scheduled_date)];
      expect([plain.day_type, grad.day_type], `slot ${x.slot_number}`).toContain(x.day_type);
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

  it('Hybrid graduation: after the Hybrid days pass at 120 ft the plan switches for good', async () => {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days' });
    for (let i = 0; i < 40 && !t.profiles[0].hybrid_graduated; i++) await playDay(t, db);
    expect(t.profiles[0].hybrid_graduated).toBe(true);
    const grad = t.sessions.filter((r) => r.hybrid_role).filter((r) => r.status === 'completed');
    // both Hybrid A and Hybrid B had to pass at 120 ft first
    for (const role of ['A', 'B']) {
      expect(grad.some((r) => r.hybrid_role === role && Number(r.target_distance) >= 120), role).toBe(true);
    }
    for (let i = 0; i < 14; i++) await playDay(t, db);
    const later = sorted(t).filter((r) => r.status === 'completed' || r.status === 'confirmed').slice(-8);
    const projected = sorted(t).filter((r) => r.status === 'projected');
    // no Hybrid label on a projected day, and the Long Toss / Moderate days have real targets
    for (const r of projected) expect(r.hybrid_role ?? null).toBeNull();
    const lt = later.find((r) => r.day_type === 'long_toss');
    const mod = later.find((r) => r.day_type === 'moderate');
    if (lt) { expect(lt.hybrid_role ?? null).toBeNull(); expect(lt.target_distance).toBeGreaterThanOrEqual(135); }
    if (mod) { expect(mod.hybrid_role ?? null).toBeNull(); expect(mod.target_throw_count).toBe(25); }
    expect(t.profiles[0].hybrid_graduated).toBe(true);
  });

  it('a 2 day athlete (one Hybrid C day) graduates into Long Toss', async () => {
    const { tables: t, db } = await setup({ available_days: ['Mon', 'Thu'], days_per_week: '2 days' });
    for (let i = 0; i < 70 && !t.profiles[0].hybrid_graduated; i++) await playDay(t, db);
    expect(t.profiles[0].hybrid_graduated).toBe(true);
    for (let i = 0; i < 14; i++) await playDay(t, db);
    const types = sorted(t).filter((r) => r.day_type !== 'off').map((r) => r.day_type);
    expect(types).toContain('long_toss');
    expect(sorted(t).filter((r) => r.status === 'projected').every((r) => !r.hybrid_role)).toBe(true);
  });
});

describe('Output gate', () => {
  async function playToOutput(extra = {}) {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days', long_toss_max_ft: 200, top_velocity_mph: 87, ...extra });
    for (let i = 0; i < 160 && t.profiles[0].phase !== 'output'; i++) {
      await playDay(t, db, { rpe: current(t)?.day_type === 'long_toss' ? 8 : 6 });
    }
    return { t, db };
  }

  it('opens after 4 Long Toss sessions at RPE 8+ at 95% of the reference max, then Output starts', async () => {
    const { t } = await playToOutput();
    expect(t.profiles[0].phase).toBe('output');
    expect(t.profiles[0].week_in_phase).toBe(1);
    const done = sorted(t).filter((r) => r.day_type === 'long_toss' && r.status === 'completed' && Number(r.rpe) >= 8);
    expect(done.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...done.map((r) => Number(r.actual_distance)))).toBeGreaterThanOrEqual(190);
  });

  it('does not open early: a 6 RPE Long Toss never counts', async () => {
    const { tables: t, db } = await setup({ available_days: NAMES, days_per_week: '4 days', long_toss_max_ft: 200 });
    for (let i = 0; i < 60; i++) await playDay(t, db, { rpe: 6 });
    expect(t.profiles[0].phase).not.toBe('output');
  });

  it('after the switch the labelled days are Output days with a High Intent++ day that climbs 2 mph', async () => {
    const { t, db } = await playToOutput();
    for (let i = 0; i < 24; i++) await playDay(t, db, { rpe: 6 });
    const rows = sorted(t);
    const afterTypes = new Set(rows.filter((r) => r.status === 'projected').map((r) => r.day_type));
    expect([...afterTypes].every((d) => ['off', 'long_toss', 'light_catch', 'high_intent_plus_plus'].includes(d)), [...afterTypes].join()).toBe(true);
    const hi = rows.filter((r) => r.day_type === 'high_intent_plus_plus' && r.status === 'completed');
    expect(hi.length).toBeGreaterThanOrEqual(2);
    expect(Number(hi[1].target_velocity)).toBeCloseTo(Number(hi[0].target_velocity) + 2, 1);
    expect(hi[0].target_throw_count).toBe(8);
  });
});
