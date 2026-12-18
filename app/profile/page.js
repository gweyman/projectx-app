'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { phaseLabel, postJson } from '@/lib/dayTypes';
import { weekdaysText, checkWeekdays } from '@/lib/weekdays';
import { moundLabel } from '@/lib/intake';
import WeekdayPicker from '@/components/WeekdayPicker';
import { checkNumbers } from '@/lib/profileEdit';
import { colors, fonts, label, box, display, btnDark, btnOutline, input } from '@/lib/theme';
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
  const [days, setDays] = useState(null); // picked weekdays; null until the athlete starts editing
  const [daysMsg, setDaysMsg] = useState(null);
  const [daysBusy, setDaysBusy] = useState(false);
  const [nums, setNums] = useState({ velocity: '', longToss: '' });
  const [numsMsg, setNumsMsg] = useState(null);
  const [numsBusy, setNumsBusy] = useState(false);

  // A few intake answers that the shared hook does not load.
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    createClient()
      .from('profiles')
      .select('goal, game_date, arm, position, level, season_status, shutdown, top_velocity_mph, long_toss_max_ft, days_per_week, available_days, prev_days_per_week, days_change_slot, mound_distance_ft')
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

  const cur = profile?.current_slot_number ?? 1;
  const pending = extra.days_change_slot != null && extra.days_change_slot > cur;
  const savedNames = extra.available_days ?? [];
  const daysShown = savedNames.length ? weekdaysText(savedNames) : extra.days_per_week ?? profile?.days_per_week;
  const pickedDays = days ?? savedNames;
  const daysError = days ? checkWeekdays(days) : null;
  const startsIn = pending ? extra.days_change_slot - cur : null;

  async function changeDays() {
    setDaysBusy(true);
    setDaysMsg(null);
    try {
      const r = await postJson('/api/plan/days', { weekdays: days });
      setDaysMsg(r.unchanged ? 'That is already your schedule.' : 'Saved. It starts with your next full week.');
      setDays(null);
      router.refresh();
      const { data } = await createClient().from('profiles').select('days_per_week, available_days, prev_days_per_week, days_change_slot').eq('id', user.id).maybeSingle();
      setExtra((x) => ({ ...x, ...(data ?? {}) }));
    } catch (e) {
      setDaysMsg(e.message);
    }
    setDaysBusy(false);
  }

  async function saveNumbers() {
    setNumsMsg(null);
    const r = checkNumbers(nums, extra);
    if (r.error) return setNumsMsg(r.error);
    setNumsBusy(true);
    const { error } = await createClient().from('profiles').update(r.update).eq('id', user.id);
    setNumsBusy(false);
    if (error) return setNumsMsg(`We couldn't save that: ${error.message}`);
    setExtra((x) => ({ ...x, ...r.update }));
    setNums({ velocity: '', longToss: '' });
    setNumsMsg('Saved. Nice work.');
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
        <Row name="Throwing days" value={daysShown} />
        <Row name="Arm" value={extra.arm} />
        <Row name="Position" value={extra.position} />
        <Row name="Level" value={extra.level} />
        <Row name="Season" value={seasonText[extra.season_status] ?? extra.season_status} />
        <Row name="Time off" value={extra.shutdown} />
        <Row name="Top velocity" value={extra.top_velocity_mph != null ? `${extra.top_velocity_mph} mph` : profile?.velocity} />
        <Row name="Long toss max" value={extra.long_toss_max_ft != null ? `${extra.long_toss_max_ft} ft` : null} />
        <Row name="Goal" value={extra.goal} />
        <Row name="Mound distance" value={extra.mound_distance_ft != null ? moundLabel(extra.mound_distance_ft) : null} />
        <Row name="First game" value={extra.game_date} />
      </div>

      <Link href="/profile/edit" style={{ ...btnDark(false), textAlign: 'center', textDecoration: 'none' }}>Edit profile</Link>

      {profile?.program_ready && (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={label}>Throwing days</div>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>
            {pending
              ? `Changing to ${daysShown}. It starts with your next full week (in ${startsIn} ${startsIn === 1 ? 'day' : 'days'}). Until then your current week stays as it is.`
              : 'Need different days? Pick them above. A change starts with your next full week, so this week stays as planned.'}
          </p>
          <WeekdayPicker value={pickedDays} onChange={setDays} />
          {daysError && <p role="alert" style={{ margin: 0, fontSize: '14px', color: colors.error }}>{daysError}</p>}
          {daysMsg && <p role="status" style={{ margin: 0, fontSize: '14px', color: colors.amber }}>{daysMsg}</p>}
          <button type="button" disabled={!days || !!daysError || daysBusy} onClick={changeDays} style={{ ...btnOutline, opacity: !days || daysError || daysBusy ? 0.5 : 1 }}>
            {daysBusy ? 'Saving…' : 'Change my days'}
          </button>
        </div>
      )}

      {profile?.program_ready && (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={label}>My numbers</div>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>
            Numbers only go up. Threw harder or longer than your max? Enter the new number.
          </p>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', color: colors.onBlueMuted }}>
            New top velocity (mph){extra.top_velocity_mph != null ? `, now ${extra.top_velocity_mph}` : ''}
            <input inputMode="numeric" value={nums.velocity} onChange={(e) => setNums((n) => ({ ...n, velocity: e.target.value.replace(/\D/g, '') }))} style={input} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', color: colors.onBlueMuted }}>
            New long toss max (ft){extra.long_toss_max_ft != null ? `, now ${extra.long_toss_max_ft}` : ''}
            <input inputMode="numeric" value={nums.longToss} onChange={(e) => setNums((n) => ({ ...n, longToss: e.target.value.replace(/\D/g, '') }))} style={input} />
          </label>
          {numsMsg && <p role="status" style={{ margin: 0, fontSize: '14px', color: colors.amber }}>{numsMsg}</p>}
          <button type="button" disabled={numsBusy} onClick={saveNumbers} style={{ ...btnOutline, opacity: numsBusy ? 0.5 : 1 }}>
            {numsBusy ? 'Saving…' : 'Save new number'}
          </button>
        </div>
      )}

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
