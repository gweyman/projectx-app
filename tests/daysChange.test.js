import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay } from './helpers';
import { runChangeDays } from '@/lib/sessionReport';
import { slotCountAt } from '@/lib/planGenerator';
import { daysForSlot } from '@/lib/dayTypes';

const THROW = (d) => d && d !== 'off';
const week = (t, from) => [0, 1, 2, 3, 4, 5, 6].map((i) => slot(t, from + i)?.day_type);
const change = (db, d) => runChangeDays(db, 'u1', { daysPerWeek: d });

describe('changing throwing days per week', () => {
  it('starts with the next full week, not right away', async () => {
    const { tables: t, db } = await setup(); // 4 days
    const before = [1, 2, 3, 4, 5, 6, 7].map((n) => slot(t, n).day_type);
    const r = await change(db, '5 days');
    expect(r.startsSlot).toBe(8);
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => slot(t, n).day_type)).toEqual(before);
    expect(t.profiles[0].days_per_week).toBe('5 days');
    expect(t.profiles[0].prev_days_per_week).toBe('4 days');
    expect(t.profiles[0].days_change_slot).toBe(8);
  });

  it('weeks after the start follow the new sequence as the window rolls', async () => {
    const { tables: t, db } = await setup(); // 4 days: A, LC, off, LC, B, off, off
    await change(db, '5 days'); // A, LC, Moderate Prep, LC, B
    for (let i = 0; i < 9; i++) await playDay(t, db);
    const w2 = week(t, 8);
    expect(w2.filter(THROW).length).toBe(5);
    expect(w2).toEqual(['moderate', 'light_catch', 'moderate_prep', 'light_catch', 'moderate', 'off', 'off']);
  });

  it('a week that is already labeled gets rewritten, and the old week is untouched', async () => {
    const { tables: t, db } = await setup();
    for (let i = 0; i < 4; i++) await playDay(t, db); // now on slot 5; slot 11 exists
    expect(slot(t, 11)).toBeTruthy();
    await change(db, '2 days');
    const w2 = week(t, 8).filter(Boolean);
    expect(w2.filter(THROW).length).toBeLessThanOrEqual(2);
    expect(slot(t, 4).day_type).toBe('light_catch');
  });

  it('never touches the confirmed days (today and the next two)', async () => {
    const { tables: t, db } = await setup();
    for (let i = 0; i < 5; i++) await playDay(t, db); // slot 6, week 1 ends at 7
    const cur = current(t).slot_number;
    const keep = [cur, cur + 1, cur + 2].map((n) => ({ ...slot(t, n) }));
    const r = await change(db, '7 days');
    expect(r.startsSlot).toBe(15); // slot 8 is already confirmed, so it starts the week after
    [cur, cur + 1, cur + 2].forEach((n, i) => expect(slot(t, n)).toEqual(keep[i]));
  });

  it('changing again before it starts replaces the pending change', async () => {
    const { tables: t, db } = await setup();
    await change(db, '5 days');
    await change(db, '3 days');
    expect(t.profiles[0].days_per_week).toBe('3 days');
    expect(t.profiles[0].prev_days_per_week).toBe('4 days');
  });

  it('going back to the original days cancels it', async () => {
    const { tables: t, db } = await setup();
    for (let i = 0; i < 4; i++) await playDay(t, db); // slots 8-11 now exist
    const was = [8, 9, 10, 11].map((n) => slot(t, n).day_type);
    await change(db, '2 days');
    expect([8, 9, 10, 11].map((n) => slot(t, n).day_type)).not.toEqual(was);
    const r = await change(db, '4 days');
    expect([8, 9, 10, 11].map((n) => slot(t, n).day_type)).toEqual(was);
    expect(r.reverted).toBe(true);
    expect(t.profiles[0].days_per_week).toBe('4 days');
    expect(t.profiles[0].days_change_slot).toBeNull();
  });

  it('the same days is a no-op', async () => {
    const { tables: t, db } = await setup();
    const r = await change(db, '4 days');
    expect(r.unchanged).toBe(true);
    expect(t.profiles[0].days_change_slot ?? null).toBeNull();
  });

  it('rejects nonsense and refuses during a Deload week', async () => {
    const { tables: t, db } = await setup();
    await expect(change(db, '9 days')).rejects.toThrow(/Choose/);
    await playDay(t, db);
    await playDay(t, db, { pain: true });
    expect(['deload']).toContain(current(t).day_type);
    await expect(change(db, '3 days')).rejects.toThrow(/Deload/);
  });

  it('labels use the days that applied to each slot', async () => {
    const { tables: t, db } = await setup();
    await change(db, '2 days');
    const p = t.profiles[0];
    expect(slotCountAt(p, 3)).toBe(4);
    expect(slotCountAt(p, 8)).toBe(2);
    expect(daysForSlot(p, 3)).toBe('4 days');
    expect(daysForSlot(p, 9)).toBe('2 days');
  });
});
