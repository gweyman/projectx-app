import { describe, it, expect } from 'vitest';
import { missingFields, toProfileUpdate, SHUTDOWN_OPTIONS, DAYS_OPTIONS, NOT_SHUT_DOWN, velocityChoices, longTossChoices } from '@/lib/intake';
import { LIGHT_START_MODERATE_FT, STARTUP_WEEK_BY_SHUTDOWN } from '@/lib/algorithm/constants';
import { parseIntakeVelocity } from '@/lib/algorithm/targets';
import { SLOT_COUNT_MAP } from '@/lib/planGenerator';
import { setup, slot, playDay } from './helpers';

const base = {
  firstName: 'Jake', lastName: 'Smith', adultConfirmed: true, healthyConfirmed: true,
  arm: 'Right', position: 'Pitcher', level: 'High school varsity',
  seasonStatus: 'shut_down', shutdown: '2 weeks', seasonEnd: '', gameDate: '2027-03-14', noSeason: false,
  velocity: '87 mph', pulldown: '', longTossMax: '220', longTossRecency: 'Last 4 weeks',
  daysPerWeek: '4 days', goal: 'Velocity development — add mph', equipment: [],
};

describe('intake validation', () => {
  it('a complete form has nothing missing', () => expect(missingFields(base)).toEqual([]));
  it('lists every required question when empty', () => {
    const keys = missingFields({}).map((m) => m.key);
    expect(keys).toEqual(expect.arrayContaining(['firstName', 'adultConfirmed', 'healthyConfirmed', 'arm', 'seasonStatus', 'velocity', 'longTossMax', 'daysPerWeek', 'goal']));
  });
  it('shut down asks for shutdown length; in season asks when the season ends instead', () => {
    expect(missingFields({ ...base, shutdown: '' }).map((m) => m.key)).toContain('shutdown');
    const inSeason = { ...base, seasonStatus: 'in_season', shutdown: '', gameDate: '', seasonEnd: '' };
    const keys = missingFields(inSeason).map((m) => m.key);
    expect(keys).toContain('seasonEnd');
    expect(keys).not.toContain('shutdown');
    expect(keys).not.toContain('gameDate');
  });
  it('first game date can be replaced by "no season"', () => {
    expect(missingFields({ ...base, gameDate: '', noSeason: true })).toEqual([]);
    expect(missingFields({ ...base, gameDate: '' }).map((m) => m.key)).toContain('gameDate');
  });
  it('a long toss number needs its recency; unknown or cage-only does not', () => {
    expect(missingFields({ ...base, longTossRecency: '' }).map((m) => m.key)).toContain('longTossRecency');
    expect(missingFields({ ...base, longTossMax: 'unknown', longTossRecency: '' })).toEqual([]);
    expect(missingFields({ ...base, longTossMax: 'cage_only', longTossRecency: '' })).toEqual([]);
  });
  it('"I don\'t know" is a valid velocity answer, blank is not', () => {
    expect(missingFields({ ...base, velocity: 'unknown' })).toEqual([]);
    expect(missingFields({ ...base, velocity: '' }).map((m) => m.key)).toContain('velocity');
  });
});

describe('intake -> profile row', () => {
  it('stores exact numbers and engine-compatible strings', () => {
    const r = toProfileUpdate(base);
    expect(r.velocity).toBe('87 mph');
    expect(r.top_velocity_mph).toBe(87);
    expect(r.long_toss_max_ft).toBe(220);
    expect(r.shutdown).toBe('2 weeks');
    expect(r.days_per_week).toBe('4 days');
    expect(r.game_date).toBe('2027-03-14');
    expect(r.adult_confirmed).toBe(true);
  });
  it('still throwing athletes get the not-shut-down answer', () => {
    expect(toProfileUpdate({ ...base, seasonStatus: 'between_seasons', shutdown: '2 weeks' }).shutdown).toBe(NOT_SHUT_DOWN);
    const inSeason = toProfileUpdate({ ...base, seasonStatus: 'in_season', seasonEnd: '6–8 weeks', gamesPerWeek: '2 games/week' });
    expect(inSeason.shutdown).toBe(NOT_SHUT_DOWN);
    expect(inSeason.season_end).toBe('6–8 weeks');
    expect(inSeason.game_date).toBeNull();
  });
  it('unknown velocity and unknown long toss are stored empty, never guessed', () => {
    const r = toProfileUpdate({ ...base, velocity: 'unknown', longTossMax: 'unknown' });
    expect(r.velocity).toBeNull();
    expect(r.top_velocity_mph).toBeNull();
    expect(r.long_toss_max_ft).toBeNull();
    expect(r.long_toss_max_recency).toBeNull();
  });
});

describe('engine accepts every intake answer', () => {
  it('every shutdown option is a known engine key', () => {
    for (const o of SHUTDOWN_OPTIONS) {
      expect(LIGHT_START_MODERATE_FT[o], o).toBeGreaterThan(0);
      expect(STARTUP_WEEK_BY_SHUTDOWN[o], o).toBeGreaterThan(0);
    }
  });
  it('every days option has a slot count, 2 days included', () => {
    for (const d of DAYS_OPTIONS) expect(SLOT_COUNT_MAP[d], d).toBeGreaterThan(0);
    expect(SLOT_COUNT_MAP['2 days']).toBe(2);
  });
  it('every velocity choice parses to a number', () => {
    const { exact, ranges } = velocityChoices();
    for (const v of [...exact, ...ranges]) expect(parseIntakeVelocity(v), v).toBeGreaterThan(0);
    expect(parseIntakeVelocity('87 mph')).toBe(87);
  });
  it('long toss choices step by 10 ft', () => {
    const l = longTossChoices();
    expect(l[0]).toBe(350);
    expect(l.at(-1)).toBe(60);
  });
});

describe('plans built from the new answers', () => {
  it('1 week off opens Moderate at 90 ft, 2 weeks at 75 ft, and Long Toss waits', async () => {
    const one = await setup({ shutdown: '1 week' });
    expect(slot(one.tables, 1).target_distance).toBe(90);
    const two = await setup({ shutdown: '2 weeks' });
    expect(slot(two.tables, 1).target_distance).toBe(75);
    expect(two.tables.sessions.filter((s) => s.day_type === 'long_toss')).toHaveLength(0);
  });
  it('a 2-day athlete gets Moderate then Long Toss', async () => {
    const { tables } = await setup({ days_per_week: '2 days', shutdown: 'Still throwing / not shut down' });
    const types = tables.sessions.slice(0, 2).map((s) => s.day_type);
    expect(types).toEqual(['moderate', 'long_toss']);
  });
  it('no velocity and no pulldown starts from the bottom of the Jaeger chart', async () => {
    const none = await setup({ velocity: null, pulldown: null });
    const low = await setup({ velocity: '67 mph' });
    expect(slot(none.tables, 1).target_velocity).toBe(slot(low.tables, 1).target_velocity);
    expect(slot(none.tables, 1).target_distance).toBe(slot(low.tables, 1).target_distance);
    const high = await setup({ velocity: '90 mph' });
    expect(slot(none.tables, 1).target_velocity).toBeLessThan(slot(high.tables, 1).target_velocity);
  });
  it('a pulldown is used before falling back to the chart', async () => {
    const pd = await setup({ velocity: null, pulldown: '85 mph' });
    const none = await setup({ velocity: null, pulldown: null });
    expect(slot(pd.tables, 1).target_velocity).toBeGreaterThan(slot(none.tables, 1).target_velocity);
  });
  it('an unknown-numbers athlete climbs with clean sessions', async () => {
    const { tables: t, db } = await setup({ velocity: null, pulldown: null });
    for (let i = 0; i < 12; i++) await playDay(t, db);
    expect(slot(t, 8).target_distance).toBeGreaterThan(slot(t, 1).target_distance);
  });
  it('an exact velocity drives the opening target', async () => {
    const a = await setup({ velocity: '80 mph' });
    const b = await setup({ velocity: '95 mph' });
    expect(slot(b.tables, 1).target_velocity).toBeGreaterThan(slot(a.tables, 1).target_velocity);
  });
});

describe('shut down a while: everyone starts light, however good they are', () => {
  it('3+ weeks off opens Moderate at 60 ft for a 95 mph athlete and a no-numbers athlete alike', async () => {
    for (const shutdown of ['3–4 weeks', '5–8 weeks', '2–3 months', '4+ months']) {
      const star = await setup({ shutdown, velocity: '95 mph', level: 'D1 / D2 college' });
      const unknown = await setup({ shutdown, velocity: null, pulldown: null, level: 'D1 / D2 college' });
      expect(slot(star.tables, 1).target_distance, shutdown).toBe(60);
      expect(slot(unknown.tables, 1).target_distance, shutdown).toBe(60);
    }
  });
  it('a long shutdown defers Long Toss for a strong athlete too', async () => {
    const { tables } = await setup({ shutdown: '4+ months', velocity: '95 mph' });
    expect(tables.sessions.filter((s) => s.day_type === 'long_toss')).toHaveLength(0);
  });
});
