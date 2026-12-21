import { describe, it, expect } from 'vitest';
import { hybridVelocityForDistance as hv, longTossVelocityForDistance as lt, longTossStartDistance } from '@/lib/algorithm/jaeger';
import { setup, playDay } from './helpers';

const VELOS = ['65–69 mph', '70–74 mph', '75–79 mph', '80–84 mph', '85–89 mph', '90–94 mph', '95+ mph'];

describe('Hybrid velocity depends only on distance', () => {
  it('87 and 77 mph ladders', () => {
    expect([60, 75, 90, 105, 120].map((d) => hv(d, 87))).toEqual([68, 71.1, 74.3, 77.4, 80.5]);
    expect([60, 75, 90, 105, 120].map((d) => hv(d, 77))).toEqual([60.2, 62.9, 65.7, 68.5, 71.2]);
  });
  it('same distance, same velocity, whatever the time off', async () => {
    const seen = {};
    for (const shutdown of ['Still throwing / not shut down', '1 week', '2 weeks', '4+ months']) {
      const { tables: t, db } = await setup({ days_per_week: '4 days', velocity: '85–89 mph', long_toss_max_ft: 300, shutdown });
      for (let i = 0; i < 60; i++) await playDay(t, db, { rpe: 6, sore: 2 });
      for (const r of t.sessions.filter((x) => x.hybrid_role && x.status === 'completed')) {
        const k = r.target_distance;
        seen[k] ??= new Set();
        seen[k].add(r.target_velocity);
      }
    }
    for (const [d, v] of Object.entries(seen)) expect([...v], `${d} ft`).toHaveLength(1);
  });
});

describe('Long Toss velocity line', () => {
  it('opens at 135 ft for 87 mph, 115 ft for 77 mph (multiples of 5)', () => {
    expect(longTossStartDistance(87)).toBe(135);
    expect(longTossStartDistance(77)).toBe(115);
    expect(lt(115, 77, 71.2)).toBe(71.2);
    expect(lt(260, 77, 71.2)).toBe(77);
  });
  it('radar gun athletes climb 1.5 mph per 15 ft, capped at the top velocity', () => {
    const g = (d) => lt(d, 87, 80.5, { gun: true });
    expect([135, 150, 165, 180, 195, 210, 300].map(g)).toEqual([80.5, 82, 83.5, 85, 86.5, 87, 87]);
  });
  it('a gun owner gets the faster climb in the app, others the line', async () => {
    const run = async (equipment) => {
      const { tables: t, db } = await setup({ days_per_week: '4 days', velocity: '85–89 mph', long_toss_max_ft: 300, equipment });
      for (let i = 0; i < 70; i++) await playDay(t, db, { rpe: 6, sore: 2 });
      return t.sessions.filter((x) => x.day_type === 'long_toss' && x.status === 'completed').slice(0, 5).map((x) => x.target_velocity);
    };
    const gun = await run(['Radar gun']);
    const none = await run([]);
    expect(gun[0]).toBe(none[0]);
    expect(gun[4]).toBeGreaterThan(none[4]);
  });
});

describe('every distance in the program is a multiple of 5', () => {
  for (const velocity of VELOS) {
    it(velocity, async () => {
      for (const shutdown of ['Still throwing / not shut down', '1 week', '2 weeks', '4+ months']) {
        const { tables: t, db } = await setup({ days_per_week: '4 days', velocity, long_toss_max_ft: 250, shutdown });
        for (let i = 0; i < 120; i++) await playDay(t, db, { rpe: 7, sore: 2 });
        const bad = t.sessions.filter((x) => x.target_distance != null && Number(x.target_distance) % 5 !== 0).map((x) => `${x.slot_number}:${x.day_type}:${x.target_distance}`);
        expect(bad, `${velocity} ${shutdown}`).toEqual([]);
      }
    });
  }
});
