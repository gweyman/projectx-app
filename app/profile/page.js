'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { phaseLabel } from '@/lib/dayTypes';
import { colors, fonts, label, box, display, btnDark, btnOutline } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

function Row({ name, value, first }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', padding: '13px 0', borderTop: first ? 'none' : `1px solid ${colors.lineOnBlue}` }}>
      <span style={{ fontSize: '15px', color: colors.onBlueMuted }}>{name}</span>
      <span style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '15px', textAlign: 'right' }}>{value ?? '—'}</span>
    </div>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile } = useAthleteData(user?.id);
  const [extra, setExtra] = useState(null);
  const [signingOut, setSigningOut] = useState(false);

  // A few intake answers that the shared hook does not load.
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    createClient()
      .from('profiles')
      .select('goal, game_date')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setExtra(data ?? {});
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (authLoading || loading || extra === null) return null;

  async function signOut() {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const name = profile?.first_name ?? null;

  return (
    <AppFrame phaseLabel={profile?.program_ready ? phaseLabel(profile.phase, profile.week_in_phase) : null}>
      <h1 style={{ ...display('64px'), marginTop: '8px' }}>Profile</h1>

      <div style={{ ...box, padding: '12px 20px 20px' }}>
        <Row first name="Name" value={name} />
        <Row name="Email" value={user?.email} />
        <Row name="Throwing days" value={profile?.days_per_week} />
        <Row name="Intake velocity" value={profile?.velocity} />
        <Row name="Goal" value={extra.goal} />
        <Row name="First game" value={extra.game_date} />
      </div>

      {!profile?.program_ready && (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={label}>Setup</div>
          <p style={{ margin: 0, fontSize: '16px' }}>Your program isn&apos;t set up yet.</p>
          <Link href="/onboarding" style={btnDark(false)}>Finish setup</Link>
        </div>
      )}

      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={label}>Account</div>
        <button type="button" disabled={signingOut} onClick={signOut} style={{ ...btnOutline, opacity: signingOut ? 0.5 : 1 }}>
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </AppFrame>
  );
}
