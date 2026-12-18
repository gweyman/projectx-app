'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { daysForSlot, dayLabel, isRestSlot, phaseLabel, parseLocalDate, WEEKDAY_SHORT, postJson } from '@/lib/dayTypes';
import { colors, fonts, label, box, display, btnDark, btnBlue } from '@/lib/theme';
import Workout from '@/components/Workout';

// Generic structure shared by every throwing day. Day-type-specific drill
// content does not exist yet (personalized drills are a future paid build-out).
const WARMUP = [
  'Arm circles, 10 each direction',
  'Band pull-aparts, 2 x 15',
  'Wrist flicks at 30 ft, 20 throws',
  'Easy toss at 45 ft, 10 throws to loosen up',
];
const COOLDOWN = [
  'Band external rotation, 2 x 15',
  'Sleeper stretch, 2 x 30 sec each side',
  'Cross-body stretch, 2 x 30 sec each side',
  'Ice if soreness is above 3/10',
];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function Step({ title, children }) {
  return (
    <div style={{ ...box, padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={label}>{title}</div>
      {children}
    </div>
  );
}

function Items({ items }) {
  return (
    <div>
      {items.map((t, i) => (
        <div key={t} style={{ display: 'flex', gap: '14px', alignItems: 'baseline', padding: '12px 0', borderTop: i ? `1px solid ${colors.lineOnBlue}` : 'none' }}>
          <span style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '13px', color: colors.onBlueMuted, minWidth: '18px' }}>{i + 1}</span>
          <span style={{ fontSize: '16px', lineHeight: 1.4 }}>{t}</span>
        </div>
      ))}
    </div>
  );
}

export default function SessionPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, error, profile, today, reload } = useAthleteData(user?.id);
  const [sore, setSore] = useState(null);
  const [busy, setBusy] = useState(false);
  const [checkError, setCheckError] = useState(null);

  if (authLoading || loading) return null;

  async function submitCheck() {
    setBusy(true);
    setCheckError(null);
    try {
      await postJson('/api/session/pre-check', { sessionId: today.id, soreness: sore });
      setSore(null);
      await reload();
    } catch (e) {
      setCheckError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const frame = (children) => (
    <div style={{ minHeight: '100vh', backgroundColor: colors.black, color: colors.white, padding: '22px 20px 40px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '430px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Link href="/dashboard" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', fontFamily: fonts.display, fontWeight: 800, fontSize: '18px', letterSpacing: '0.1em', textTransform: 'uppercase', textDecoration: 'none', color: colors.white }}>
            &larr; Home
          </Link>
          {profile?.program_ready && <div style={{ fontSize: '14px', fontWeight: 500, color: colors.muted }}>{phaseLabel(profile.phase, profile.week_in_phase)}</div>}
        </div>
        {children}
      </div>
    </div>
  );

  if (error) {
    return frame(<div style={box}><p style={{ margin: 0 }}>Couldn&apos;t load your session: {error}</p></div>);
  }

  if (!profile?.program_ready || !today) {
    return frame(
      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <p style={{ margin: 0, fontSize: '16px' }}>Your program isn&apos;t set up yet.</p>
        <Link href="/onboarding" style={btnDark(false)}>Finish setup</Link>
      </div>
    );
  }

  if (isRestSlot(today)) {
    return frame(
      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <h1 style={display('64px')}>Rest day</h1>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>
          {today.soreness_adjustment?.message ?? 'No throwing today. Recovery is part of the program.'}
        </p>
        <Link href="/dashboard" style={btnDark(false)}>Back to home</Link>
      </div>
    );
  }

  const checked = today.pre_soreness != null;
  const d = parseLocalDate(today.scheduled_date) ?? new Date();
  const dateLine = `TODAY · ${WEEKDAY_SHORT[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const hasWork = today.target_throw_count != null || today.target_distance != null || today.target_velocity != null;

  return frame(
    <>
      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '26px', padding: '22px 20px 24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={label}>{dateLine}</div>
          <h1 style={{ ...display('clamp(48px, 20vw, 84px)'), lineHeight: 0.88 }}>
            {dayLabel(today.day_type, today.slot_number, daysForSlot(profile, today.slot_number), today.hybrid_role)}
          </h1>
        </div>
        <Workout session={today} moundFt={profile?.mound_distance_ft ?? null} />
      </div>

      {!checked ? (
        <Step title="1 · Arm check">
          <div style={{ fontSize: '16px', lineHeight: 1.4 }}>
            How sore is your arm right now? Your session is adjusted to your answer.
          </div>
          <div role="group" aria-label="Arm soreness from 1 to 10" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '6px' }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={sore === n}
                onClick={() => setSore(n)}
                style={{ minHeight: '48px', borderRadius: '4px', border: `1px solid ${colors.edge}`, cursor: 'pointer', fontFamily: fonts.mono, fontWeight: 600, fontSize: '18px', backgroundColor: sore === n ? colors.white : colors.black, color: sore === n ? colors.black : colors.white }}
              >
                {n}
              </button>
            ))}
          </div>
          <div style={{ fontSize: '13px', color: colors.onBlueMuted }}>1 is fresh. 10 is you can&apos;t throw.</div>
          {checkError && <div style={{ fontSize: '14px', color: colors.amber }}>{checkError}</div>}
          <button type="button" disabled={!sore || busy} onClick={submitCheck} style={btnDark(!sore || busy)}>
            {busy ? 'Checking…' : 'Check in'}
          </button>
        </Step>
      ) : (
        <>
          <Step title="1 · Arm check">
            <div style={{ fontSize: '16px' }}>
              Checked in at <span style={{ fontFamily: fonts.mono, fontWeight: 600 }}>{today.pre_soreness}/10</span>.
            </div>
            {today.soreness_adjustment?.message && (
              <div style={{ fontSize: '15px', lineHeight: 1.5, color: colors.amber }}>{today.soreness_adjustment.message}</div>
            )}
          </Step>

          <Step title="2 · Warmup">
            <Items items={WARMUP} />
          </Step>

          <Step title="3 · The work">
            <div style={{ fontSize: '16px', lineHeight: 1.5 }}>
              {hasWork
                ? 'Hit your velocity or your distance along with the throw count and the session counts. If anything feels sharp, stop and log it.'
                : 'Follow the plan for today. If anything feels sharp, stop and log it.'}
            </div>
          </Step>

          <Step title="4 · Cooldown, after you throw">
            <Items items={COOLDOWN} />
          </Step>

          <Link href="/report" style={btnBlue(false)}>Log session</Link>
        </>
      )}
    </>
  );
}
