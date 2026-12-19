'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { useRouter } from 'next/navigation';
import { daysForSlot, dayLabel, dayCode, isRestSlot, isMissedLog, phaseLabel, parseLocalDate, WEEKDAY_SHORT, postJson } from '@/lib/dayTypes';
import { colors, fonts, label, box, display, btnDark, btnOutline } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';
import Workout from '@/components/Workout';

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
  const { loading, error, profile, slots, today, reload, daysThrown } = useAthleteData(user?.id);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [askSkip, setAskSkip] = useState(false);
  const router = useRouter();
  // "Not now" on the missed-log pop-up lasts for the rest of the day, per slot.
  const [snoozed, setSnoozed] = useState(() => {
    try { return typeof window !== 'undefined' && window.sessionStorage.getItem('px_missed_snooze'); } catch { return null; }
  });

  if (authLoading || loading) return null;

  if (error) {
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

  const rest = isRestSlot(today);
  const checked = today.pre_soreness != null;
  const adjusted = today.soreness_adjustment;
  const todayDate = slotDate(today, 0);
  const todayLine = `TODAY · ${WEEKDAY_SHORT[todayDate.getDay()]} ${MONTHS[todayDate.getMonth()]} ${todayDate.getDate()}`;
  // The next seven days show the day type only. Targets are set two slots
  // ahead, and later days can change with how sessions go.
  const week = slots.slice(0, 7);

  async function acknowledgeRest() {
    setBusy(true);
    setActionError(null);
    try {
      await postJson('/api/session/report', { sessionId: today.id, acknowledgeRest: true });
      await reload();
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

  const canSkip = !rest && today.status === 'confirmed' && today.day_type !== 'game';
  const dayKey = `${today.id}:${new Date().toDateString()}`;
  const missed = isMissedLog(today) && snoozed !== dayKey;
  const missedDate = slotDate(today, 0);
  function snooze() {
    try { window.sessionStorage.setItem('px_missed_snooze', dayKey); } catch {}
    setSnoozed(dayKey);
  }

  return (
    <AppFrame phaseLabel={phaseLabel(profile.phase, profile.week_in_phase)}>
      {missed && (
        <div role="dialog" aria-modal="true" aria-label="Did you throw?" style={{ position: 'fixed', inset: 0, zIndex: 50, backgroundColor: 'rgba(0,0,0,0.82)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ ...box, width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={label}>{WEEKDAY_SHORT[missedDate.getDay()]} {MONTHS[missedDate.getMonth()]} {missedDate.getDate()}</div>
            <h2 style={{ ...display('40px'), margin: 0 }}>Did you throw?</h2>
            <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>
              We never got your log for {dayLabel(today.day_type, today.slot_number, daysForSlot(profile, today.slot_number), today.hybrid_role)}. Tell us what happened and we&apos;ll set up your next session.
            </p>
            <button type="button" disabled={busy} onClick={() => router.push('/report?late=1')} style={btnDark(busy)}>Yes, I threw. Log it</button>
            <button type="button" disabled={busy} onClick={skipToday} style={btnDark(busy)}>{busy ? 'Saving…' : "No, I didn't throw"}</button>
            <button type="button" disabled={busy} onClick={snooze} style={{ background: 'none', border: 'none', color: colors.onBlueMuted, fontSize: '14px', textDecoration: 'underline', cursor: 'pointer', minHeight: '44px', padding: 0 }}>
              Not yet, I&apos;ll throw it today
            </button>
            {actionError && <p style={{ margin: 0, fontSize: '14px', color: colors.amber }}>{actionError}</p>}
          </div>
        </div>
      )}
      {rest ? (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '26px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={label}>{todayLine}</div>
            <h1 style={display('84px')}>Rest day</h1>
          </div>
          <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>
            {adjusted?.message ?? 'No throwing today. Recovery is part of the program.'}
          </p>
          <button type="button" disabled={busy} onClick={acknowledgeRest} style={btnDark(busy)}>
            {busy ? 'Saving…' : today.status === 'confirmed' ? 'Mark rest day done' : 'Continue to next session'}
          </button>
        </div>
      ) : (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={label}>{todayLine}</div>
            <h1 style={{ ...display('clamp(48px, 20vw, 84px)'), lineHeight: 0.88 }}>
              {dayLabel(today.day_type, today.slot_number, daysForSlot(profile, today.slot_number), today.hybrid_role)}
            </h1>
            <div style={{ width: '89px', height: '5px', backgroundColor: colors.amber }} />
          </div>
          <Workout session={today} moundFt={profile?.mound_distance_ft ?? null} />
          {adjusted?.message && <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5, color: colors.amber }}>{adjusted.message}</p>}
          <Link href="/session" style={{ ...btnDark(false), border: `2px solid ${colors.white}` }}>{checked ? 'Continue session' : 'Start session'}</Link>
        </div>
      )}

      {canSkip && !askSkip && (
            <button type="button" onClick={() => setAskSkip(true)} style={{ ...btnOutline, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '13px', fontSize: '21px', minHeight: '55px' }}>
              <span style={{ fontSize: '24px' }}>✕</span>I can&apos;t throw today
            </button>
      )}
      {canSkip && askSkip && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', border: `1px solid ${colors.edge}`, borderRadius: '4px', padding: '16px' }}>
              <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5 }}>
                Skip today? It won&apos;t count against you. Your next session will be trimmed a little to ease you back in.
              </p>
              <button type="button" disabled={busy} onClick={skipToday} style={btnDark(busy)}>
                {busy ? 'Saving…' : 'Yes, skip today'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setAskSkip(false)}
                style={{ background: 'none', border: 'none', color: colors.white, fontSize: '14px', textDecoration: 'underline', cursor: 'pointer', minHeight: '44px', padding: 0 }}
              >
                Never mind
              </button>
            </div>
      )}

      {actionError && <p style={{ margin: 0, fontSize: '14px', color: colors.error }}>{actionError}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '13px', letterSpacing: '0.08em' }}>NEXT 7 DAYS</div>
        <div style={{ display: 'flex', gap: '5px' }}>
          {week.map((s, i) => {
            const d = slotDate(s, i);
            const isToday = i === 0;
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

// Color for a day box (CEO, 2026-12-18): Moderate days yellow, Bullpens blue, Long Toss
// green, Light Catch cyan, Recovery red, Deload pink, off days gray.
function dayTone(t) {
  if (t === 'off') return colors.quiet;
  if (t === 'long_toss') return colors.green;
  if (t === 'light_catch') return colors.cyan;
  if (t === 'recovery') return colors.red;
  if (t === 'deload') return colors.deload;
  if (t === 'bullpen' || t === 'bullpen_touch') return colors.bullpen;
  return colors.amber;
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
