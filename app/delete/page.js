'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Boards: Delete account, Account deleted.
export default function DeletePage() {
  const router = useRouter();
  const { loading } = useRequireAuth();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  if (loading) return null;
  async function remove() {
    setBusy(true); setErr(null);
    const sb = createClient();
    const { error } = await sb.rpc('delete_my_account');
    if (error) {
      setBusy(false);
      return setErr(/delete_my_account|function/i.test(error.message) ? "Account deletion isn't switched on yet. Email support@tro.app and we'll remove it." : error.message);
    }
    await sb.auth.signOut();
    router.push('/deleted');
  }
  const ready = typed.trim().toUpperCase() === 'DELETE';
  return (
    <AppFrame>
      <Link href="/profile" style={{ ...label, textDecoration: 'none', color: colors.white }}>‹ PROFILE</Link>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: 52, lineHeight: 0.95, textTransform: 'uppercase' }}>Delete your account?</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>This permanently removes your profile, your plan and your whole session history. It can&apos;t be undone.</p>
      <label style={{ display: 'block' }}>
        <div style={label}>TYPE DELETE TO CONFIRM</div>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" style={{ width: '100%', boxSizing: 'border-box', marginTop: 6, background: 'transparent', border: 'none', borderBottom: `2px solid ${colors.blue}`, color: colors.white, fontFamily: fonts.body, fontSize: 20, padding: '8px 0', outline: 'none' }} />
      </label>
      {err && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{err}</div>}
      <button type="button" disabled={!ready || busy} onClick={remove} style={{ height: 55, border: 'none', borderRadius: 4, backgroundColor: colors.blue, color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 24, letterSpacing: '0.08em', opacity: !ready || busy ? 0.5 : 1, cursor: 'pointer' }}>{busy ? 'DELETING…' : 'DELETE MY ACCOUNT'}</button>
      <Link href="/profile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 55, border: `2px solid ${colors.white}`, borderRadius: 4, color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: 24, letterSpacing: '0.08em' }}>KEEP MY ACCOUNT</Link>
    </AppFrame>
  );
}
