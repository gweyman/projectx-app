'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Boards: Feedback, Feedback sent.
const KINDS = [['bug', 'BUG'], ['idea', 'IDEA'], ['other', 'OTHER']];

export default function FeedbackPage() {
  const { user, loading } = useRequireAuth();
  const [kind, setKind] = useState('bug');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  if (loading) return null;

  async function send() {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().from('feedback').insert({ profile_id: user.id, kind, message: text.trim(), device: navigator.userAgent.slice(0, 300) });
    setBusy(false);
    if (err) return setError("That didn't send. Check your connection and try again.");
    setSent(true);
  }

  if (sent) {
    return (
      <AppFrame>
        <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: '55px', lineHeight: 1, textTransform: 'uppercase' }}>Feedback sent</h1>
        <div style={label}>THANKS</div>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>Got it. We read every message and write back if we have questions.</p>
        <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '55px', borderRadius: '4px', backgroundColor: colors.blue, color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.08em' }}>BACK TO HOME</Link>
      </AppFrame>
    );
  }
  return (
    <AppFrame>
      <Link href="/help" style={{ ...label, textDecoration: 'none', color: colors.white }}>‹ HELP</Link>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: '55px', lineHeight: 1, textTransform: 'uppercase' }}>Send feedback</h1>
      <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>Found a bug or have an idea? Tell us. We read every one.</p>
      <div style={label}>WHAT IS IT?</div>
      <div style={{ display: 'flex', gap: '8px' }}>
        {KINDS.map(([v, l]) => (
          <button key={v} type="button" onClick={() => setKind(v)} style={{ flex: 1, height: '44px', borderRadius: '3px', border: `1px solid ${kind === v ? colors.blue : colors.edge}`, backgroundColor: kind === v ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.mono, fontWeight: 600, fontSize: '12px', letterSpacing: '0.08em', cursor: 'pointer' }}>{l}</button>
        ))}
      </div>
      <div style={label}>YOUR MESSAGE</div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} placeholder="What happened, or what would make this better?" rows={6} style={{ width: '100%', boxSizing: 'border-box', padding: '12px', backgroundColor: 'transparent', border: `1px solid ${colors.edge}`, borderRadius: '3px', color: colors.white, fontFamily: fonts.body, fontSize: '16px', resize: 'vertical' }} />
      <div style={{ ...label, fontSize: '10px' }}>WE ATTACH YOUR DEVICE. NOTHING ELSE.</div>
      {error && <div role="alert" style={{ color: colors.error, fontSize: '14px' }}>{error}</div>}
      <button type="button" onClick={send} disabled={busy || !text.trim()} style={{ height: '55px', border: 'none', borderRadius: '4px', backgroundColor: colors.blue, color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '26px', letterSpacing: '0.08em', opacity: busy || !text.trim() ? 0.6 : 1, cursor: 'pointer' }}>{busy ? 'SENDING…' : 'SEND'}</button>
    </AppFrame>
  );
}
