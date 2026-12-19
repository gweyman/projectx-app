'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { EQUIPMENT_OPTIONS } from '@/lib/intake';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Board: Profile, gear.
export default function GearPage() {
  const router = useRouter();
  const { user, loading } = useRequireAuth();
  const [gear, setGear] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => {
    if (!user?.id) return;
    createClient().from('profiles').select('equipment').eq('id', user.id).maybeSingle().then(({ data }) => setGear(data?.equipment ?? []));
  }, [user?.id]);
  if (loading || gear === null) return null;
  const toggle = (v) => setGear((g) => (g.includes(v) ? g.filter((x) => x !== v) : [...g, v]));
  async function save() {
    setBusy(true); setErr(null);
    const { error } = await createClient().from('profiles').update({ equipment: gear.filter((e) => EQUIPMENT_OPTIONS.includes(e)) }).eq('id', user.id);
    setBusy(false);
    if (error) return setErr(`We couldn't save that: ${error.message}`);
    router.push('/profile');
  }
  return (
    <AppFrame>
      <Link href="/profile" style={{ ...label, textDecoration: 'none', color: colors.white }}>‹ PROFILE</Link>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: 55, lineHeight: 1, textTransform: 'uppercase' }}>Gear</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {EQUIPMENT_OPTIONS.map((o) => {
          const on = gear.includes(o);
          return <button key={o} type="button" aria-pressed={on} onClick={() => toggle(o)} style={{ height: 44, padding: '0 16px', borderRadius: 3, border: `1px solid ${on ? colors.blue : colors.edge}`, backgroundColor: on ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.mono, fontWeight: 600, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer' }}>{o}</button>;
        })}
      </div>
      {err && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{err}</div>}
      <button type="button" disabled={busy} onClick={save} style={{ height: 55, border: 'none', borderRadius: 4, backgroundColor: colors.blue, color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.08em', opacity: busy ? 0.6 : 1, cursor: 'pointer' }}>{busy ? 'SAVING…' : 'SAVE'}</button>
    </AppFrame>
  );
}
