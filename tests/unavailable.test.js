import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay, runPreSessionCheck, runSessionReport } from './helpers';
import { runMarkUnavailable } from '@/lib/sessionReport';

const skip = (db, t) => runMarkUnavailable(db, 'u1', { sessionId: current(t).id });

describe('"I can\'t throw today"', () => {
  it('skips the slot; Hybrid A moves to the next slot, the rest of the week stays', async () => {
    const { tables: t, db } = await setup(); // 4-day: A, LC, off, LC, B, off, off
    const first = { ...current(t) };
    await skip(db, t);
    expect(slot(t, 1).status).toBe('skipped_unavailable');
    expect(t.profiles[0].current_slot_number).toBe(2);
    const now = current(t);
    expect(now.day_type).toBe('moderate');
    expect(now.hybrid_role).toBe('A');
    // Hybrid days are never trimmed for a skip: same targets as the day that was skipped.
    expect(now.target_throw_count).toBe(first.target_throw_count);
    expect(now.target_velocity).toBe(first.target_velocity);
    expect(now.soreness_adjustment).toBeFalsy();
    expect([3, 4, 5, 6, 7].map((n) => slot(t, n).day_type)).toEqual(['off', 'light_catch', 'moderate', 'off', 'off']);
  });

  it('only a skipped Hybrid day shifts the week: a skipped Light Catch just moves on', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db); // Hybrid A done
    const before = [3, 4, 5, 6, 7].map((n) => slot(t, n).day_type);
    expect(current(t).day_type).toBe('light_catch');
    await skip(db, t);
    expect([3, 4, 5, 6, 7].map((n) => slot(t, n).day_type)).toEqual(before);
    expect(t.profiles[0].phase_start_slot ?? 1).toBe(1);
  });

  it('after the Hybrids graduate, a skipped Moderate does not shift the week', async () => {
    const { tables: t, db } = await setup({ hybrid_graduated: true });
    expect(current(t).day_type).toBe('moderate');
    const before = [2, 3, 4, 5, 6, 7].map((n) => slot(t, n).day_type);
    await skip(db, t);
    expect([2, 3, 4, 5, 6, 7].map((n) => slot(t, n).day_type)).toEqual(before);
    expect(t.profiles[0].phase_start_slot ?? 1).toBe(1);
  });

  it('only trims distance above 120 ft', async () => {
    const { tables: t, db } = await setup();
    const first = { ...current(t) };
    await skip(db, t);
    if (Number(first.target_distance) <= 120) expect(Number(current(t).target_distance)).toBe(Number(first.target_distance));
  });

  it('a skipped non-Hybrid day still trims the next throwing day by 8%, once', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db); // Hybrid A done
    await skip(db, t); // Light Catch skipped
    await playDay(t, db); // slot 3 is a rest day
    const now = current(t);
    expect(now.slot_number).toBe(4);
    expect(now.soreness_adjustment?.reason).toBe('unavailable_reduction');
    expect(now.target_throw_count).toBeGreaterThanOrEqual(5);
    expect(slot(t, 5).soreness_adjustment).toBeFalsy();
  });

  it('the trim survives the arm check', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db);
    await skip(db, t); // Light Catch skipped
    await playDay(t, db); // rest day
    await runPreSessionCheck(db, 'u1', current(t).id, 2);
    expect(current(t).soreness_adjustment.message).toMatch(/missed your last scheduled slot/i);
  });

  it('a skipped slot is never a miss: three skips in a row cause no Deload or Recovery', async () => {
    const { tables: t, db } = await setup();
    await skip(db, t); // slot 1
    await skip(db, t); // slot 2
    await playDay(t, db); // slot 3 is a rest day
    await skip(db, t); // slot 4
    expect(['deload', 'recovery']).not.toContain(current(t).day_type);
    expect(t.profiles[0].current_slot_number).toBe(5);
  });

  it('a trimmed day does not pull the next target down', async () => {
    const { tables: t, db } = await setup();
    const planned = { ...current(t) }; // Hybrid A, made up (trimmed) on slot 2
    await skip(db, t);
    while (current(t).slot_number < 8) await playDay(t, db);
    const later = current(t);
    expect(later.day_type).toBe('moderate');
    expect(later.hybrid_role).toBe('A');
    expect(later.target_throw_count).toBeGreaterThanOrEqual(planned.target_throw_count);
  });

  it('a skipped Hybrid B moves to the next slot when a throwing day still follows', async () => {
    const { tables: t, db } = await setup(); // 4-day: A, LC, off, LC, B, off, off
    for (let i = 0; i < 4; i++) await playDay(t, db);
    expect(current(t).hybrid_role).toBe('B');
    await skip(db, t);
    const moved = slot(t, 6);
    expect(moved.day_type).toBe('moderate');
    expect(moved.hybrid_role).toBe('B');
    expect(moved.soreness_adjustment).toBeFalsy();
    expect(slot(t, 7).day_type).toBe('off');
  });

  it('Hybrid A moves to the next slot only if Hybrid B is still 48 hours away', async () => {
    for (const d of ['3 days', '4 days', '5 days', '6 days', '7 days']) {
      const { tables: t, db } = await setup({ days_per_week: d });
      await skip(db, t);
      const a = slot(t, 2);
      const b = [3, 4, 5, 6, 7].map((n) => slot(t, n)).find((r) => r?.hybrid_role === 'B');
      expect(a.hybrid_role, d).toBe('A');
      expect(b.slot_number - 2, d).toBeGreaterThanOrEqual(2);
    }
  });

  it('a skipped Long Toss comes back at the same target, not a harder one', async () => {
    const { tables: t, db } = await setup({ hybrid_graduated: true });
    for (let i = 0; i < 4; i++) await playDay(t, db);
    const lt = { ...current(t) };
    expect(lt.day_type).toBe('long_toss');
    await skip(db, t);
    for (let i = 0; i < 2; i++) await playDay(t, db);
    // walk to the next Long Toss
    while (current(t).day_type !== 'long_toss') await playDay(t, db);
    const again = current(t);
    expect(Number(again.target_distance)).toBe(Number(lt.target_distance));
  });

  it('refuses rest days, other slots, and is safe to call twice', async () => {
    const { tables: t, db } = await setup();
    await expect(runMarkUnavailable(db, 'u1', { sessionId: slot(t, 3).id })).rejects.toThrow(/today/i);
    await skip(db, t);
    expect(t.profiles[0].current_slot_number).toBe(2);
    // second call on the already-skipped slot is not "today" any more
    await expect(runMarkUnavailable(db, 'u1', { sessionId: slot(t, 1).id })).rejects.toThrow();
    await expect(runMarkUnavailable(db, 'u1', {})).rejects.toThrow(/sessionId/);
  });

  it('refuses an Off slot', async () => {
    const { tables: t, db } = await setup();
    for (let i = 0; i < 2; i++) await playDay(t, db);
    expect(current(t).day_type).toBe('off');
    await expect(skip(db, t)).rejects.toThrow(/rest/i);
  });

  it('keeps the window seven slots wide', async () => {
    const { tables: t, db } = await setup();
    await skip(db, t);
    expect(slot(t, 8)).toBeTruthy();
  });
});

describe('logging a day after it passed', () => {
  const report = (db, t, o = {}) => {
    const s = current(t);
    return runSessionReport(db, 'u1', {
      sessionId: s.id, soreness: 2, rpe: 6, fatigue: 3, painFlag: false,
      actualVelocity: s.target_velocity, actualDistance: s.target_distance, throwCount: s.target_throw_count, ...o,
    });
  };
  const yesterday = () => new Date(Date.now() - 36 * 3600e3).toISOString().slice(0, 10);

  it('without an arm check, a report is refused unless the day has passed AND it is flagged late', async () => {
    const { tables: t, db } = await setup();
    await expect(report(db, t)).rejects.toThrow(/arm check|pre-session/i);
    await expect(report(db, t, { lateLog: true })).rejects.toThrow(/arm check|pre-session/i); // slot 1 is dated today
    current(t).scheduled_date = yesterday();
    await expect(report(db, t)).rejects.toThrow(/arm check|pre-session/i); // not flagged
  });

  it('a past day logged late is accepted, graded, and moves the program on', async () => {
    const { tables: t, db } = await setup();
    current(t).scheduled_date = yesterday();
    const r = await report(db, t, { lateLog: true });
    expect(r.ok).toBe(true);
    expect(r.success).toBe(true);
    expect(slot(t, 1).status).toBe('completed');
    expect(slot(t, 1).notes).toMatch(/after the day/i);
    expect(t.profiles[0].current_slot_number).toBe(2);
  });

  it('a late log with pain still triggers the Deload week', async () => {
    const { tables: t, db } = await setup();
    current(t).scheduled_date = yesterday();
    await report(db, t, { lateLog: true, painFlag: true });
    expect(slot(t, 2).day_type).toBe('deload');
  });
});
