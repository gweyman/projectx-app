import { describe, it, expect } from 'vitest';
import { missingFields, toProfileUpdate, SHUTDOWN_OPTIONS, DAYS_OPTIONS, NOT_SHUT_DOWN, velocityChoices, longTossChoices } from '@/lib/intake';
import { LIGHT_START_MODERATE_FT, STARTUP_WEEK_BY_SHUTDOWN } from '@/lib/algorithm/constants';
import { parseIntakeVelocity } from '@/lib/algorithm/targets';
import { SLOT_COUNT_MAP } from '@/lib/planGenerator';
import { setup, slot, playDay } from './helpers';

const base = {
  firstName: 'Jake', lastName: 'Smith', birthMonth: '3', birthDay: '14', birthYear: '2001',
  arm: 'Right', position: 'Pitcher', level: 'High school varsity',
  seasonStatus: 'shut_down', shutdown: '2 weeks', seasonEnd: '', gameDate: '2027-03-14', noSeason: false,
  velocity: '87 mph', pulldown: '', longTossMax: '220', longTossRecency: 'Last 4 weeks',
  weekdays: ['Mon', 'Tue', 'Thu', 'Fri'], goal: 'Velocity development — add mph', equipment: [],
};

describe('intake validation', () => {
  it('a complete form has nothing missing', () => expect(missingFields(base)).toEqual([]));
  it('lists every required question when empty', () => {
    const keys = missingFields({}).map((m) => m.key);
    expect(keys).toEqual(expect.arrayContaining(['firstName', 'birthday', 'arm', 'seasonStatus', 'velocity', 'longTossMax', 'weekdays', 'goal']));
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
    expect(r.available_days).toEqual(['Mon', 'Tue', 'Thu', 'Fri']);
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
    for (const v of velocityChoices()) expect(parseIntakeVelocity(v), v).toBeGreaterThan(0);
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

import { birthdayString, ageOn, isMinorBirthday, needsDoctor, agreeMissing, agreeUpdate, nameMatches, AGREE_STEP, STEPS, STEP_COUNT, stepMissing, stepUpdate, resumeStep, profileToForm, EMPTY_FORM, missingFields as _mf } from '@/lib/intake';

describe('stepped intake', () => {
  const ok = {
    ...EMPTY_FORM, firstName: 'Jake', lastName: 'Smith', birthMonth: '3', birthDay: '14', birthYear: '2001', arm: 'Right', position: 'Pitcher', level: 'High school varsity',
    seasonStatus: 'shut_down', shutdown: '2 weeks', noSeason: true, velocity: '87 mph', longTossMax: '220', longTossRecency: 'Last 4 weeks', weekdays: ['Mon', 'Tue', 'Thu', 'Fri'], goal: 'Build up arm — ramp-up from time off',
  };

  it('has five steps and the required ones together equal everything the form requires', () => {
    expect(STEP_COUNT).toBe(5);
    const blank = { ...EMPTY_FORM, seasonStatus: 'shut_down' };
    const all = new Set(_mf(blank).map((m) => m.key));
    const byStep = new Set(STEPS.flatMap((s) => stepMissing(s.n, blank).map((m) => m.key)));
    expect([...all].sort()).toEqual([...byStep].sort());
  });

  it('each step only asks for its own questions', () => {
    const blank = { ...EMPTY_FORM };
    expect(stepMissing(1, blank).map((m) => m.key)).toContain('firstName');
    expect(stepMissing(1, blank).map((m) => m.key)).not.toContain('velocity');
    expect(stepMissing(3, blank).map((m) => m.key)).toEqual(expect.arrayContaining(['velocity', 'longTossMax']));
    expect(stepMissing(5, blank)).toEqual([]);
    for (const n of [1, 2, 3, 4]) expect(stepMissing(n, ok)).toEqual([]);
  });

  it('step 2 branches: shut down asks how long, in season asks when it ends', () => {
    expect(stepMissing(2, { ...EMPTY_FORM, seasonStatus: 'shut_down', noSeason: true }).map((m) => m.key)).toEqual(['shutdown']);
    expect(stepMissing(2, { ...EMPTY_FORM, seasonStatus: 'in_season' }).map((m) => m.key)).toEqual(['seasonEnd']);
  });

  it('a step saves only its own columns, and never moves the saved step backwards', () => {
    const u = stepUpdate(3, ok, 4);
    expect(Object.keys(u).sort()).toEqual(['intake_step', 'long_toss_dist', 'long_toss_max_ft', 'long_toss_max_recency', 'pulldown', 'top_velocity_mph', 'velocity']);
    expect(u.intake_step).toBe(4);
    expect(stepUpdate(2, ok, 0).intake_step).toBe(2);
    expect(stepUpdate(1, ok).first_name).toBe('Jake');
  });

  it('resumes at the step after the last one finished, never past the last', () => {
    expect(resumeStep(0)).toBe(1);
    expect(resumeStep(null)).toBe(1);
    expect(resumeStep(2)).toBe(3);
    expect(resumeStep(4)).toBe(5);
    expect(resumeStep(5)).toBe(6); // the health check and agreements come after step 5
    expect(resumeStep(9)).toBe(6);
  });

  it('round trip: what was saved comes back as the same answers', () => {
    const saved = { ...toProfileUpdate(ok), intake_step: 4 };
    const back = profileToForm(saved);
    expect(toProfileUpdate(back)).toEqual(toProfileUpdate(ok));
  });

  it('"I don\'t know" only counts once step 3 is finished', () => {
    const unknown = { ...ok, velocity: 'unknown', longTossMax: 'unknown', longTossRecency: '' };
    const saved = toProfileUpdate(unknown);
    expect(profileToForm({ ...saved, intake_step: 3 }).velocity).toBe('unknown');
    expect(profileToForm({ ...saved, intake_step: 3 }).longTossMax).toBe('unknown');
    expect(profileToForm({ ...saved, intake_step: 2 }).velocity).toBe('');
    expect(profileToForm({ ...saved, intake_step: 2 }).longTossMax).toBe('');
  });

  it('a profile with no answers yet gives an empty form', () => {
    expect(profileToForm({ id: 'x', intake_step: 0, equipment: null })).toEqual(EMPTY_FORM);
    expect(profileToForm(null)).toEqual(EMPTY_FORM);
  });
});

import { checkProfileEdit, checkNumbers, EDITABLE_COLUMNS } from '@/lib/profileEdit';

describe('profile edits', () => {
  const ok = { firstName: ' Jake ', lastName: 'Smith', arm: 'Right', position: 'Pitcher', level: 'High school varsity', goal: 'Velocity development — add mph', equipment: ['Radar gun', 'bogus'], gameDate: '', notes: '  ' };
  it('saves trimmed values and drops unknown equipment', () => {
    const r = checkProfileEdit(ok);
    expect(r.update.first_name).toBe('Jake');
    expect(r.update.equipment).toEqual(['Radar gun']);
    expect(r.update.game_date).toBeNull();
    expect(r.update.notes).toBeNull();
    expect(Object.keys(r.update).sort()).toEqual([...EDITABLE_COLUMNS].sort());
  });
  it('refuses blanks and values that are not options', () => {
    expect(checkProfileEdit({ ...ok, firstName: ' ' }).error).toBeTruthy();
    expect(checkProfileEdit({ ...ok, arm: 'Both' }).error).toBeTruthy();
    expect(checkProfileEdit({ ...ok, gameDate: 'soon' }).error).toBeTruthy();
  });
  it('numbers can only go up', () => {
    const cur = { top_velocity_mph: 85, long_toss_max_ft: 200 };
    expect(checkNumbers({ velocity: '84', longToss: '' }, cur).error).toMatch(/already 85/);
    expect(checkNumbers({ velocity: '', longToss: '200' }, cur).error).toMatch(/already 200/);
    expect(checkNumbers({ velocity: '', longToss: '' }, cur).error).toBeTruthy();
    expect(checkNumbers({ velocity: '87', longToss: '230' }, cur).update).toEqual({ top_velocity_mph: 87, long_toss_max_ft: 230 });
    expect(checkNumbers({ velocity: '70', longToss: '' }, { top_velocity_mph: null }).update).toEqual({ top_velocity_mph: 70 });
    expect(checkNumbers({ velocity: '120', longToss: '' }, cur).error).toBeTruthy();
  });
});

import { toProfileUpdate as _tpu, moundFeet, moundLabel } from '../lib/intake';
describe('mound distance', () => {
  it('defaults to 60 ft 6 in and only accepts the listed distances', () => {
    expect(moundFeet('')).toBe(60.5);
    expect(moundFeet('46')).toBe(46);
    expect(moundFeet('47')).toBe(60.5);
    expect(moundLabel(60.5)).toBe('60 ft 6 in');
    expect(moundLabel(50)).toBe('50 ft');
  });
});


describe('birthday and the health check', () => {
  it('builds a real date from the three dropdowns and rejects impossible ones', () => {
    expect(birthdayString({ birthMonth: '3', birthDay: '14', birthYear: '2001' })).toBe('2001-03-14');
    expect(birthdayString({ birthMonth: '2', birthDay: '30', birthYear: '2001' })).toBeNull();
    expect(birthdayString({ birthMonth: '', birthDay: '14', birthYear: '2001' })).toBeNull();
  });

  it('works out age and flags under 18 on the exact birthday', () => {
    const day = new Date(2026, 11, 18);
    expect(ageOn('2008-12-18', day)).toBe(18);
    expect(ageOn('2008-12-19', day)).toBe(17);
    expect(isMinorBirthday('2008-12-19', day)).toBe(true);
    expect(isMinorBirthday('2008-12-18', day)).toBe(false);
  });

  it('a yes to pain or to a doctor saying no means see a doctor first', () => {
    expect(needsDoctor({ healthPain: 'yes', healthDoctorNo: 'no' })).toBe(true);
    expect(needsDoctor({ healthPain: 'no', healthDoctorNo: 'yes' })).toBe(true);
    expect(needsDoctor({ healthPain: 'no', healthDoctorNo: 'no' })).toBe(false);
  });

  it('every agreement and the typed name are required; the name must match step 1', () => {
    const ok = { healthPain: 'no', healthDoctorNo: 'no', agreeTerms: true, agreeNotMedical: true, agreeWaiver: true, signedName: ' jake  SMITH ' };
    expect(agreeMissing(ok, 'Jake Smith')).toEqual([]);
    expect(agreeMissing({ ...ok, signedName: 'Jake' }, 'Jake Smith')).toHaveLength(1);
    expect(agreeMissing({ ...ok, agreeWaiver: false, healthPain: '' }, 'Jake Smith')).toHaveLength(2);
    expect(nameMatches('', '')).toBe(false);
  });

  it('saves the answers, the signature and step 6; a doctor-cleared athlete counts as healthy', () => {
    const ok = { healthPain: 'no', healthDoctorNo: 'no', agreeTerms: true, agreeNotMedical: true, agreeWaiver: true, signedName: 'Jake  Smith' };
    const row = agreeUpdate(ok, 'Jake Smith', false, new Date('2026-12-18T12:00:00Z'));
    expect(row).toMatchObject({ health_pain: false, health_doctor_no: false, healthy_confirmed: true, signed_name: 'Jake Smith', intake_step: AGREE_STEP });
    const flagged = agreeUpdate({ ...ok, healthPain: 'yes' }, 'Jake Smith', false);
    expect(flagged.healthy_confirmed).toBe(false);
    expect(agreeUpdate({ ...ok, healthPain: 'yes' }, 'Jake Smith', true).healthy_confirmed).toBe(true);
  });
});
