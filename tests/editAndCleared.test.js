import { describe, it, expect } from 'vitest';
import { setup, playDay, current, slot, runSessionReport, runPreSessionCheck, U } from './helpers.js';
import { runEditSession, runCleared } from '@/lib/sessionReport';

const todayStr = () => new Date().toISOString().slice(0, 10);

describe('fix a session', () => {
  it('changes the numbers, keeps pain and fatigue, and refreshes untouched upcoming targets', async () => {
    const { tables, db } = await setup({ velocity: '75–79 mph' });
    const first = await playDay(tables, db, { rpe: 6 });
    const row = slot(tables, first.slot_number);
    row.scheduled_date = todayStr();
    const before = { fatigue: row.fatigue, pain: row.pain_flag };
    const nextBefore = { ...slot(tables, first.slot_number + 1) };
    const res = await runEditSession(db, U, { sessionId: row.id, throwCount: row.actual_throw_count + 1, actualDistance: row.actual_distance, actualVelocity: row.actual_velocity, rpe: 7, soreness: 3 });
    expect(res.ok).toBe(true);
    const after = slot(tables, first.slot_number);
    expect(after.rpe).toBe(7);
    expect(after.soreness).toBe(3);
    expect(after.actual_throw_count).toBe(row.actual_throw_count);
    expect(after.fatigue).toBe(before.fatigue);
    expect(after.pain_flag).toBe(before.pain);
    expect(after.edited_at).toBeTruthy();
    expect(slot(tables, first.slot_number + 1).status).toBe(nextBefore.status);
  });

  it('refuses sessions older than 7 days, and sessions that are not logged', async () => {
    const { tables, db } = await setup({ velocity: '75–79 mph' });
    const first = await playDay(tables, db, {});
    const row = slot(tables, first.slot_number);
    row.scheduled_date = '2020-01-01';
    await expect(runEditSession(db, U, { sessionId: row.id, throwCount: 5, rpe: 5, soreness: 2 })).rejects.toThrow(/7 days/);
    const open = current(tables);
    await expect(runEditSession(db, U, { sessionId: open.id, throwCount: 5, rpe: 5, soreness: 2 })).rejects.toThrow(/logged/);
  });

  it('keeps the same input limits as a first log', async () => {
    const { tables, db } = await setup({ velocity: '75–79 mph' });
    const first = await playDay(tables, db, {});
    const row = slot(tables, first.slot_number);
    row.scheduled_date = todayStr();
    await expect(runEditSession(db, U, { sessionId: row.id, throwCount: row.target_throw_count + 50, rpe: 6, soreness: 2 })).rejects.toThrow(/Throw count/);
    await expect(runEditSession(db, U, { sessionId: row.id, throwCount: 10, rpe: 11, soreness: 2 })).rejects.toThrow(/RPE/);
  });
});

describe('cleared to throw', () => {
  it('lifts the see-a-doctor stop so the athlete can move on', async () => {
    const { tables, db } = await setup({ velocity: '75–79 mph' });
    await playDay(tables, db, { pain: true });
    await playDay(tables, db, { pain: true });
    const stopped = current(tables);
    expect(stopped.soreness_adjustment?.reason).toBe('pain_see_doctor');
    const res = await runCleared(db, U);
    expect(res.lifted).toBeGreaterThan(0);
    expect(tables.profiles[0].doctor_cleared).toBe(true);
    expect(current(tables).soreness_adjustment).toBeNull();
    await runSessionReport(db, U, { sessionId: current(tables).id, acknowledgeRest: true });
    expect(current(tables).slot_number).toBe(stopped.slot_number + 1);
  });
});
