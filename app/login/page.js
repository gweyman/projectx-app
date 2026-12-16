'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, box, btnDark, input } from '@/lib/theme';

const MIN_PASSWORD = 8;

// One page for both: "Log in" and "Create account". Creating an account only
// asks for an email and a password, so we have the athlete's email even if they
// never finish the setup questions. They can log back in and carry on.
export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('mode') === 'signup') setMode('signup');
  }, []);

  function switchMode(next) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const addr = email.trim();

    if (mode === 'signup' && password.length < MIN_PASSWORD) {
      setError(`Your password needs at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setLoading(true);

    if (mode === 'login') {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: addr, password });
      setLoading(false);
      if (signInError) {
        const m = signInError.message || '';
        setError(
          m === 'Invalid login credentials'
            ? 'Incorrect email or password.'
            : /not confirmed/i.test(m)
            ? 'Please confirm your email first. Check your inbox for the link, then log in.'
            : m
        );
        return;
      }
      router.push('/dashboard');
      router.refresh();
      return;
    }

    // --- create account ---
    const { data, error: signUpError } = await supabase.auth.signUp({ email: addr, password });
    if (signUpError) {
      setLoading(false);
      if (/already registered|already been registered/i.test(signUpError.message || '')) {
        setMode('login');
        setError('That email already has an account. Log in with it instead.');
      } else {
        setError(signUpError.message);
      }
      return;
    }

    let hasSession = !!data?.session;
    if (!hasSession) {
      // "Confirm email" is on, or this is a repeat sign-up. Try a normal sign-in.
      const { data: signIn } = await supabase.auth.signInWithPassword({ email: addr, password });
      hasSession = !!signIn?.session;
    }
    setLoading(false);
    if (!hasSession) {
      setNotice('Almost there. Check your email for a confirmation link, then come back here and log in to finish setting up.');
      return;
    }
    router.push('/onboarding');
    router.refresh();
  }

  const field = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', fontWeight: 600, color: colors.onBlueMuted };
  const signup = mode === 'signup';
  const tab = (active) => ({
    flex: 1, minHeight: '44px', cursor: 'pointer', fontFamily: fonts.display, fontWeight: 800, fontSize: '18px', letterSpacing: '0.08em', textTransform: 'uppercase',
    border: 'none', borderBottom: `3px solid ${active ? colors.amber : 'transparent'}`, backgroundColor: 'transparent', color: active ? colors.white : colors.onBlueMuted,
  });

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.black, color: colors.white, display: 'flex', alignItems: 'center', padding: '40px 20px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '430px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Link href="/" style={{ textDecoration: 'none', color: colors.white }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '96px', lineHeight: 0.85, letterSpacing: '0.04em' }}>TRO</div>
          </Link>
          <div style={{ fontSize: '16px', color: colors.muted }}>
            {signup ? 'Start with your email. The setup questions come next, and you can finish them later.' : "Log in to see today's throw."}
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ ...box, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div role="tablist" style={{ display: 'flex', borderBottom: `1px solid ${colors.lineOnBlue}`, marginBottom: '4px' }}>
            <button type="button" role="tab" aria-selected={!signup} onClick={() => switchMode('login')} style={tab(!signup)}>Log in</button>
            <button type="button" role="tab" aria-selected={signup} onClick={() => switchMode('signup')} style={tab(signup)}>Create account</button>
          </div>
          <label style={field}>
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
          </label>
          <label style={field}>
            Password
            <input
              type={showPw ? 'text' : 'password'}
              required
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={input}
            />
            <span style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 400, fontSize: '13px' }}>
              <span>{signup ? `At least ${MIN_PASSWORD} characters` : ''}</span>
              <button type="button" onClick={() => setShowPw((v) => !v)} style={{ background: 'none', border: 'none', color: colors.onBlueMuted, textDecoration: 'underline', cursor: 'pointer', fontSize: '13px', padding: 0 }}>
                {showPw ? 'Hide password' : 'Show password'}
              </button>
            </span>
          </label>
          {error && (
            <div role="alert" style={{ padding: '10px 14px', border: `1px solid ${colors.amber}`, borderRadius: '4px', fontSize: '14px', color: colors.amber }}>
              {error}
            </div>
          )}
          {notice && (
            <div role="status" style={{ padding: '10px 14px', border: `1px solid ${colors.lineOnBlue}`, borderRadius: '4px', fontSize: '14px', color: colors.white }}>
              {notice}
            </div>
          )}
          <button type="submit" disabled={loading} style={{ ...btnDark(loading), marginTop: '6px' }}>
            {loading ? (signup ? 'Creating…' : 'Logging in…') : signup ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p style={{ margin: 0, textAlign: 'center', fontSize: '15px', color: colors.muted }}>
          {signup ? 'Already have an account? ' : 'New here? '}
          <button type="button" onClick={() => switchMode(signup ? 'login' : 'signup')} style={{ background: 'none', border: 'none', color: colors.white, fontWeight: 600, textDecoration: 'underline', cursor: 'pointer', fontSize: '15px', padding: 0 }}>
            {signup ? 'Log in' : 'Create an account'}
          </button>
        </p>
      </div>
    </div>
  );
}
