'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Board: Profile, email. Supabase emails a link to the new address; the change applies once it is tapped.
export default function ProfileEmailPage() {
  const { user, loading } = useRequireAuth();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  if (loading) return null;
  async function save() {
    setBusy(true); setErr(null); setMsg(null);
    const { error } = await createClient().auth.updateUser({ email: email.trim() }, { emailRedirectTo: `${window.location.origin}/dashboard` });
    setBusy(false);
    if (error) return setErr(error.message);
    setMsg(`We sent a link to ${email.trim()}. Your email changes once you tap it.`);
  }
  return (
    <AppFrame>
      <Link href="/profile" style={{ ...label, textDecoration: 'none', color: colors.white }}>‹ PROFILE</Link>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: 55, lineHeight: 1, textTransform: 'uppercase' }}>Email</h1>
      <div><div style={label}>CURRENT</div><div style={{ fontSize: 18, marginTop: 6 }}>{user?.email}</div></div>
      <label style={{ display: 'block' }}>
        <div style={label}>NEW EMAIL</div>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@email.com" style={{ width: '100%', boxSizing: 'border-box', marginTop: 6, background: 'transparent', border: 'none', borderBottom: `2px solid ${colors.blue}`, color: colors.white, fontFamily: fonts.body, fontSize: 20, padding: '8px 0', outline: 'none' }} />
      </label>
      <div style={{ ...label, fontSize: 10, color: colors.muted }}>WE EMAIL A LINK TO THE NEW ADDRESS. YOUR EMAIL CHANGES ONCE YOU TAP IT.</div>
      {msg && <div role="status" style={{ fontSize: 14, color: colors.tan }}>{msg}</div>}
      {err && <div role="alert" style={{ fontSize: 14, color: colors.error }}>{err}</div>}
      <button type="button" disabled={busy || !email.includes('@')} onClick={save} style={{ height: 55, border: 'none', borderRadius: 4, backgroundColor: colors.blue, color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.08em', opacity: busy || !email.includes('@') ? 0.5 : 1, cursor: 'pointer' }}>{busy ? 'SENDING…' : 'SAVE'}</button>
    </AppFrame>
  );
}
