'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { phaseLabel, postJson } from '@/lib/dayTypes';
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
  const [untouched, setUntouched] = useState(false);
  const [redoing, setRedoing] = useState(false);
  const [redoError, setRedoError] = useState(null);

  // A few intake answers that the shared hook does not load.
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    createClient()
      .from('profiles')
      .select('goal, game_date, arm, position, level, season_status, shutdown, top_velocity_mph, long_toss_max_ft')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setExtra(data ?? {});
      });
    // Has this athlete logged, skipped or checked in on anything yet?
    createClient()
      .from('sessions')
      .select('id')
      .eq('profile_id', user.id)
      .or('status.in.(completed,skipped_unavailable,skipped_soreness),pre_soreness.not.is.null')
      .limit(1)
      .then(({ data }) => {
        if (active) setUntouched((data ?? []).length === 0);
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

  async function redoSetup() {
    setRedoing(true);
    setRedoError(null);
    try {
      await postJson('/api/plan/reset', {});
      router.push('/onboarding');
      router.refresh();
    } catch (e) {
      setRedoError(e.message);
      setRedoing(false);
    }
  }

  const name = profile?.first_name ?? null;
  const seasonText = { in_season: 'In season', between_seasons: 'Between seasons', shut_down: 'Shut down' };

  return (
    <AppFrame phaseLabel={profile?.program_ready ? phaseLabel(profile.phase, profile.week_in_phase) : null}>
      <h1 style={{ ...display('64px'), marginTop: '8px' }}>Profile</h1>

      <div style={{ ...box, padding: '12px 20px 20px' }}>
        <Row first name="Name" value={name} />
        <Row name="Email" value={user?.email} />
        <Row name="Throwing days" value={profile?.days_per_week} />
        <Row name="Arm" value={extra.arm} />
        <Row name="Position" value={extra.position} />
        <Row name="Level" value={extra.level} />
        <Row name="Season" value={seasonText[extra.season_status] ?? extra.season_status} />
        <Row name="Time off" value={extra.shutdown} />
        <Row name="Top velocity" value={extra.top_velocity_mph != null ? `${extra.top_velocity_mph} mph` : profile?.velocity} />
        <Row name="Long toss max" value={extra.long_toss_max_ft != null ? `${extra.long_toss_max_ft} ft` : null} />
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

      {profile?.program_ready && untouched && (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={label}>Setup</div>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>
            Something wrong in your answers? You haven&apos;t trained yet, so you can redo your setup and we&apos;ll rebuild your first week.
          </p>
          {redoError && <p style={{ margin: 0, fontSize: '14px', color: colors.amber }}>{redoError}</p>}
          <button type="button" disabled={redoing} onClick={redoSetup} style={{ ...btnOutline, opacity: redoing ? 0.5 : 1 }}>
            {redoing ? 'Resetting…' : 'Redo my setup'}
          </button>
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
