// What an athlete can change after setup, and the checks for it.
// Top velocity and long toss max are NOT here: those can only be raised (checkNumbers).
import { ARM_OPTIONS, POSITION_OPTIONS, LEVEL_OPTIONS, GOAL_OPTIONS, EQUIPMENT_OPTIONS, MOUND_OPTIONS, moundFeet } from './intake';

export const EDITABLE_COLUMNS = ['first_name', 'last_name', 'arm', 'position', 'level', 'goal', 'mound_distance_ft', 'equipment', 'game_date', 'notes'];

/** form -> the columns to save, or { error } when something is missing or not allowed. */
export function checkProfileEdit(f) {
  if (!f.firstName?.trim()) return { error: 'Enter your first name.' };
  if (!f.lastName?.trim()) return { error: 'Enter your last name.' };
  if (!ARM_OPTIONS.includes(f.arm)) return { error: 'Choose your throwing arm.' };
  if (!POSITION_OPTIONS.includes(f.position)) return { error: 'Choose your position.' };
  if (!LEVEL_OPTIONS.includes(f.level)) return { error: 'Choose your level.' };
  if (!GOAL_OPTIONS.includes(f.goal)) return { error: 'Choose a goal.' };
  if (f.gameDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.gameDate)) return { error: 'Enter the game date as a date.' };
  if (f.moundFt && !MOUND_OPTIONS.some((o) => o.value === String(f.moundFt))) return { error: 'Choose your mound distance.' };
  const equipment = (f.equipment ?? []).filter((e) => EQUIPMENT_OPTIONS.includes(e));
  return {
    update: {
      first_name: f.firstName.trim(),
      last_name: f.lastName.trim(),
      arm: f.arm,
      position: f.position,
      level: f.level,
      goal: f.goal,
      mound_distance_ft: moundFeet(f.moundFt),
      equipment,
      game_date: f.gameDate || null,
      notes: f.notes?.trim() || null,
    },
  };
}

/**
 * Numbers can only go UP: once an athlete has trained, a lower number would
 * quietly lower what the program asks of them. Blank = leave as is.
 */
export function checkNumbers({ velocity, longToss }, current) {
  const update = {};
  if (velocity !== '' && velocity != null) {
    const v = Number(velocity);
    if (!Number.isInteger(v) || v < 55 || v > 105) return { error: 'Top velocity must be a whole number from 55 to 105 mph.' };
    if (current.top_velocity_mph != null && v <= Number(current.top_velocity_mph)) return { error: `Your top velocity is already ${current.top_velocity_mph} mph. Enter a higher number.` };
    update.top_velocity_mph = v;
  }
  if (longToss !== '' && longToss != null) {
    const d = Number(longToss);
    if (!Number.isInteger(d) || d < 60 || d > 400) return { error: 'Long toss must be a whole number of feet from 60 to 400.' };
    if (current.long_toss_max_ft != null && d <= Number(current.long_toss_max_ft)) return { error: `Your long toss max is already ${current.long_toss_max_ft} ft. Enter a longer throw.` };
    update.long_toss_max_ft = d;
  }
  if (!Object.keys(update).length) return { error: 'Enter a new number first.' };
  return { update };
}
