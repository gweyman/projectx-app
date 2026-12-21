'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { postJson } from '@/lib/dayTypes';
import { nameMatches } from '@/lib/intake';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Cleared to throw. Records the doctor clearance and lifts the stop message so the athlete
// can carry on. A step-down plan after a stop is still undecided (CEO), so none is added.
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
    try {
      await postJson('/api/cleared', {});
      setDone(true);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }
  if (done) {
    return (
      <Flow>
        <div style={mono}>THANK YOU</div>
        <h1 style={bigTitle(52)}>Got it</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>We saved that you&apos;ve been cleared. Your plan picks up from here. Head home to move past your rest days and get back to your next session. We&apos;ll tell you when it is.</p>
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
      <div style={{ ...mono, fontSize: 10, color: colors.muted }}>YOUR PLAN CARRIES ON FROM WHERE IT STOPPED · PLACEHOLDER WORDING</div>
      {err && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{err}</div>}
      <div style={{ marginTop: 'auto' }}><button type="button" disabled={!valid || busy} onClick={save} style={redBtn(!valid || busy)}>{busy ? 'Saving…' : 'Resume my plan'}</button></div>
    </Flow>
  );
}
