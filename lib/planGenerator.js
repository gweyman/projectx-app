import { namesToIndexes, weekdayIndexOfDate, localDateOffset } from './weekdays';
import { planWeekByWeekdays } from './algorithm/weekPlan';
import { getWeekSequence, PHASES, DAY_TYPES, getStartingWeek, getNormalDayTarget, getBaselineVelocity, BETA_START_AT_WEEK_ONE, getModerateOpening, moderateRole, shouldDeferLongToss } from './algorithm';
import { getLightStartDistance } from './algorithm/moderate';

export const SLOT_COUNT_MAP = {
  '2 days': 2, '3 days': 3, '4 days': 4, '5 days': 5, '6 days': 6, '7 days': 7,
  'It varies': 3,
};

/**
 * Throwing days per week that apply to a given slot. A change of days starts at
 * the beginning of a later week (days_change_slot); slots before it keep the old count.
 */
export function slotCountAt(profile, slot) {
  const before = profile.days_change_slot != null && profile.prev_days_per_week && slot < profile.days_change_slot;
  return SLOT_COUNT_MAP[before ? profile.prev_days_per_week : profile.days_per_week] ?? 3;
}

/** Athlete's chosen throwing weekdays as numbers (Monday = 0), or null when none (older profiles). */
export function throwWeekdays(profile) {
  const idx = namesToIndexes(profile?.available_days);
  return idx.length >= 2 ? idx : null;
}

/**
 * What the weekday plan puts on a calendar date: { day_type, hybrid } with
 * hybrid 'A' | 'B' | 'C' | null. Returns null for athletes without chosen
 * weekdays, who keep the older slot-order plan.
 */
export function plannedForDate(profile, dateStr, phase) {
  const weekdays = throwWeekdays(profile);
  if (!weekdays || !dateStr) return null;
  const week = planWeekByWeekdays({ phase, weekdays, graduated: !!profile.hybrid_graduated });
  let idx = weekdayIndexOfDate(dateStr);
  // The athlete's first throwing day (plan_start_date) is slot 1, the first day of
  // the program. The week is turned so that day lands on the athlete's chosen start
  // date, which keeps the spacing between heavy and light days exactly as designed.
  if (profile.plan_start_date) {
    const first = planWeekByWeekdays({ phase: PHASES.BUILDUP, weekdays, graduated: false }).findIndex((d) => d.hybrid === 'A' || d.hybrid === 'C');
    if (first >= 0) idx = (((idx - (weekdayIndexOfDate(profile.plan_start_date) - first)) % 7) + 7) % 7;
  }
  return week[idx];
}

export const ROLE_BY_LETTER = { A: 'intensity', B: 'volume', C: 'single' };

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function generateInitialPlan(supabase, userId, profile) {
  // This function only ever runs when profile.program_ready is false (the
  // caller guards that). If session rows already exist for this profile at
  // this point, they're orphans from a previous attempt that failed after
  // the insert but before the profile update below -- clear them first so
  // retries are safe instead of duplicating the week on every resubmit.
  const { error: cleanupError } = await supabase.from('sessions').delete().eq('profile_id', userId);
  if (cleanupError) throw cleanupError;

  const slotCount = SLOT_COUNT_MAP[profile.days_per_week] ?? 3;
  const phase = PHASES.BUILDUP;
  const sequence = getWeekSequence(phase, slotCount);

  const baselineVelocity = getBaselineVelocity(profile);

  const today = new Date();
  const sessions = [];

  const useWeekdays = !!throwWeekdays(profile);
  // Slot 1 is the athlete's first throwing day (plan_start_date), the first day of the
  // program, however and whenever they signed up (CEO, 2026-12-19). A start date that
  // has already passed (setup paused for days) moves up to today.
  const todayStr = localDateOffset(0);
  const startDate = profile.plan_start_date && String(profile.plan_start_date).slice(0, 10) >= todayStr
    ? String(profile.plan_start_date).slice(0, 10)
    : todayStr;
  profile = { ...profile, plan_start_date: startDate };
  for (let i = 0; i < 7; i++) {
    const date = addDays(startDate, i);
    const dayPlan = useWeekdays ? plannedForDate(profile, date, phase) : null;
    const plannedType = dayPlan ? dayPlan.day_type : sequence[i] ?? DAY_TYPES.OFF;
    const hybridLetter = dayPlan?.hybrid ?? null;
    // Returning athletes do Moderate in the Long Toss slot until Moderate
    // has reached its cap (nobody has history yet, so it has not).
    const dayType = plannedType === DAY_TYPES.LONG_TOSS && shouldDeferLongToss(profile.shutdown, false)
      ? DAY_TYPES.MODERATE
      : plannedType;
    const isConfirmed = i < 2 && (useWeekdays || sequence[i]);
    // Opening targets come from the CEO's normal-day spec, scaled from the
    // athlete's own intake velocity (chart handoff). Athletes see both
    // velocity and distance targets regardless of radar access (locked).
    const target = isConfirmed && baselineVelocity
      ? (dayType === DAY_TYPES.MODERATE
          ? getModerateOpening(baselineVelocity, profile.shutdown, hybridLetter ? ROLE_BY_LETTER[hybridLetter] : moderateRole(i + 1, slotCount))
          : getNormalDayTarget(dayType, baselineVelocity))
      : null;

    // A long shutdown means the first week is built from the ground up: nothing opens
    // past the light-start distance (60 ft for 3+ weeks off), whatever the athlete's
    // maxes say. Maxes are only a reference for later (CEO, 2026-12-19).
    const lightFt = getLightStartDistance(profile.shutdown);
    if (target && lightFt != null) {
      const d = target.targetDistance ?? target.target_distance;
      if (d != null && Number(d) > lightFt) {
        if (target.targetDistance != null) target.targetDistance = lightFt; else target.target_distance = lightFt;
      }
    }

    sessions.push({
      profile_id: userId,
      slot_number: i + 1,
      scheduled_date: date,
      day_type: dayType,
      hybrid_role: hybridLetter,
      status: isConfirmed ? 'confirmed' : 'projected',
      target_distance: target?.targetDistance ?? target?.target_distance ?? null,
      target_velocity: target?.targetVelocity ?? target?.target_velocity ?? null,
      target_throw_count: target?.targetThrowCount ?? target?.target_throw_count ?? null,
      target_throw_count_min: target?.targetThrowCountMin ?? target?.target_throw_count_min ?? null,
      target_throw_count_max: target?.targetThrowCountMax ?? target?.target_throw_count_max ?? null,
    });
  }

  const { error: sessionsError } = await supabase.from('sessions').insert(sessions);
  if (sessionsError) throw sessionsError;

  // Beta: everyone starts at Build-up week 1, day 1 (CEO, 2026-10-21).
  // Intake-based tiering (getStartingWeek) is kept but switched off by
  // BETA_START_AT_WEEK_ONE. It never fast-tracks the real count of
  // completed Long Toss weeks required to exit Build-up.
  const startingWeek = BETA_START_AT_WEEK_ONE ? 1 : getStartingWeek(profile.shutdown);

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ phase, plan_start_date: startDate, week_in_phase: startingWeek, current_slot_number: 1, program_ready: true })
    .eq('id', userId);
  if (profileError) throw profileError;
}
