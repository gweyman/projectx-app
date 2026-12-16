import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runMarkUnavailable, ReportError } from '@/lib/sessionReport';

// Server-only. "I can't throw today": skips the current slot as unavailable (no pass, no miss),
// trims the next throwing day by 8%, and advances
// the rolling 7-slot window. Nothing is reshuffled.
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
    const result = await runMarkUnavailable(supabase, user.id, body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ReportError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err.message || 'Report failed.' }, { status: 500 });
  }
}
