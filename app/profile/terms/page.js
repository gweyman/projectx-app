'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Board: Profile, terms and waiver. The wording itself is a placeholder until a lawyer writes it.
const fmt = (s) => (s ? new Date(s).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '—');

export default function TermsPage() {
  const { user, loading } = useRequireAuth();
  const [at, setAt] = useState(undefined);
  useEffect(() => {
    if (!user?.id) return;
    createClient().from('profiles').select('agreed_at').eq('id', user.id).maybeSingle().then(({ data }) => setAt(data?.agreed_at ?? null));
  }, [user?.id]);
  if (loading || at === undefined) return null;
  const row = (name, value) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, borderBottom: `1px solid ${colors.line}` }}>
      <span style={label}>{name}</span><span style={{ fontSize: 15 }}>{value}</span>
    </div>
  );
  return (
    <AppFrame>
      <Link href="/profile" style={{ ...label, textDecoration: 'none', color: colors.white }}>‹ PROFILE</Link>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: 55, lineHeight: 1, textTransform: 'uppercase' }}>Terms + waiver</h1>
      <div>
        {row('TERMS OF USE', fmt(at))}
        {row('PRIVACY POLICY', fmt(at))}
        {row('LIABILITY WAIVER', at ? `Signed ${fmt(at)}` : 'Not signed')}
        {row('HEALTH CHECK', fmt(at))}
      </div>
      <Link href="/terms" style={{ ...label, color: colors.white, textDecoration: 'underline' }}>READ THE FULL TEXT ›</Link>
      <div style={{ ...label, fontSize: 10, color: colors.muted }}>PLACEHOLDER · WORDING TO BE WRITTEN AND REVIEWED BY A LAWYER</div>
    </AppFrame>
  );
}
