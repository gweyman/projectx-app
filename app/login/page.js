'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';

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
  const [confirm, setConfirm] = useState('');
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
    if (mode === 'signup' && confirm !== password) {
      setError("The two passwords don't match.");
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
    const { data, error: signUpError } = await supabase.auth.signUp({ email: addr, password, options: { emailRedirectTo: `${window.location.origin}/auth/confirmed` } });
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
      router.push(`/check-email?email=${encodeURIComponent(addr)}`);
      return;
    }
    router.push('/onboarding');
    router.refresh();
  }

  const signup = mode === 'signup';
  const mono = { fontFamily: fonts.mono, fontWeight: 600, fontSize: '12px', letterSpacing: '0.08em', color: colors.white };
  const tab = (active) => ({
    fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.08em', textTransform: 'uppercase',
    color: colors.white, background: 'none', border: 'none', borderBottom: `3px solid ${active ? colors.tan : 'transparent'}`,
    padding: '0 0 8px', cursor: 'pointer',
  });
  const underline = (focus) => ({ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: focus ? `2px solid ${colors.blue}` : `1px solid ${colors.line}`, padding: '10px 0 9px' });
  const bare = { flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: colors.white, fontFamily: fonts.body, fontSize: '20px', padding: 0 };
  const showBtn = { background: 'none', border: 'none', cursor: 'pointer', padding: 0, ...mono, letterSpacing: '0.06em' };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body, padding: '48px 24px 32px', display: 'flex', flexDirection: 'column' }}
    >
      <Link href="/" style={{ textDecoration: 'none', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '30px', letterSpacing: '0.08em' }}>TRO</Link>

      <div role="tablist" style={{ display: 'flex', gap: '28px', marginTop: '36px', borderBottom: `1px solid ${colors.line}` }}>
        <button type="button" role="tab" aria-selected={!signup} onClick={() => switchMode('login')} style={tab(!signup)}>Log in</button>
        <button type="button" role="tab" aria-selected={signup} onClick={() => switchMode('signup')} style={tab(signup)}>Create account</button>
      </div>

      {signup ? (
        <h1 style={{ margin: '26px 0 0', fontFamily: fonts.display, fontWeight: 800, fontSize: '72px', lineHeight: 0.88, textTransform: 'uppercase' }}>
          Your arm.<br /><span style={{ color: colors.tan }}>Your plan.</span>
        </h1>
      ) : (
        <h1 style={{ margin: '30px 0 0', fontFamily: fonts.display, fontWeight: 800, fontSize: '56px', lineHeight: 0.92, textTransform: 'uppercase' }}>
          Welcome<br />back
        </h1>
      )}
      <div style={{ fontSize: '16px', lineHeight: 1.4, marginTop: signup ? '18px' : '12px' }}>
        {signup ? 'Make an account, answer a few questions, and get your first throw.' : "Log in to see today's throw."}
      </div>

      <label style={{ marginTop: '26px', display: 'block' }}>
        <div style={mono}>EMAIL</div>
        <div style={underline(signup)}>
          <input type="email" required autoComplete="email" placeholder={signup ? 'you@email.com' : 'alex@email.com'} value={email} onChange={(e) => setEmail(e.target.value)} style={bare} />
        </div>
      </label>

      <label style={{ marginTop: '26px', display: 'block' }}>
        <div style={mono}>PASSWORD</div>
        <div style={underline(!signup)}>
          <input
            type={showPw ? 'text' : 'password'}
            required
            autoComplete={signup ? 'new-password' : 'current-password'}
            placeholder={signup ? `${MIN_PASSWORD} or more characters` : ''}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={bare}
          />
          <button type="button" onClick={() => setShowPw((v) => !v)} style={showBtn}>{showPw ? 'HIDE' : 'SHOW'}</button>
        </div>
      </label>

      {signup && (
        <label style={{ marginTop: '26px', display: 'block' }}>
          <div style={mono}>CONFIRM PASSWORD</div>
          <div style={underline(false)}>
            <input type={showPw ? 'text' : 'password'} required autoComplete="new-password" placeholder="Type it again" value={confirm} onChange={(e) => setConfirm(e.target.value)} style={bare} />
          </div>
        </label>
      )}

      {!signup && (
        <Link href="/forgot" style={{ fontSize: '15px', marginTop: '18px', color: colors.white }}>Forgot your password?</Link>
      )}

      {signup && (
        <div style={{ display: 'flex', gap: '10px', marginTop: '34px' }}>
          {[['01', 'Account', true], ['02', 'Setup questions', false], ['03', 'First throw', false]].map(([n, t, on]) => (
            <div key={n} style={{ flex: 1, borderTop: `3px solid ${on ? colors.tan : colors.line}`, paddingTop: '8px' }}>
              <div style={{ ...mono, fontSize: '11px', letterSpacing: '0.06em' }}>{n}</div>
              <div style={{ fontSize: '14px', marginTop: '2px' }}>{t}</div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div role="alert" style={{ marginTop: '22px', padding: '10px 14px', border: `1px solid ${colors.error}`, borderRadius: '4px', fontSize: '14px', color: colors.error }}>
          {error}
        </div>
      )}
      {notice && (
        <div role="status" style={{ marginTop: '22px', padding: '10px 14px', border: `1px solid ${colors.edge}`, borderRadius: '4px', fontSize: '14px' }}>
          {notice}
        </div>
      )}

      <div style={{ marginTop: 'auto', paddingTop: '28px' }}>
        <button
          type="submit"
          disabled={loading}
          style={{ boxSizing: 'border-box', minHeight: '58px', width: '100%', border: 'none', borderRadius: '4px', backgroundColor: colors.blue, color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '25px', letterSpacing: '0.08em', textTransform: 'uppercase', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}
        >
          {loading ? (signup ? 'Creating…' : 'Logging in…') : signup ? 'Create account' : 'Log in'}
        </button>
      </div>
    </form>
  );
}
