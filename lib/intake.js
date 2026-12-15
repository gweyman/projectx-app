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

export const SEASON_OPTIONS = [
  { value: SEASON_STATUS.IN_SEASON, label: 'In season: playing now' },
  { value: SEASON_STATUS.BETWEEN, label: 'Between seasons: still throwing' },
  { value: SEASON_STATUS.SHUT_DOWN, label: 'Shut down: resting my arm' },
];

// Exact strings the engine keys on. Still throwing = no shutdown.
export const NOT_SHUT_DOWN = 'Still throwing / not shut down';
export const SHUTDOWN_OPTIONS = ['1 week', '2 weeks', '3–4 weeks', '5–8 weeks', '2–3 months', '4+ months'];

export const SEASON_END_OPTIONS = ['Less than 3 weeks', '3–5 weeks', '6–8 weeks', '9–12 weeks', '3+ months'];
export const GAMES_PER_WEEK_OPTIONS = ['1 game/week', '2 games/week', '3+ games/week', 'Tournament weekends'];
export const NO_SEASON = 'No season / training only';

export const DAYS_OPTIONS = ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days'];
export const ARM_OPTIONS = ['Right', 'Left'];
export const POSITION_OPTIONS = ['Pitcher', 'Catcher', 'Infield', 'Outfield', 'Two-way', 'Not sure yet'];
export const LEVEL_OPTIONS = ['Little League / rec', 'Travel / club ball', 'High school JV', 'High school varsity', 'JUCO / D3 / NAIA', 'D1 / D2 college'];
export const GOAL_OPTIONS = [
  'Build up arm — ramp-up from time off',
  'Velocity development — add mph',
  'In-season maintenance — stay healthy',
  'Bullpen development — improve on mound',
];
export const RECENCY_OPTIONS = ['Last 4 weeks', '1–3 months ago', 'More than 3 months ago'];
export const EQUIPMENT_OPTIONS = ['Radar gun', 'Pitching mound', '200+ ft of open space', 'Throwing net / wall', 'Plyo balls', 'Weighted balls', 'Resistance bands', 'Weight room access', 'Catching partner'];
export const VELO_PROG_OPTIONS = ['No — this is my first', 'Yes — online/PDF program', 'Yes — with a facility / coach', 'Yes — multiple programs'];
export const WEIGHT_AGE_OPTIONS = ['Never / just started', 'Less than 1 year', '1–2 years', '3+ years'];

// Dropdown values. A velocity is either an exact "87 mph" or a range label.
export const UNKNOWN = 'unknown';
export const VELOCITY_RANGES = ['Under 65 mph', '65–74 mph', '75–79 mph', '80–84 mph', '85–89 mph', '90+ mph'];

export function velocityChoices() {
  const exact = [];
  for (let v = 100; v >= 55; v--) exact.push(`${v} mph`);
  return { exact, ranges: VELOCITY_RANGES };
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

const isExactMph = (v) => /^\d{2,3} mph$/.test(String(v ?? ''));
const mphNumber = (v) => (isExactMph(v) ? parseInt(v, 10) : null);

/** Returns a list of {key, message} for everything still missing. Empty = ready. */
export function missingFields(f) {
  const miss = [];
  const need = (key, message) => miss.push({ key, message });
  if (!f.firstName?.trim()) need('firstName', 'First name');
  if (!f.lastName?.trim()) need('lastName', 'Last name');
  if (!f.adultConfirmed) need('adultConfirmed', 'Confirm you are 18 or older');
  if (!f.healthyConfirmed) need('healthyConfirmed', 'Confirm you are healthy and cleared to throw');
  if (!f.arm) need('arm', 'Throwing arm');
  if (!f.position) need('position', 'Position');
  if (!f.level) need('level', 'Level');
  if (!f.seasonStatus) need('seasonStatus', 'Where you are right now');
  if (f.seasonStatus === SEASON_STATUS.SHUT_DOWN && !f.shutdown) need('shutdown', 'How long you have been shut down');
  if (f.seasonStatus === SEASON_STATUS.IN_SEASON && !f.seasonEnd) need('seasonEnd', 'When your season ends');
  if (f.seasonStatus && f.seasonStatus !== SEASON_STATUS.IN_SEASON && !f.noSeason && !f.gameDate) {
    need('gameDate', 'Your first game date, or "no season"');
  }
  if (!f.velocity || f.velocity === UNKNOWN) need('velocity', 'Top velocity (pick a range if you do not know your number)');
  if (!f.longTossMax) need('longTossMax', 'Longest long toss (or "I don\'t know")');
  if (f.longTossMax && f.longTossMax !== UNKNOWN && f.longTossMax !== CAGE_ONLY && !f.longTossRecency) {
    need('longTossRecency', 'How recent that long toss max was');
  }
  if (!f.daysPerWeek) need('daysPerWeek', 'Throwing days per week');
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
    adult_confirmed: !!f.adultConfirmed,
    healthy_confirmed: !!f.healthyConfirmed,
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
    days_per_week: f.daysPerWeek || null,
    goal: f.goal || null,
    game_date: inSeason ? null : f.noSeason ? NO_SEASON : f.gameDate || null,
    games_per_week: inSeason ? f.gamesPerWeek || null : null,
    equipment: f.equipment ?? [],
    velo_prog: f.veloProg || null,
    weight_age: f.weightAge || null,
    notes: f.notes?.trim() || null,
  };
}
