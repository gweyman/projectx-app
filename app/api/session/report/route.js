import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runSessionReport, ReportError } from '@/lib/sessionReport';

// Server-only. Post-session report: records what the athlete did, runs the
// engine over history derived fresh from the sessions table, and advances
// the rolling 7-slot window. All numbers are re-validated here regardless of
// what the form allowed.
export async function POST(request) {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  try {
    const result = await runSessionReport(supabase, user.id, body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ReportError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err.message || 'Report failed.' }, { status: 500 });
  }
}
