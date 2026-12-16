import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay, runPreSessionCheck, runSessionReport } from './helpers';

const types = (t, from, to) => Array.from({ length: to - from + 1 }, (_, i) => slot(t, from + i)?.day_type);

async function missTwice(t, db, sore) {
  for (let i = 0; i < 2; i++) {
    const s = current(t);
    await runPreSessionCheck(db, 'u1', s.id, 2);
    const s2 = current(t);
    await runSessionReport(db, 'u1', {
      sessionId: s2.id, soreness: sore, rpe: 6, fatigue: 3, painFlag: false,
      actualVelocity: Math.round(s2.target_velocity * 0.85 * 10) / 10,
      actualDistance: Math.round(s2.target_distance * 0.85),
      throwCount: Math.max(1, s2.target_throw_count - 12),
    });
  }
}

describe('Deload is a full week (CEO 2026-12-16)', () => {
  it('pain on slot 1 makes slots 2-8 the documented Deload week', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    expect(types(t, 2, 8)).toEqual(['deload', 'off', 'deload', 'off', 'deload', 'off', 'off']);
  });

  it('every Deload day carries 60 ft and 25 throws, including ones that were only projected', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    for (const n of [2, 4, 6]) {
      while (current(t).slot_number < n) await playDay(t, db);
      const d = current(t);
      expect(d.day_type).toBe('deload');
      expect(d.target_distance).toBe(60);
      expect(d.target_throw_count).toBe(25);
      expect(d.soreness_adjustment?.message).toBeTruthy();
    }
  });

  it('the athlete keeps the week message after the arm check', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    await runPreSessionCheck(db, 'u1', current(t).id, 2);
    expect(current(t).soreness_adjustment?.message).toMatch(/deload/i);
  });

  it('normal programming resumes after the week, at the athlete\'s own targets', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    for (let i = 0; i < 7; i++) await playDay(t, db);
    expect(current(t).slot_number).toBe(9);
    expect(['deload', 'off']).not.toContain(current(t).day_type);
    expect(current(t).target_distance).toBeGreaterThan(60);
  });

  it('two misses with soreness 4+ also give the full week', async () => {
    const { tables: t, db } = await setup();
    await missTwice(t, db, 5);
    expect(types(t, 3, 9)).toEqual(['deload', 'off', 'deload', 'off', 'deload', 'off', 'off']);
  });

  it('two misses with soreness 3 or less is only ONE Recovery day', async () => {
    const { tables: t, db } = await setup();
    await missTwice(t, db, 2);
    expect(current(t).day_type).toBe('recovery');
    expect(slot(t, 4).day_type).not.toBe('recovery');
    expect(slot(t, 4).day_type).not.toBe('deload');
    expect(current(t).soreness_adjustment.message).toMatch(/recovery day/i);
  });

  it('Deload sessions are not gated: a short Deload does not count as a miss', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    const d = current(t);
    await runPreSessionCheck(db, 'u1', d.id, 2);
    const r = await runSessionReport(db, 'u1', { sessionId: d.id, soreness: 2, rpe: 3, fatigue: 2, painFlag: false, actualVelocity: 0, actualDistance: 40, throwCount: 8 });
    expect(r.flags.find((f) => f.type === 'deload' || f.type === 'recovery_week')).toBeUndefined();
    expect(types(t, 4, 6)).toEqual(['deload', 'off', 'deload']);
  });

  it('pain inside a Deload week ends it: Off with a doctor message, and no more throwing until the week is over', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    await playDay(t, db, { pain: true });
    expect(types(t, 3, 8)).toEqual(['off', 'off', 'off', 'off', 'off', 'off']);
    expect(JSON.stringify(slot(t, 3)).toLowerCase()).toContain('doctor');
    expect(JSON.stringify(slot(t, 4)).toLowerCase()).toContain('doctor');
  });

  it('pain on a Deload that came from misses does not restart the week', async () => {
    const { tables: t, db } = await setup();
    await missTwice(t, db, 5);
    const before = types(t, 3, 9);
    await playDay(t, db, { pain: true });
    expect(types(t, 5, 9)).toEqual(before.slice(2));
  });

  it('the window stays seven slots wide through a Deload week', async () => {
    const { tables: t, db } = await setup();
    await playDay(t, db, { pain: true });
    for (let i = 0; i < 6; i++) {
      await playDay(t, db);
      const cur = current(t).slot_number;
      expect(slot(t, cur + 6)).toBeTruthy();
    }
  });
});
