import { describe, it, expect } from 'vitest';
import { setup, current, playDay, runPreSessionCheck, runSessionReport } from './helpers';

describe('pain rules', () => {
  it('first pain flag sends the next slot to Deload', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    expect(current(t).day_type).toBe('deload');
  });

  it('pain again on the next throwing session sends the next slot to Off with a see-a-doctor message', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    await playDay(t, db, { pain: true });
    const next = current(t);
    expect(next.day_type).toBe('off');
    expect(JSON.stringify(next).toLowerCase()).toContain('doctor');
  });

  it('pain after clean sessions is a first flag again (Deload, not doctor)', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    // Live out the whole Deload week (7 slots), then two clean sessions.
    for (let i = 0; i < 7; i++) await playDay(t, db);
    await playDay(t, db);
    await playDay(t, db);
    await playDay(t, db, { pain: true });
    expect(current(t).day_type).toBe('deload');
  });
});

describe('pre-session soreness ladder', () => {
  async function adjusted(pre) {
    const { tables: t, db } = await setup();
    const before = { ...current(t) };
    await runPreSessionCheck(db, 'u1', before.id, pre);
    return { before, after: current(t) };
  }

  it('1-3 leave the session alone', async () => {
    const { before, after } = await adjusted(2);
    expect(after.day_type).toBe(before.day_type);
    expect(after.target_distance).toBe(before.target_distance);
    expect(after.soreness_adjustment).toBeFalsy();
  });
  it('4 trims', async () => {
    const { before, after } = await adjusted(4);
    expect(after.day_type).toBe(before.day_type);
    expect(after.target_distance).toBeLessThan(before.target_distance);
  });
  it('5-6 step down', async () => {
    const { before, after } = await adjusted(5);
    expect(after.target_throw_count).toBeLessThan(before.target_throw_count);
  });
  it('7-8 become Recovery', async () => {
    expect((await adjusted(7)).after.day_type).toBe('recovery');
  });
  it('9-10 become Off', async () => {
    const { after } = await adjusted(9);
    expect(after.day_type).toBe('off');
    expect(after.soreness_adjustment.message).toMatch(/too sore to throw/i);
    expect(after.soreness_adjustment.message).not.toMatch(/dialed back/i);
  });
});

describe('Deload day is a real workout', () => {
  it('a pain-triggered Deload carries 60 ft and 25 throws, and can be completed', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    const d = current(t);
    expect(d.day_type).toBe('deload');
    expect(d.target_distance).toBe(60);
    expect(d.target_throw_count).toBe(25);
    expect(d.target_throw_count_min).toBeLessThanOrEqual(25);
    await playDay(t, db);
    expect(current(t).day_type).not.toBe('deload');
  });
  it('a two-misses-with-soreness Deload carries the same numbers', async () => {
    const { tables: t, db } = await setup();
    for (let i = 0; i < 2; i++) {
      const s = current(t);
      await runPreSessionCheck(db, 'u1', s.id, 2);
      const s2 = current(t);
      await runSessionReport(db, 'u1', { sessionId: s2.id, soreness: 5, rpe: 6, fatigue: 3, painFlag: false,
        actualVelocity: Math.round(s2.target_velocity * 0.85 * 10) / 10, actualDistance: Math.round(s2.target_distance * 0.85), throwCount: Math.max(1, s2.target_throw_count - 12) });
    }
    expect(current(t).day_type).toBe('deload');
    expect(current(t).target_distance).toBe(60);
  });
});
