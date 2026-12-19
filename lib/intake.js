// ============================================================
// INTAKE (v2): every question is a choice, dropdown or date picker.
// Pure helpers so the rules are testable and the form stays thin.
// Values for velocity, shutdown and days_per_week match what the
// engine reads (see planGenerator, moderate.js, constants.js).
// ============================================================

export const SEASON_STATUS = {
  IN_SEASON: 'in_season',
  BETWEEN: 'between_seasons',
  SHUT_DOWN: 'shut_down',
};

// Wording from the Setup 2 board: a title and one short line under it.
export const SEASON_OPTIONS = [
  { value: SEASON_STATUS.IN_SEASON, label: 'In season', sub: 'Playing or practicing with a team' },
  { value: SEASON_STATUS.BETWEEN, label: 'Between seasons', sub: 'Training, not in a season' },
  { value: SEASON_STATUS.SHUT_DOWN, label: 'Shut down', sub: 'Resting your arm' },
];

// Exact strings the engine keys on. Still throwing = no shutdown.
export const NOT_SHUT_DOWN = 'Still throwing / not shut down';
export const SHUTDOWN_OPTIONS = ['1 week', '2 weeks', '3–4 weeks', '5–8 weeks', '2–3 months', '4+ months'];

export const SEASON_END_OPTIONS = ['Less than 3 weeks', '3–5 weeks', '6–8 weeks', '9–12 weeks', '3+ months'];
export const GAMES_PER_WEEK_OPTIONS = ['1 game/week', '2 games/week', '3+ games/week', 'Tournament weekends'];
export const NO_SEASON = 'No season / training only';
export const NO_SEASON_LABEL = 'No season, training only';

import { namesToIndexes, indexesToNames, daysLabel, checkWeekdays, localDateOffset } from './weekdays';

export const DAYS_OPTIONS = ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days'];
export const ARM_OPTIONS = ['Left', 'Right']; // Left first, so the buttons sit in the same order as the hands (CEO, 2026-12-18)
export const POSITION_OPTIONS = ['Pitcher', 'Catcher', 'Infield', 'Outfield', 'Two-way', 'Not sure yet'];
export const LEVEL_OPTIONS = ['Little League', 'Middle school', 'High school', 'College'];
// Setup 4 board wording: a title and a small line. `value` is what is stored.
export const GOAL_CHOICES = [
  { value: 'Build up arm — ramp-up from time off', label: 'Build up my arm', sub: 'Ramp up after time off' },
  { value: 'Velocity development — add mph', label: 'Add velocity', sub: 'Velocity development' },
  { value: 'In-season maintenance — stay healthy', label: 'Stay healthy in season', sub: 'In-season maintenance' },
  { value: 'Bullpen development — improve on mound', label: 'Improve on the mound', sub: 'Bullpen development' },
];
export const GOAL_OPTIONS = GOAL_CHOICES.map((g) => g.value);
// Mound distance (CEO, 2026-12-18): younger athletes throw from 46 or 50 ft,
// then 54, then the full 60 ft 6 in. Default is the full distance.
export const MOUND_OPTIONS = [
  { value: '46', label: '46 ft' },
  { value: '50', label: '50 ft' },
  { value: '54', label: '54 ft' },
  { value: '60.5', label: '60 ft 6 in' },
];
export const DEFAULT_MOUND_FT = 60.5;
export function moundLabel(ft) {
  const hit = MOUND_OPTIONS.find((o) => Number(o.value) === Number(ft));
  return hit ? hit.label : `${DEFAULT_MOUND_FT === Number(ft) ? '60 ft 6 in' : `${ft} ft`}`;
}
export function moundFeet(v) {
  const hit = MOUND_OPTIONS.find((o) => o.value === String(v));
  return hit ? Number(hit.value) : DEFAULT_MOUND_FT;
}

export const RECENCY_OPTIONS = ['Last 4 weeks', '1–3 months ago', 'More than 3 months ago'];
export const EQUIPMENT_OPTIONS = ['Radar gun', 'Pitching mound', '200+ ft of open space', 'Throwing net / wall', 'Plyo balls', 'Weighted balls', 'Resistance bands', 'Weight room access', 'Catch partner'];
export const VELO_PROG_OPTIONS = ['No, this is my first', 'Yes, an online or PDF program', 'Yes, with a facility or coach', 'Yes, multiple programs'];
export const WEIGHT_AGE_OPTIONS = ['Never / just started', 'Less than 1 year', '1–2 years', '3+ years'];

// Dropdown values. A velocity is either an exact "87 mph" or a range label.
export const UNKNOWN = 'unknown';

export function velocityChoices() {
  const exact = [];
  for (let v = 100; v >= 55; v--) exact.push(`${v} mph`);
  return exact;
}
export function pulldownChoices() {
  const exact = [];
  for (let v = 110; v >= 60; v--) exact.push(`${v} mph`);
  return exact;
}
export const CAGE_ONLY = 'cage_only';
export function longTossChoices() {
  const feet = [];
  for (let d = 350; d >= 60; d -= 10) feet.push(d);
  return feet;
}

// ---------- birthday (Setup 1 board) ----------
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 'YYYY-MM-DD' from the three dropdowns, or null if it is not a real date. */
export function birthdayString(f) {
  const m = Number(f.birthMonth), d = Number(f.birthDay), y = Number(f.birthYear);
  if (!m || !d || !y) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Whole years old on `today` (a Date), from 'YYYY-MM-DD'. */
export function ageOn(birthday, today = new Date()) {
  if (!birthday) return null;
  const [y, m, d] = birthday.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age -= 1;
  return age;
}

export const isMinorBirthday = (birthday, today = new Date()) => {
  const a = ageOn(birthday, today);
  return a != null && a < 18;
};

const isExactMph = (v) => /^\d{2,3} mph$/.test(String(v ?? ''));
const mphNumber = (v) => (isExactMph(v) ? parseInt(v, 10) : null);

/** Returns a list of {key, message} for everything still missing. Empty = ready. */
export function missingFields(f) {
  const miss = [];
  const need = (key, message) => miss.push({ key, message });
  if (!f.firstName?.trim()) need('firstName', 'First name');
  if (!f.lastName?.trim()) need('lastName', 'Last name');
  if (!birthdayString(f)) need('birthday', 'Your birthday');
  if (!f.arm) need('arm', 'Throwing arm');
  if (!f.position) need('position', 'Position');
  if (!f.level) need('level', 'Level');
  if (!f.seasonStatus) need('seasonStatus', 'Where you are right now');
  if (f.seasonStatus === SEASON_STATUS.SHUT_DOWN && !f.shutdown) need('shutdown', 'How long you have been shut down');
  if (f.seasonStatus === SEASON_STATUS.IN_SEASON && !f.seasonEnd) need('seasonEnd', 'When your season ends');
  if (f.seasonStatus && f.seasonStatus !== SEASON_STATUS.IN_SEASON && !f.noSeason && !f.gameDate) {
    need('gameDate', 'Your first game date, or "no season"');
  }
  if (!f.velocity) need('velocity', 'Top velocity (or "I don\'t know")');
  if (!f.longTossMax) need('longTossMax', 'Longest long toss (or "I don\'t know")');
  if (f.longTossMax && f.longTossMax !== UNKNOWN && f.longTossMax !== CAGE_ONLY && !f.longTossRecency) {
    need('longTossRecency', 'How recent that long toss max was');
  }
  const dayErr = checkWeekdays(f.weekdays);
  if (dayErr) need('weekdays', dayErr);
  if (!f.goal) need('goal', 'Goal');
  return miss;
}

/** Turns the form into the exact columns written to `profiles`. */
export function toProfileUpdate(f) {
  const inSeason = f.seasonStatus === SEASON_STATUS.IN_SEASON;
  const shutdown = f.seasonStatus === SEASON_STATUS.SHUT_DOWN ? f.shutdown : NOT_SHUT_DOWN;
  const longToss = Number(f.longTossMax);
  const haveLongToss = Number.isFinite(longToss) && longToss > 0;
  return {
    first_name: f.firstName.trim(),
    last_name: f.lastName.trim(),
    birthday: birthdayString(f),
    adult_confirmed: birthdayString(f) ? !isMinorBirthday(birthdayString(f)) : false,
    arm: f.arm || null,
    position: f.position || null,
    level: f.level || null,
    season_status: f.seasonStatus || null,
    season_end: inSeason ? f.seasonEnd || null : null,
    shutdown,
    velocity: f.velocity && f.velocity !== UNKNOWN ? f.velocity : null,
    top_velocity_mph: mphNumber(f.velocity),
    pulldown: f.pulldown && f.pulldown !== UNKNOWN ? f.pulldown : null,
    long_toss_max_ft: haveLongToss ? longToss : null,
    long_toss_dist: haveLongToss ? `${longToss} ft` : f.longTossMax === CAGE_ONLY ? 'Cage only' : null,
    long_toss_max_recency: haveLongToss ? f.longTossRecency || null : null,
    days_per_week: namesToIndexes(f.weekdays).length ? daysLabel(namesToIndexes(f.weekdays).length) : f.daysPerWeek || null,
    available_days: indexesToNames(namesToIndexes(f.weekdays)),
    plan_start_date: f.startDate || localDateOffset(0),
    goal: f.goal || null,
    mound_distance_ft: moundFeet(f.moundFt),
    game_date: inSeason ? null : f.noSeason ? NO_SEASON : f.gameDate || null,
    games_per_week: inSeason ? f.gamesPerWeek || null : null,
    equipment: f.equipment ?? [],
    velo_prog: f.veloProg || null,
    weight_age: f.weightAge || null,
    notes: f.notes?.trim() || null,
  };
}

// ============================================================
// STEPS ("lumps"): the intake is asked in five short groups. Each
// group is saved when the athlete taps Next, and `intake_step` on
// the profile records how far they got, so a signed-in athlete who
// stops can log back in and continue from the next group.
// Steps 1-4 are required; step 5 is optional.
// ============================================================

export const STEPS = [
  { n: 1, title: 'Who You Are', keys: ['first_name', 'last_name', 'birthday', 'adult_confirmed', 'arm', 'position', 'level'],
    required: ['firstName', 'lastName', 'birthday', 'arm', 'position', 'level'] },
  { n: 2, title: 'Where You Are Right Now', keys: ['season_status', 'season_end', 'shutdown', 'game_date', 'games_per_week'],
    required: ['seasonStatus', 'shutdown', 'seasonEnd', 'gameDate'] },
  { n: 3, title: 'Your Numbers', keys: ['velocity', 'top_velocity_mph', 'pulldown', 'long_toss_max_ft', 'long_toss_dist', 'long_toss_max_recency'],
    required: ['velocity', 'longTossMax', 'longTossRecency'] },
  { n: 4, title: 'Your Program', keys: ['days_per_week', 'available_days', 'plan_start_date', 'goal', 'mound_distance_ft'], required: ['weekdays', 'goal'] },
  { n: 5, title: 'Optional', keys: ['equipment', 'velo_prog', 'weight_age', 'notes'], required: [] },
];
export const STEP_COUNT = STEPS.length;
// After step 5 comes "Before your plan": a health check and agreements. It is
// saved as intake_step 6, and the plan is only built once it is done.
export const AGREE_STEP = STEP_COUNT + 1;
export const REQUIRED_STEPS = 4;

/** What is still missing in one step. */
export function stepMissing(step, form) {
  const keys = STEPS[step - 1].required;
  return missingFields(form).filter((m) => keys.includes(m.key));
}

/** The columns to save when the athlete finishes `step` (plus how far they got). */
export function stepUpdate(step, form, savedStep = 0) {
  const full = toProfileUpdate(form);
  const out = {};
  for (const k of STEPS[step - 1].keys) out[k] = full[k];
  out.intake_step = Math.max(savedStep || 0, step);
  return out;
}

/** The step to show when an athlete arrives: the one after the last they finished. */
export function resumeStep(intakeStep) {
  const done = Number.isInteger(intakeStep) ? intakeStep : 0;
  return Math.min(Math.max(done + 1, 1), AGREE_STEP);
}

/** The health check: pain or injury right now, or a doctor said no. Either answer "yes" means see a doctor first. */
export function needsDoctor(a) {
  return a.healthPain === 'yes' || a.healthDoctorNo === 'yes';
}

/** What is still missing on the "Before your plan" screen. */
export function agreeMissing(a, fullName) {
  const miss = [];
  if (a.healthPain !== 'yes' && a.healthPain !== 'no') miss.push('Do you have any pain or injury right now?');
  if (a.healthDoctorNo !== 'yes' && a.healthDoctorNo !== 'no') miss.push('Has a doctor told you not to exercise or play sports?');
  if (!a.agreeTerms) miss.push('Agree to the Terms of Use and Privacy Policy');
  if (!a.agreeNotMedical) miss.push('Confirm you understand TRO is not medical advice');
  if (!a.agreeWaiver) miss.push('Accept the risks and waiver');
  if (!nameMatches(a.signedName, fullName)) miss.push('Type your full name to sign');
  return miss;
}

/** A signature counts when it matches the name from step 1 (ignoring case and extra spaces). */
export function nameMatches(typed, fullName) {
  const norm = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return norm(typed) !== '' && norm(typed) === norm(fullName);
}

/** The columns written when the athlete finishes the health check and agreements. */
export function agreeUpdate(a, fullName, cleared = false, now = new Date()) {
  return {
    health_pain: a.healthPain === 'yes',
    health_doctor_no: a.healthDoctorNo === 'yes',
    doctor_cleared: needsDoctor(a) ? !!cleared : null,
    healthy_confirmed: !needsDoctor(a) || !!cleared,
    agreed_at: now.toISOString(),
    signed_name: String(a.signedName).trim().replace(/\s+/g, ' '),
    intake_step: AGREE_STEP,
  };
}

export const EMPTY_FORM = {
  firstName: '', lastName: '', birthMonth: '', birthDay: '', birthYear: '',
  arm: '', position: '', level: '',
  seasonStatus: '', shutdown: '', seasonEnd: '', gamesPerWeek: '', gameDate: '', noSeason: false,
  velocity: '', pulldown: '', longTossMax: '', longTossRecency: '',
  daysPerWeek: '', weekdays: [], startDate: '', moundFt: '60.5', goal: '', equipment: [],
  veloProg: '', weightAge: '', notes: '',
};

/**
 * Rebuilds the form from a saved profile so a returning athlete sees their
 * earlier answers. "I don't know" is stored as an empty value, so it only
 * counts as an answer once the athlete has finished that step.
 */
export function profileToForm(p) {
  const done = p?.intake_step ?? 0;
  if (!p) return { ...EMPTY_FORM };
  const noSeason = p.game_date === NO_SEASON;
  const haveLongToss = p.long_toss_max_ft != null;
  return {
    ...EMPTY_FORM,
    firstName: p.first_name ?? '',
    lastName: p.last_name ?? '',
    birthMonth: p.birthday ? String(Number(String(p.birthday).slice(5, 7))) : '',
    birthDay: p.birthday ? String(Number(String(p.birthday).slice(8, 10))) : '',
    birthYear: p.birthday ? String(Number(String(p.birthday).slice(0, 4))) : '',
    arm: p.arm ?? '',
    position: p.position ?? '',
    level: p.level ?? '',
    seasonStatus: p.season_status ?? '',
    shutdown: p.season_status === SEASON_STATUS.SHUT_DOWN ? p.shutdown ?? '' : '',
    seasonEnd: p.season_end ?? '',
    gamesPerWeek: p.games_per_week ?? '',
    noSeason,
    gameDate: noSeason ? '' : String(p.game_date ?? '').slice(0, 10),
    velocity: p.velocity ?? (done >= 3 ? UNKNOWN : ''),
    pulldown: p.pulldown ?? '',
    longTossMax: haveLongToss ? String(p.long_toss_max_ft) : p.long_toss_dist === 'Cage only' ? CAGE_ONLY : done >= 3 ? UNKNOWN : '',
    longTossRecency: p.long_toss_max_recency ?? '',
    daysPerWeek: p.days_per_week ?? '',
    weekdays: indexesToNames(namesToIndexes(p.available_days)),
    startDate: p.plan_start_date ? String(p.plan_start_date).slice(0, 10) : '',
    goal: p.goal ?? '',
    moundFt: p.mound_distance_ft != null ? String(Number(p.mound_distance_ft)) : '60.5',
    equipment: Array.isArray(p.equipment) ? p.equipment : [],
    veloProg: p.velo_prog ?? '',
    weightAge: p.weight_age ?? '',
    notes: p.notes ?? '',
  };
}
