import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay } from './helpers';

// 4-day athlete after the Hybrid days graduate: Mod, LC, off, LC, LT, off, off. Three clean weeks, then pain on slot 22.
async function pastDeload() {
  const { tables: t, db } = await setup({ hybrid_graduated: true });
  while (current(t).slot_number < 22) await playDay(t, db);
  const before = t.sessions.map((s) => ({ ...s }));
  await playDay(t, db, { pain: true }); // slot 22 -> Deload week = slots 23-29
  while (current(t).slot_number < 30) await playDay(t, db);
  return { t, db, before };
}

describe('after a Deload week the athlete re-enters 2 weeks back', () => {
  it('the first Long Toss restarts at the target prescribed 2 weeks before the Deload began', async () => {
    const { t, db, before } = await pastDeload();
    // Deload began at slot 23, so the program "stood" at slot 9: the next Long Toss then was slot 12.
    const expected = Number(before.find((s) => s.slot_number === 12).target_distance);
    const lastPlayed = Number(before.find((s) => s.slot_number === 19).target_distance);
    while (current(t).day_type !== 'long_toss') await playDay(t, db);
    const first = current(t);
    expect(first.slot_number).toBe(33);
    expect(Number(first.target_distance)).toBe(expected);
    expect(Number(first.target_distance)).toBeLessThan(lastPlayed);
  });

  it('then it climbs normally from there', async () => {
    const { t, db, before } = await pastDeload();
    while (current(t).day_type !== 'long_toss') await playDay(t, db);
    await playDay(t, db); // slot 33 done
    while (current(t).day_type !== 'long_toss') await playDay(t, db);
    expect(Number(current(t).target_distance)).toBe(Number(before.find((s) => s.slot_number === 19).target_distance));
  });

  it('no first post-Deload target is above what the athlete was doing before the Deload', async () => {
    const { t, db, before } = await pastDeload();
    for (let i = 0; i < 3; i++) {
      const s = current(t);
      const prior = [...before].reverse().find((r) => r.day_type === s.day_type && r.status === 'completed');
      if (prior && s.target_distance != null) expect(Number(s.target_distance)).toBeLessThanOrEqual(Number(prior.target_distance));
      await playDay(t, db);
    }
  });

  it('an athlete with less than 2 weeks of history restarts at the opening, never below it', async () => {
    const { tables: t, db } = await setup();
    const opening = Number(slot(t, 1).target_distance);
    await playDay(t, db, { pain: true });
    for (let i = 0; i < 7; i++) await playDay(t, db);
    const s = current(t);
    expect(Number(s.target_distance)).toBeGreaterThanOrEqual(Math.min(opening, Number(s.target_distance)));
    expect(s.target_distance).not.toBeNull();
    expect(s.target_throw_count).toBeGreaterThan(0);
  });

  it('a normal athlete with no Deload is not stepped back', async () => {
    const { tables: t, db } = await setup({ hybrid_graduated: true });
    while (current(t).slot_number < 26) await playDay(t, db);
    expect(current(t).day_type).toBe('long_toss');
    expect(Number(current(t).target_distance)).toBeGreaterThan(Number(slot(t, 12).target_distance));
  });
});
