import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateInitialPlan } from '@/lib/planGenerator';
import { REQUIRED_STEPS } from '@/lib/intake';

// Server-only. This is the boundary that keeps the algorithm engine
// (and the Jaeger chart specifically — "backend only, never expose to
// athletes") out of the browser bundle entirely. Nothing in this file
// or anything it imports may be reachable from a 'use client' component.
export async function POST() {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  }

  // Pull the intake answers back from the profile row the client just
  // saved, rather than trusting a client-sent payload for anything that
  // feeds the algorithm.
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('days_per_week, velocity, pulldown, program_ready, intake_step, adult_confirmed, healthy_confirmed, agreed_at')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
  }

  if (profile.program_ready) {
    // Plan already generated — don't double-insert a second 7-day window
    // (e.g. the athlete hit back/refresh after success).
    return NextResponse.json({ ok: true, alreadyGenerated: true });
  }

  // The plan is built from the setup answers, so steps 1-4 must be saved first.
  if ((profile.intake_step ?? 0) < REQUIRED_STEPS || !profile.days_per_week) {
    return NextResponse.json({ error: 'Finish the setup questions first.' }, { status: 409 });
  }

  // The health check and agreements must be done, and the athlete must be an
  // adult who is healthy or cleared by a doctor. The server checks this itself.
  if (!profile.agreed_at || !profile.adult_confirmed || !profile.healthy_confirmed) {
    return NextResponse.json({ error: 'Finish the health check and agreements first.' }, { status: 409 });
  }

  try {
    await generateInitialPlan(supabase, user.id, profile);
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Plan generation failed.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
