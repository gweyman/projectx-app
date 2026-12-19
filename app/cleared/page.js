'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { nameMatches } from '@/lib/intake';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Cleared to throw. What plan comes next is NOT decided yet (CEO), so this
// records the confirmation and says so plainly. It does not change the plan.
export default function ClearedPage() {
  const { user, loading } = useRequireAuth();
  const [name, setName] = useState('');
  const [typed, setTyped] = useState('');
  const [ok, setOk] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user?.id) return;
    createClient().from('profiles').select('first_name, last_name').eq('id', user.id).maybeSingle().then(({ data }) => setName(`${data?.first_name ?? ''} ${data?.last_name ?? ''}`.trim()));
  }, [user?.id]);
  if (loading) return null;
  const valid = ok && name && nameMatches(typed, name);
  async function save() {
    setBusy(true); setErr(null);
    const { error } = await createClient().from('profiles').update({ doctor_cleared: true }).eq('id', user.id);
    setBusy(false);
    if (error) return setErr(error.message);
    setDone(true);
  }
  if (done) {
    return (
      <Flow>
        <div style={mono}>THANK YOU</div>
        <h1 style={bigTitle(52)}>Got it</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>We saved that you&apos;ve been cleared. What your plan looks like after a stop is not set up yet, so you stay off until we have it ready. We&apos;ll tell you when it is.</p>
        <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
      </Flow>
    );
  }
  return (
    <Flow>
      <div style={mono}>BEFORE YOU THROW AGAIN</div>
      <h1 style={bigTitle(52)}>Are you<br />cleared?</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Confirm that a doctor or other qualified medical professional has cleared you to throw.</p>
      <button type="button" onClick={() => setOk(!ok)} style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'none', border: 'none', color: colors.white, textAlign: 'left', cursor: 'pointer', padding: 0, fontSize: 16 }}>
        <span style={{ width: 28, height: 28, boxSizing: 'border-box', border: `1px solid ${ok ? colors.blue : colors.edge}`, backgroundColor: ok ? colors.blue : 'transparent', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{ok ? '✓' : ''}</span>
        A doctor has cleared me to exercise and throw.
      </button>
      <label style={{ display: 'block' }}>
        <div style={mono}>TYPE YOUR FULL NAME TO CONFIRM</div>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={name} style={{ width: '100%', boxSizing: 'border-box', marginTop: 6, background: 'transparent', border: 'none', borderBottom: `2px solid ${colors.blue}`, color: colors.white, fontFamily: fonts.body, fontSize: 20, padding: '8px 0', outline: 'none' }} />
      </label>
      <div style={{ ...mono, fontSize: 10, color: colors.muted }}>WHAT PLAN COMES NEXT IS NOT DECIDED YET · PLACEHOLDER</div>
      {err && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{err}</div>}
      <div style={{ marginTop: 'auto' }}><button type="button" disabled={!valid || busy} onClick={save} style={redBtn(!valid || busy)}>{busy ? 'Saving…' : 'Resume my plan'}</button></div>
    </Flow>
  );
}
