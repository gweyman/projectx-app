import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay, runPreSessionCheck, runSessionReport } from './helpers';
import { runMarkUnavailable } from '@/lib/sessionReport';

const skip = (db, t) => runMarkUnavailable(db, 'u1', { sessionId: current(t).id });

describe('"I can\'t throw today"', () => {
  it('skips the slot, moves on, and trims the next throwing day by 8%', async () => {
    const { tables: t, db } = await setup();
    const first = current(t);
    const next = { ...slot(t, 2) };
    await skip(db, t);
    expect(first.status).toBe('skipped_unavailable');
    expect(t.profiles[0].current_slot_number).toBe(2);
    const now = current(t);
    expect(now.target_throw_count).toBe(Math.max(5, Math.round(next.target_throw_count * 0.92)));
    expect(now.target_throw_count_min).toBeLessThanOrEqual(now.target_throw_count);
    expect(now.target_velocity).toBe(next.target_velocity);
    expect(now.soreness_adjustment.message).toMatch(/missed your last scheduled slot/i);
  });

  it('only trims distance above 120 ft', async () => {
    const { tables: t, db } = await setup();
    const next = { ...slot(t, 2) };
    await skip(db, t);
    if (Number(next.target_distance) <= 120) expect(Number(current(t).target_distance)).toBe(Number(next.target_distance));
  });

  it('trims only the next throwing day, not the one after', async () => {
    const { tables: t, db } = await setup();
    await skip(db, t);
    expect(slot(t, 2).soreness_adjustment?.reason).toBe('unavailable_reduction');
    expect(slot(t, 4).day_type).not.toBe('off');
    expect(slot(t, 4).soreness_adjustment).toBeFalsy();
  });

  it('the trim survives the arm check', async () => {
    const { tables: t, db } = await setup();
    await skip(db, t);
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
    const planned = { ...slot(t, 2) }; // Light Catch, trimmed after the skip
    await skip(db, t);
    while (current(t).slot_number < 9) await playDay(t, db);
    const later = current(t);
    expect(later.day_type).toBe(planned.day_type);
    expect(later.target_throw_count).toBe(planned.target_throw_count);
  });

  it('when the next slot is a rest day, the following throwing day is trimmed', async () => {
    const { tables: t, db } = await setup(); // 4-day: A, LC, off, LC, B, off, off
    for (let i = 0; i < 4; i++) await playDay(t, db);
    expect(current(t).slot_number).toBe(5);
    await skip(db, t);
    for (let i = 0; i < 2; i++) await playDay(t, db); // slots 6 and 7 are rest days
    const wk2 = current(t);
    expect(wk2.slot_number).toBe(8);
    expect(wk2.soreness_adjustment?.reason).toBe('unavailable_reduction');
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
