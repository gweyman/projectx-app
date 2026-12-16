// An athlete has "trained" once any slot was logged, skipped, or arm-checked.
// Until then their generated week can be thrown away and rebuilt from a new intake.

export async function hasTrained(supabase, userId) {
  const { data, error } = await supabase
    .from('sessions')
    .select('id')
    .eq('profile_id', userId)
    .or('status.in.(completed,skipped_unavailable,skipped_soreness),pre_soreness.not.is.null')
    .limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function resetProgram(supabase, userId) {
  const { error: delError } = await supabase.from('sessions').delete().eq('profile_id', userId);
  if (delError) throw delError;
  const { error } = await supabase
    .from('profiles')
    .update({ program_ready: false, phase: null, week_in_phase: null, current_slot_number: null })
    .eq('id', userId);
  if (error) throw error;
}
