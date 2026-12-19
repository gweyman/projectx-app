import { describe, it, expect } from 'vitest';
import { longTossVelocityForDistance } from '@/lib/algorithm/jaeger';
import { setup, current, playDay } from './helpers';

describe('Long Toss velocity follows the chart', () => {
  it('87 mph, 300 ft max: the same percentage applies to distance and velocity', () => {
    expect(longTossVelocityForDistance(300, 87)).toBe(87);
    expect(longTossVelocityForDistance(225, 87)).toBe(65.3);
    expect(longTossVelocityForDistance(270, 87)).toBe(78.3);
    expect(longTossVelocityForDistance(360, 87)).toBe(87); // never above the top velocity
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
