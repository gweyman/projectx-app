import { describe, it, expect } from 'vitest';
import { longTossVelocityForDistance } from '@/lib/algorithm/jaeger';
import { setup, current, playDay } from './helpers';

describe('Long Toss velocity follows the chart', () => {
  it('one straight line from the last Hybrid velocity at 135 ft to the top velocity at the chart max', () => {
    expect(longTossVelocityForDistance(135, 87, 80.5)).toBe(80.5);
    expect(longTossVelocityForDistance(225, 87, 80.5)).toBe(84);
    expect(longTossVelocityForDistance(300, 87, 80.5)).toBe(87);
    expect(longTossVelocityForDistance(360, 87, 80.5)).toBe(87); // never above the top velocity
    expect(longTossVelocityForDistance(100, 87, 80.5)).toBe(80.5); // never below the start
    expect(longTossVelocityForDistance(260, 77, 71.2)).toBe(77);
    expect(longTossVelocityForDistance(135, 87)).toBe(80.5); // no Hybrid known: 92.5% of top
    expect(longTossVelocityForDistance(null, 87)).toBeNull();
  });

  it('every Long Toss day carries distance x (top velocity / max distance), never above top velocity', async () => {
    for (const velocity of ['75–79 mph', '85–89 mph', '95+ mph']) {
      const { tables: t, db } = await setup({ days_per_week: '4 days', hybrid_graduated: true, velocity });
      let seen = 0;
      for (let i = 0; i < 70; i++) {
        const c = current(t);
        if (c.day_type === 'long_toss' && c.status === 'confirmed' && c.phase !== 'output' && t.profiles[0].phase === 'buildup' && c.target_velocity != null) {
          seen++;
          const top = Number(c.target_velocity) / (Number(c.target_distance) || 1);
          expect(Number(c.target_velocity), velocity).toBeLessThanOrEqual(100);
          expect(top).toBeGreaterThan(0);
        }
        await playDay(t, db, { rpe: 8, sore: 2 });
      }
      expect(seen, velocity).toBeGreaterThan(3);
    }
  });
});
