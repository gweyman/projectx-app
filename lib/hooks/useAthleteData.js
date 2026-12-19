'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabaseClient';

// Loads the signed-in athlete's profile and their current 7-slot window.
// Row-level security scopes every query to the athlete's own rows.
export function useAthleteData(userId) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    profile: null,
    slots: [],
    lastSoreness: null,
    daysThrown: 0,
  });

  const load = useCallback(async () => {
    if (!userId) return;
    const supabase = createClient();

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('first_name, phase, week_in_phase, current_slot_number, velocity, days_per_week, available_days, prev_days_per_week, days_change_slot, program_ready, mound_distance_ft, top_velocity_mph, long_toss_max_ft')
      .eq('id', userId)
      .maybeSingle();
    if (profileError) {
      setState((s) => ({ ...s, loading: false, error: profileError.message }));
      return;
    }
    if (!profile || !profile.program_ready) {
      setState({ loading: false, error: null, profile: profile ?? null, slots: [], lastSoreness: null });
      return;
    }

    const cur = profile.current_slot_number ?? 1;
    const [{ data: slots, error: slotsError }, { data: last }, { count: thrown }] = await Promise.all([
      supabase
        .from('sessions')
        .select('*')
        .eq('profile_id', userId)
        .gte('slot_number', cur)
        .lt('slot_number', cur + 7)
        .order('slot_number', { ascending: true }),
      supabase
        .from('sessions')
        .select('soreness')
        .eq('profile_id', userId)
        .eq('status', 'completed')
        .not('soreness', 'is', null)
        .order('slot_number', { ascending: false })
        .limit(1),
      supabase
        .from('sessions')
        .select('id', { count: 'exact', head: true })
        .eq('profile_id', userId)
        .eq('status', 'completed'),
    ]);
    if (slotsError) {
      setState((s) => ({ ...s, loading: false, error: slotsError.message }));
      return;
    }
    setState({
      loading: false,
      error: null,
      profile,
      slots: slots ?? [],
      lastSoreness: last?.[0]?.soreness ?? null,
      daysThrown: thrown ?? 0,
    });
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const today = state.slots.find((s) => s.slot_number === (state.profile?.current_slot_number ?? 1)) ?? null;
  return { ...state, today, reload: load };
}
