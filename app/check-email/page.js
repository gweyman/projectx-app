'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import Screen, { mono, ErrorLine } from '@/components/Screen';

const WAIT = 30;

// Board: Check email. Shown after Create account when the account needs its email confirmed.
export default function CheckEmailPage() {
  const [email, setEmail] = useState('');
  const [left, setLeft] = useState(WAIT);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setEmail(new URLSearchParams(window.location.search).get('email') || '');
  }, []);

  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  async function resend() {
    if (left > 0 || !email) return;
    setError(null);
    setMsg(null);
    const { error: err } = await createClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/auth/confirmed` } });
    if (err) {
      setError(err.message);
      return;
    }
    setMsg('Sent. Check your inbox.');
    setLeft(WAIT);
  }

  const step = (n, t, on) => (
    <div key={n} style={{ flex: 1, borderTop: `3px solid ${on ? colors.tan : colors.line}`, paddingTop: 8 }}>
      <div style={{ ...mono, fontSize: 11, letterSpacing: '0.06em' }}>{n}</div>
      <div style={{ fontSize: 14, marginTop: 2 }}>{t}</div>
    </div>
  );

  return (
    <Screen>
      <div style={{ ...mono, marginTop: 40 }}>STEP 1 OF 3 · ACCOUNT</div>
      <h1 style={{ margin: '14px 0 0', fontFamily: fonts.display, fontWeight: 800, fontSize: 64, lineHeight: 0.9, textTransform: 'uppercase' }}>
        Check your<br /><span style={{ color: colors.tan }}>email</span>
      </h1>
      <div style={{ fontSize: 18, lineHeight: 1.45, marginTop: 20 }}>We sent a link to<br /><b style={{ fontWeight: 600 }}>{email || 'your email'}</b></div>
      <div style={{ fontSize: 16, lineHeight: 1.45, marginTop: 14 }}>Tap the link to confirm your account. It takes you straight to your setup questions.</div>
      <div style={{ borderTop: `1px solid ${colors.line}`, marginTop: 32, paddingTop: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 15 }}>Not there? Check your spam or junk folder.</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" onClick={resend} disabled={left > 0} style={{ background: 'none', border: 'none', padding: 0, color: colors.white, fontSize: 15, textDecoration: 'underline', cursor: left > 0 ? 'default' : 'pointer', opacity: left > 0 ? 0.6 : 1 }}>
            Send the email again
          </button>
          {left > 0 && <div style={mono}>AVAILABLE IN {left}S</div>}
        </div>
        {msg && <div style={{ fontSize: 14 }}>{msg}</div>}
        <ErrorLine>{error}</ErrorLine>
        <Link href="/login?mode=signup" style={{ color: colors.white, fontSize: 15 }}>Wrong email? Start over</Link>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 'auto', paddingTop: 28 }}>
        {step('01', 'Account', true)}{step('02', 'Setup questions', false)}{step('03', 'First throw', false)}
      </div>
    </Screen>
  );
}
