'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import Screen, { Title, Underlined, bigButton, ErrorLine } from '@/components/Screen';
import { colors } from '@/lib/theme';

// Boards: Forgot password, then Forgot password: sent.
export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset` });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <Screen>
        <Title mt={34} size={64}>Check your<br />email</Title>
        <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>We sent a link to<br /><b style={{ fontWeight: 600 }}>{email.trim()}</b></div>
        <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 14 }}>Tap it to set a new password. Not there? Check your spam or junk folder.</div>
        <div style={{ marginTop: 'auto' }}><Link href="/login" style={bigButton(false)}>Back to log in</Link></div>
      </Screen>
    );
  }
  return (
    <Screen>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <Title mt={21} size={46}>Forgot your<br />password?</Title>
        <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 13 }}>Enter your email and we&apos;ll send you a link to set a new one.</div>
        <div style={{ marginTop: 13 }}>
          <Underlined label="EMAIL" type="email" value={email} onChange={setEmail} focus autoComplete="email" placeholder="alex@email.com" />
        </div>
        <ErrorLine>{error}</ErrorLine>
        <button type="submit" disabled={busy || !email.trim()} style={{ ...bigButton(busy || !email.trim()), marginTop: 34 }}>{busy ? 'Sending…' : 'Send link'}</button>
        <Link href="/login" style={{ marginTop: 21, textAlign: 'center', fontSize: 15, color: colors.white }}>Back to log in</Link>
      </form>
    </Screen>
  );
}
