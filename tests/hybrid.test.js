import { describe, it, expect } from 'vitest';
import { setup, slot, playDay } from './helpers';

// 4-day Build-up week (slots): 1 Hybrid A, 2 Light Catch, 3 Off, 4 Light Catch, 5 Hybrid B, 6 Off, 7 Off.
// Once the Hybrid days graduate: A is Moderate, B is Long Toss (same slots).
// Play until `lastSlot` has been completed. `rule(slotNumber)` gives per-slot inputs.
async function run(lastSlot, rule = () => ({}), profile = {}) {
  const { tables: t, db } = await setup(profile);
  for (let i = 0; i < 60 && t.profiles[0].current_slot_number <= lastSlot; i++) {
    await playDay(t, db, rule(t.profiles[0].current_slot_number));
  }
  return t;
}
const mod = (t, n) => { const s = slot(t, n); return [s.day_type, s.target_throw_count, s.target_distance, s.target_velocity]; };
const graduated = { hybrid_graduated: true };

describe('Hybrid (Build-up Moderate pair)', () => {
  it('the first day is Hybrid A and the Hybrid B day has double the throws', async () => {
    const t = await run(5);
    expect(slot(t, 1).hybrid_role).toBe('A');
    expect(slot(t, 5).hybrid_role).toBe('B');
    expect(mod(t, 1)).toEqual(['moderate', 20, 105, 77.4]);
    expect(mod(t, 5)).toEqual(['moderate', 40, 105, 77.4]);
  });

  it('clean weeks step up: week 2 opens at 120 ft / 80.5 mph', async () => {
    const t = await run(12);
    expect(mod(t, 8)).toEqual(['moderate', 20, 120, 80.5]);
    expect(mod(t, 12)).toEqual(['moderate', 40, 120, 80.5]);
  });

  it('RPE 7+ on the volume day holds the target', async () => {
    const t = await run(12, (n) => (n === 5 ? { rpe: 7, sore: 2 } : {}));
    expect(slot(t, 8).target_distance).toBe(105);
    expect(slot(t, 12).target_distance).toBe(105);
  });

  it('RPE 7+ with soreness 4+ steps back one step, never below the opening', async () => {
    const t = await run(12, (n) => (n === 8 ? { rpe: 8, sore: 5 } : {}));
    expect(slot(t, 8).target_distance).toBe(120);
    expect(slot(t, 12).target_distance).toBe(105);
  });

  it('RPE 8 with low soreness only holds', async () => {
    const t = await run(12, (n) => (n === 8 ? { rpe: 8, sore: 2 } : {}));
    expect(slot(t, 12).target_distance).toBe(120);
  });

  it('after both Hybrid days pass at 120 ft they graduate: Moderate and Long Toss', async () => {
    const t = await run(19);
    expect(t.profiles[0].hybrid_graduated).toBe(true);
    expect(slot(t, 15).day_type).toBe('moderate');
    expect(slot(t, 19).day_type).toBe('long_toss');
    expect(slot(t, 19).target_distance).toBe(135);
  });

  it('Long Toss under RPE 9 keeps climbing +15 ft (RPE 8 is not the ceiling)', async () => {
    const t = await run(19, (n) => (n === 5 ? { rpe: 8, sore: 2 } : {}), graduated);
    expect(slot(t, 5).target_distance).toBe(135);
    expect(slot(t, 12).target_distance).toBe(150);
    expect(slot(t, 19).target_distance).toBe(165);
  });

  it('Long Toss at RPE 9 is their ceiling: the target holds', async () => {
    const t = await run(26, (n) => (n === 5 ? { rpe: 9, sore: 2 } : {}), graduated);
    expect(slot(t, 12).target_distance).toBe(135);
    // once they come down under 9 it climbs again
    expect(slot(t, 19).target_distance).toBe(150);
  });

  it('Long Toss at RPE 9 with soreness 4+ steps back one step, never below the opening', async () => {
    const t = await run(26, (n) => (n === 12 ? { rpe: 9, sore: 4 } : {}), graduated);
    expect(slot(t, 12).target_distance).toBe(150);
    expect(slot(t, 19).target_distance).toBe(135);
    const floor = await run(19, (n) => (n === 5 ? { rpe: 10, sore: 5 } : {}), graduated);
    expect(slot(floor, 12).target_distance).toBe(135);
  });
});
