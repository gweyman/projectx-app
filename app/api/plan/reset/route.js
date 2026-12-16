import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hasTrained, resetProgram } from '@/lib/planReset';

// Server-only. "Redo my setup": clears a program that has never been trained
// on, so the athlete can answer the intake again. Refused once they have
// logged, skipped or checked in on any session (nothing real is ever deleted).
export async function POST() {
  const supabase = await createClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  }

  try {
    if (await hasTrained(supabase, user.id)) {
      return NextResponse.json(
        { error: "You've already started training, so setup can't be redone yet." },
        { status: 409 }
      );
    }
    await resetProgram(supabase, user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Reset failed.' }, { status: 500 });
  }
}
