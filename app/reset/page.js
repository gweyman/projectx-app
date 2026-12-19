'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import Screen, { Title, Underlined, bigButton, ErrorLine, mono } from '@/components/Screen';

const MIN = 8;

// Boards: Choose a new password, then Password updated. The link in the reset email lands here.
export default function ResetPage() {
  const [ready, setReady] = useState(false);
  const [linkError, setLinkError] = useState(null);
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const code = new URLSearchParams(window.location.search).get('code');
      try {
        if (code) {
          const { error: err } = await supabase.auth.exchangeCodeForSession(code);
          if (err) throw err;
        }
        const { data } = await supabase.auth.getUser();
        if (!data?.user) throw new Error('This link has expired or was already used. Ask for a new one.');
        if (active) setReady(true);
      } catch (e) {
        if (active) setLinkError(e.message);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const matches = pw.length > 0 && pw === again;
  const showBtn = (
    <button type="button" onClick={() => setShow((v) => !v)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, ...mono, letterSpacing: '0.06em' }}>{show ? 'HIDE' : 'SHOW'}</button>
  );

  async function save(e) {
    e.preventDefault();
    setError(null);
    if (pw.length < MIN) return setError(`Your password needs at least ${MIN} characters.`);
    if (!matches) return setError("The two passwords don't match.");
    setBusy(true);
    const { error: err } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (err) return setError(err.message);
    await createClient().auth.signOut();
    setDone(true);
  }

  if (done) {
    return (
      <Screen>
        <Title mt={55} size={64}>Password<br />updated</Title>
        <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>You can log in with your new password now.</div>
        <div style={{ marginTop: 'auto' }}><Link href="/login" style={bigButton(false)}>Log in</Link></div>
      </Screen>
    );
  }
  if (linkError) {
    return (
      <Screen>
        <Title mt={55}>Link<br />expired</Title>
        <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>{linkError}</div>
        <div style={{ marginTop: 'auto' }}><Link href="/forgot" style={bigButton(false)}>Send a new link</Link></div>
      </Screen>
    );
  }
  if (!ready) return <Screen><div style={{ marginTop: 55 }}>One moment…</div></Screen>;
  return (
    <Screen>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <Title>New<br />password</Title>
        <div style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 1.5, marginTop: 13 }}>Pick something at least {MIN} characters long.</div>
        <Underlined label="NEW PASSWORD" type={show ? 'text' : 'password'} value={pw} onChange={setPw} focus autoComplete="new-password" right={showBtn} />
        <Underlined label="CONFIRM PASSWORD" type={show ? 'text' : 'password'} value={again} onChange={setAgain} autoComplete="new-password" right={showBtn} />
        {again.length > 0 && <div style={{ ...mono, fontSize: 10, letterSpacing: '0.06em', color: matches ? colors.tan : colors.error, marginTop: 13 }}>{matches ? 'PASSWORDS MATCH' : "PASSWORDS DON'T MATCH"}</div>}
        <ErrorLine>{error}</ErrorLine>
        <div style={{ marginTop: 'auto', paddingTop: 28 }}>
          <button type="submit" disabled={busy} style={bigButton(busy)}>{busy ? 'Saving…' : 'Save password'}</button>
        </div>
      </form>
    </Screen>
  );
}
