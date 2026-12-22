'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { useRouter } from 'next/navigation';
import { daysForSlot, dayLabel, dayCode, dayTone, isRestSlot, isMissedLog, isFutureDay, startsLabel, phaseLabel, parseLocalDate, WEEKDAY_SHORT, postJson } from '@/lib/dayTypes';
import { colors, fonts, label, box, display, btnDark, btnOutline } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';
import Workout from '@/components/Workout';
import HoldButton from '@/components/HoldButton';
import OfflineScreen from '@/components/OfflineScreen';
import { createClient } from '@/lib/supabaseClient';
import { loadPendingLog, clearPendingLog } from '@/lib/pendingLog';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Date for a slot: its stored date when present, else counted from today.
function slotDate(slot, index) {
  const stored = parseLocalDate(slot?.scheduled_date);
  if (stored) return stored;
  const d = new Date();
  d.setDate(d.getDate() + index);
  return d;
}

export default function DashboardPage() {
  // All hooks first, every render, before any early return.
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, error, profile, slots, today, reload, daysThrown, deloadStart } = useAthleteData(user?.id);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [askSkip, setAskSkip] = useState(false);
  const router = useRouter();
  // "Not now" on the missed-log pop-up lasts for the rest of the day, per slot.
  const [snoozed, setSnoozed] = useState(() => {
    try { return typeof window !== 'undefined' && window.sessionStorage.getItem('px_missed_snooze'); } catch { return null; }
  });

  const [timeOff, setTimeOff] = useState([]);
  const [pending, setPending] = useState(false);
  const [pendingMsg, setPendingMsg] = useState(null);
  const autoSkipped = useRef(null);
  const flushing = useRef(false);

  // A log saved for later goes out as soon as there is a connection.
  async function flushPending() {
    if (!user?.id || flushing.current) return;
    const saved = loadPendingLog(user.id);
    setPending(!!saved);
    if (!saved) return;
    flushing.current = true;
    setPendingMsg(null);
    try {
      await postJson('/api/session/report', saved.body);
      clearPendingLog(user.id);
      setPending(false);
      await reload();
    } catch (e) {
      // Offline: stay quiet and keep it. Anything else (already logged, rejected): say so.
      if (!e.network) setPendingMsg(e.message);
    } finally {
      flushing.current = false;
    }
  }
  useEffect(() => {
    if (!user?.id) return undefined;
    flushPending();
    const on = () => flushPending();
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Planned time off (Profile, Time off): days inside a range are skipped for the athlete, the same
  // way "I can't throw today" does it, so the plan shifts and nothing counts as a miss.
  useEffect(() => {
    if (!user?.id) return;
    createClient().from('time_off').select('id, start_date, end_date, reason').eq('profile_id', user.id).order('start_date', { ascending: true }).then(({ data }) => setTimeOff(data ?? []));
  }, [user?.id]);
  const onTimeOff = (slot) => !!slot?.scheduled_date && timeOff.some((t) => String(slot.scheduled_date).slice(0, 10) >= t.start_date && String(slot.scheduled_date).slice(0, 10) <= t.end_date);
  useEffect(() => {
    if (!today || !profile?.program_ready) return;
    const throwing = today.status === 'confirmed' && !isRestSlot(today) && today.day_type !== 'game' && today.pre_soreness == null;
    if (!throwing || !onTimeOff(today) || autoSkipped.current === today.id) return;
    autoSkipped.current = today.id;
    postJson('/api/session/unavailable', { sessionId: today.id }).then(() => reload()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today?.id, today?.status, timeOff]);

  if (authLoading || loading) return null;

  if (error) {
    if ((typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network/i.test(error)) return <OfflineScreen />;
    return (
      <AppFrame>
        <div style={box}>
          <p style={{ margin: 0 }}>Couldn&apos;t load your program: {error}</p>
        </div>
      </AppFrame>
    );
  }

  if (!profile || !profile.program_ready || !today) {
    return (
      <AppFrame>
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <p style={{ margin: 0, fontSize: '16px' }}>Your program isn&apos;t set up yet.</p>
          <Link href="/onboarding" style={btnDark(false)}>Finish setup</Link>
        </div>
      </AppFrame>
    );
  }

  const notYet = isFutureDay(today.scheduled_date);
  const rest = isRestSlot(today);
  const checked = today.pre_soreness != null;
  const adjusted = today.soreness_adjustment;
  const todayDate = slotDate(today, 0);
  const todayLine = `${notYet ? 'FIRST DAY' : 'TODAY'} · ${WEEKDAY_SHORT[todayDate.getDay()]} ${MONTHS[todayDate.getMonth()]} ${todayDate.getDate()}`;
  // The next seven days show the day type only. Targets are set two slots
  // ahead, and later days can change with how sessions go.
  const week = slots.slice(0, 7);

  async function acknowledgeRest() {
    setBusy(true);
    setActionError(null);
    try {
      const res = await postJson('/api/session/report', { sessionId: today.id, acknowledgeRest: true });
      await reload();
      if ((res?.flags ?? []).some((x) => x.type === 'phase_transition')) router.push('/phase');
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // "I can't throw today" (or "I didn't throw"): skips this slot. Never a miss.
  async function skipToday() {
    setBusy(true);
    setActionError(null);
    try {
      await postJson('/api/session/unavailable', { sessionId: today.id });
      setAskSkip(false);
      await reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const canSkip = !notYet && !rest && today.status === 'confirmed' && today.day_type !== 'game' && adjusted?.reason !== 'pain_see_doctor';
  const dayKey = `${today.id}:${new Date().toDateString()}`;
  const missed = !notYet && isMissedLog(today) && snoozed !== dayKey && !onTimeOff(today);
  const missedDate = slotDate(today, 0);
  function snooze() {
    try { window.sessionStorage.setItem('px_missed_snooze', dayKey); } catch {}
    setSnoozed(dayKey);
  }

  const days = daysForSlot(profile, today.slot_number);
  const todayName = dayLabel(today.day_type, today.slot_number, days, today.hybrid_role);
  const nextThrow = slots.slice(1).find((x) => x.day_type !== 'off');
  const nextDate = nextThrow ? slotDate(nextThrow, slots.indexOf(nextThrow)) : null;
  const nextLine = nextThrow ? `${WEEKDAY_SHORT[nextDate.getDay()]} ${nextDate.getDate()} · ${dayLabel(nextThrow.day_type, nextThrow.slot_number, daysForSlot(profile, nextThrow.slot_number), nextThrow.hybrid_role)}` : null;
  const reentry = profile.reentry_until_slot != null && today.slot_number <= profile.reentry_until_slot;
  const phaseText = (reentry ? `BUILD-UP · RE-ENTRY WEEK ${Math.ceil(today.slot_number / 7)}` : phaseLabel(profile.phase, profile.week_in_phase).toUpperCase());
  const stopped = adjusted?.reason === 'pain_see_doctor';
  const skipped = today.status === 'skipped_unavailable';
  const isDeload = today.day_type === 'deload';
  const isGame = today.day_type === 'game';
  const done = today.status === 'completed';
  const first = daysThrown === 0 && !checked;
  const heroBox = { backgroundColor: colors.blue, borderRadius: '4px', color: colors.white, padding: '22px 20px 24px', display: 'flex', flexDirection: 'column', gap: '22px' };
  const bigName = (t) => <h1 style={{ ...display('clamp(48px, 20vw, 84px)'), lineHeight: 0.88 }}>{t}</h1>;
  const kicker = (t) => <div style={label}>{t}</div>;
  const outlineLink = { ...btnDark(false), border: `2px solid ${colors.white}` };
  let hero;
  if (notYet) {
    hero = (
      <div style={heroBox}>
        {kicker('YOUR PROGRAM STARTS')}
        {bigName(`Starts ${startsLabel(today.scheduled_date)}`)}
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.04em' }}>FIRST DAY · {todayName.toUpperCase()}</div>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>You picked {startsLabel(today.scheduled_date) === 'tomorrow' ? 'tomorrow' : startsLabel(today.scheduled_date)} as Day 1, so there is nothing to throw today. Come back then and your first session will be ready.</p>
        <div style={label}>{todayLine}</div>
      </div>
    );
  } else if (stopped) {
    hero = (
      <div style={heroBox}>
        {kicker('PAIN FLAGGED TWICE')}
        {bigName('Stop throwing')}
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.04em' }}>SEE A DOCTOR BEFORE YOU THROW</div>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>You&apos;ve reported pain two sessions in a row. Please stop throwing and see a doctor or other qualified medical professional before you throw again.</p>
        <Link href="/cleared" style={outlineLink}>I&apos;m cleared to throw</Link>
      </div>
    );
  } else if (isGame) {
    hero = (
      <div style={heroBox}>
        {kicker(phaseText)}
        {bigName('Game day')}
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.04em' }}>THE GAME IS YOUR SESSION</div>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>Warm up like you always do. No extra throwing today. After the game, tell us how it went.</p>
        <Link href="/report" style={outlineLink}>Log my game</Link>
      </div>
    );
  } else if (rest) {
    hero = (
      <div style={heroBox}>
        {kicker(skipped ? phaseText : phaseText)}
        {bigName(skipped ? 'Skipped today' : 'Rest day')}
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.04em' }}>{skipped ? (onTimeOff(today) ? 'TIME OFF · NOT COUNTED AS MISSED' : `${todayName.toUpperCase()} · MARKED SKIPPED`) : 'NO THROWING TODAY'}</div>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>
          {skipped ? (onTimeOff(today) ? 'You told us you would be away. Your plan has been adjusted.' : 'No problem. Your plan has been adjusted.') : adjusted?.message ?? 'No throwing today. Recovery is part of the program.'}
        </p>
        {nextLine && (<div><div style={label}>NEXT THROW</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '24px', marginTop: '4px', textTransform: 'uppercase' }}>{nextLine}</div></div>)}
        <button type="button" disabled={busy} onClick={acknowledgeRest} style={{ ...btnDark(busy), border: `2px solid ${colors.white}` }}>
          {busy ? 'Saving…' : today.status === 'confirmed' ? 'Mark rest day done' : 'Continue to next session'}
        </button>
      </div>
    );
  } else {
    hero = (
      <div style={heroBox}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {kicker(isDeload ? `DELOAD WEEK · DAY ${Math.min(7, today.slot_number - (deloadStart ?? today.slot_number) + 1)} OF 7` : phaseText)}
          {bigName(todayName)}
          <div style={{ width: '89px', height: '5px', backgroundColor: isDeload ? colors.deload : colors.amber }} />
          {isDeload && <div style={label}>LIGHTER WEEK TO LET THE ARM SETTLE</div>}
        </div>
        <Workout session={today} moundFt={profile?.mound_distance_ft ?? null} />
        {first && (
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>This is your first session, so keep it easy. Check in on how your arm feels, throw, then log it. Your plan builds from there.</p>
        )}
        {adjusted?.message && !stopped && <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5, color: colors.amber }}>{adjusted.message}</p>}
        {done ? (
          <Link href={`/review?id=${today.id}`} style={outlineLink}>Review my session</Link>
        ) : (
          <Link href="/session" style={outlineLink}>{checked ? 'Continue session' : 'Start session'}</Link>
        )}
        {isDeload && <Link href="/deload" style={{ color: colors.white, fontSize: '15px', textDecoration: 'underline' }}>Why a deload week?</Link>}
      </div>
    );
  }

  return (
    <AppFrame phaseLabel={phaseLabel(profile.phase, profile.week_in_phase)}>
      {missed && (
        <div role="dialog" aria-modal="true" aria-label="Did you throw?" style={{ position: 'fixed', inset: 0, zIndex: 50, backgroundColor: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ ...box, width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={label}>{WEEKDAY_SHORT[missedDate.getDay()]} {MONTHS[missedDate.getMonth()]} {missedDate.getDate()}</div>
            <h2 style={{ ...display('40px'), margin: 0 }}>Did you throw yesterday?</h2>
            <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>
              We never got your log for {dayLabel(today.day_type, today.slot_number, daysForSlot(profile, today.slot_number), today.hybrid_role)}. Tell us what happened and we&apos;ll set up your next session.
            </p>
            <button type="button" disabled={busy} onClick={() => router.push('/report?late=1')} style={btnDark(busy)}>Yes, log it</button>
            <button type="button" disabled={busy} onClick={skipToday} style={btnDark(busy)}>{busy ? 'Saving…' : "No, I didn't throw"}</button>
            <button type="button" disabled={busy} onClick={snooze} style={{ background: 'none', border: 'none', color: colors.onBlueMuted, fontSize: '14px', textDecoration: 'underline', cursor: 'pointer', minHeight: '44px', padding: 0 }}>
              Not yet, I&apos;ll throw it today
            </button>
            {actionError && <p style={{ margin: 0, fontSize: '14px', color: colors.amber }}>{actionError}</p>}
          </div>
        </div>
      )}
      {pending && (
        <div role="status" style={{ border: `1px solid ${colors.edge}`, borderRadius: '4px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={label}>LOG WAITING TO SAVE</div>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>Your last log is saved on this phone. It sends as soon as you are back online.</p>
          {pendingMsg && <p style={{ margin: 0, fontSize: '14px', color: colors.error }}>{pendingMsg}</p>}
          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="button" onClick={flushPending} style={{ ...btnOutline, minHeight: '44px', fontSize: '16px' }}>Try again</button>
            {pendingMsg && <button type="button" onClick={() => { clearPendingLog(user.id); setPending(false); setPendingMsg(null); }} style={{ ...btnOutline, minHeight: '44px', fontSize: '16px' }}>Discard</button>}
          </div>
        </div>
      )}
      {profile.first_name && (
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '30px', letterSpacing: '0.04em', lineHeight: 1, textTransform: 'uppercase' }}>Welcome, {profile.first_name}</div>
      )}
      {hero}

      {canSkip && !askSkip && (
            <button type="button" onClick={() => setAskSkip(true)} style={{ ...btnOutline, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '13px', fontSize: '21px', minHeight: '55px' }}>
              <span style={{ fontSize: '24px' }}>✕</span>I can&apos;t throw today
            </button>
      )}
      {canSkip && askSkip && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', border: `1px solid ${colors.edge}`, borderRadius: '4px', padding: '16px' }}>
              <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>
                Today's session will be marked skipped. Press and hold the button to confirm.
              </p>
              <HoldButton disabled={busy} onConfirm={skipToday} style={btnDark(busy)}>
                {busy ? 'Saving…' : 'Hold to skip today'}
              </HoldButton>
              <button
                type="button"
                disabled={busy}
                onClick={() => setAskSkip(false)}
                style={{ background: 'none', border: 'none', color: colors.white, fontSize: '14px', textDecoration: 'underline', cursor: 'pointer', minHeight: '44px', padding: 0 }}
              >
                Keep today&apos;s session
              </button>
            </div>
      )}

      {actionError && <p style={{ margin: 0, fontSize: '14px', color: colors.error }}>{actionError}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '13px', letterSpacing: '0.08em' }}>{notYet ? 'YOUR FIRST 7 DAYS' : 'NEXT 7 DAYS'}</div>
        <div style={{ display: 'flex', gap: '5px' }}>
          {week.map((s, i) => {
            const d = slotDate(s, i);
            const isToday = i === 0 && !notYet;
            const code = dayCode(s.day_type, s.slot_number, daysForSlot(profile, s.slot_number), s.hybrid_role);
            const off = s.day_type === 'off';
            const tone = dayTone(s.day_type);
            const fill = isToday && !off;
            return (
              <div
                key={s.id}
                style={{
                  flex: 1, minWidth: 0, height: '73px', boxSizing: 'border-box', borderRadius: '3px',
                  backgroundColor: fill ? tone : colors.black, color: fill ? colors.black : tone,
                  border: `2px solid ${tone}`,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px',
                }}
              >
                <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '10px', whiteSpace: 'nowrap', color: fill ? colors.black : colors.white }}>
                  {d.getDate()} {WEEKDAY_SHORT[d.getDay()]}
                </div>
                <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: off ? '34px' : code.length > 2 ? '18px' : code.length > 1 ? '28px' : '34px', lineHeight: 1 }}>
                  {off ? '—' : code}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: '12px', color: colors.muted }}>
          {legend(week, profile)}. Later days can change.
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        {[
          ['TOP VELO', profile.top_velocity_mph, 'MPH'],
          ['LONG TOSS', profile.long_toss_max_ft, 'FT'],
          ['DAYS THROWN', daysThrown, ''],
        ].map(([name, val, unit]) => (
          <div key={name} style={{ flex: 1, height: '89px', boxSizing: 'border-box', backgroundColor: colors.card, borderRadius: '3px', padding: '10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '10px', letterSpacing: '0.04em', lineHeight: 1.3 }}>{name}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', lineHeight: 1 }}>{val != null ? Number(val) : '—'}</div>
              {unit && val != null && <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '10px' }}>{unit}</div>}
            </div>
          </div>
        ))}
      </div>
    </AppFrame>
  );
}

// "A, B Hybrid · LC Light Catch" built from the day types actually in the week.
function legend(week, profile) {
  const seen = new Map();
  for (const s of week) {
    const code = dayCode(s.day_type, s.slot_number, daysForSlot(profile, s.slot_number), s.hybrid_role);
    if (seen.has(code)) continue;
    const name = dayLabel(s.day_type, s.slot_number, daysForSlot(profile, s.slot_number), s.hybrid_role);
    seen.set(code, name.startsWith('Hybrid') ? 'Hybrid' : name);
  }
  const hybrid = [...seen.entries()].filter(([, n]) => n === 'Hybrid').map(([c]) => c);
  const others = [...seen.entries()].filter(([, n]) => n !== 'Hybrid').map(([c, n]) => (c === n.toUpperCase() ? n : `${c} ${n}`));
  return [hybrid.length ? `${hybrid.join(', ')} Hybrid` : null, ...others].filter(Boolean).join(' · ');
}
