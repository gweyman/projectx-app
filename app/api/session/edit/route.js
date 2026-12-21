import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runEditSession, ReportError } from '@/lib/sessionReport';

export async function POST(request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  let body = {};
  try { body = await request.json(); } catch { /* no body */ }
  try {
    return NextResponse.json(await runEditSession(supabase, user.id, body));
  } catch (err) {
    if (err instanceof ReportError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: err.message || 'Request failed.' }, { status: 500 });
  }
}
