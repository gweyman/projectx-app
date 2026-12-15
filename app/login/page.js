'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, box, btnDark, input } from '@/lib/theme';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? 'Incorrect email or password.'
          : signInError.message
      );
      return;
    }

    router.push('/dashboard');
    router.refresh();
  }

  const field = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', fontWeight: 600, color: colors.onBlueMuted };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.black, color: colors.white, display: 'flex', alignItems: 'center', padding: '40px 20px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '430px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '36px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Link href="/" style={{ textDecoration: 'none', color: colors.white }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '96px', lineHeight: 0.85, letterSpacing: '0.04em' }}>TRO</div>
          </Link>
          <div style={{ fontSize: '16px', color: colors.muted }}>Log in to see today&apos;s throw.</div>
        </div>

        <form onSubmit={handleSubmit} style={{ ...box, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <label style={field}>
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
          </label>
          <label style={field}>
            Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} style={input} />
          </label>
          {error && (
            <div role="alert" style={{ padding: '10px 14px', border: `1px solid ${colors.amber}`, borderRadius: '4px', fontSize: '14px', color: colors.amber }}>
              {error}
            </div>
          )}
          <button type="submit" disabled={loading} style={{ ...btnDark(loading), marginTop: '6px' }}>
            {loading ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p style={{ margin: 0, textAlign: 'center', fontSize: '15px', color: colors.muted }}>
          New here? <Link href="/onboarding" style={{ color: colors.white, fontWeight: 600 }}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}
