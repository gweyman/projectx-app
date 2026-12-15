import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay } from './helpers';

// Play until `lastSlot` has been completed. `rule(slotNumber)` gives per-slot inputs.
async function run(lastSlot, rule = () => ({})) {
  const { tables: t, db } = await setup();
  for (let i = 0; i < 40 && t.profiles[0].current_slot_number <= lastSlot; i++) {
    await playDay(t, db, rule(t.profiles[0].current_slot_number));
  }
  return t;
}
const mod = (t, n) => { const s = slot(t, n); return [s.day_type, s.target_throw_count, s.target_distance, s.target_velocity]; };

describe('Hybrid (Build-up Moderate pair)', () => {
  it('clean weeks step up: week 2 opens at 120 ft / 80.5 mph', async () => {
    const t = await run(11);
    expect(mod(t, 8)).toEqual(['moderate', 20, 120, 80.5]);
    expect(mod(t, 10)).toEqual(['moderate', 40, 120, 80.5]);
  });

  it('RPE 7+ on the volume day holds the target', async () => {
    const t = await run(11, (n) => (n === 3 ? { rpe: 7, sore: 2 } : {}));
    expect(slot(t, 8).target_distance).toBe(105);
  });

  it('RPE 7+ with soreness 4+ steps back one step, never below the opening', async () => {
    const t = await run(18, (n) => (n === 10 ? { rpe: 8, sore: 5 } : {}));
    expect(slot(t, 15).target_distance).toBe(105);
  });

  it('RPE 8 with low soreness only holds', async () => {
    const t = await run(18, (n) => (n === 10 ? { rpe: 8, sore: 2 } : {}));
    expect(slot(t, 15).target_distance).toBe(120);
  });

  it('Long Toss at RPE 9 is the goal, not a hold: next Long Toss steps +15 ft', async () => {
    const t = await run(12, (n) => (n === 4 ? { rpe: 9, sore: 2 } : {}));
    expect(slot(t, 4).target_distance).toBe(134);
    expect(slot(t, 11).target_distance).toBe(149);
  });
});
