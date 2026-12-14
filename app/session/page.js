'use client';

import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { SESSION_COLORS } from '@/lib/colors';
import { dayLabel, isRestSlot, targetList } from '@/lib/dayTypes';
import Link from 'next/link';

// Generic structure shared by every throwing day. Day-type-specific drill
// content does not exist yet; the numbers below come from the engine.
const WARMUP = [
  'Arm circles — 10 each direction',
  'Band pull-aparts — 2x15',
  'Wrist flicks at 30 ft — 20 throws',
  'Easy toss at 45 ft — 10 throws to loosen up',
];
const COOLDOWN = [
  'Band external rotation — 2x15',
  'Sleeper stretch — 2x30 sec each side',
  'Cross-body stretch — 2x30 sec each side',
  'Ice if soreness is above 3/10',
];

export default function SessionPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, error, profile, today } = useAthleteData(user?.id);

  if (authLoading || loading) return null;

  const C = SESSION_COLORS;
  const notReady = !profile?.program_ready || !today || isRestSlot(today) || today.pre_soreness == null;
  const targets = targetList(today);

  const card = { backgroundColor: 'white', border: `1px solid ${C.accent}33`, borderRadius: '10px', padding: '20px 24px', marginBottom: '16px' };
  const head = { fontSize: '10px', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '16px' };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: C.primary, fontFamily: 'Montserrat, system-ui, sans-serif', color: 'white', paddingBottom: '60px' }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid #ffffff22' }}>
        <Link href="/dashboard" style={{ fontSize: '12px', color: '#ddd', textDecoration: 'none' }}>← Dashboard</Link>
        <span style={{ fontSize: '20px', fontWeight: 900, letterSpacing: '0.08em', color: '#e03d2d' }}>PX</span>
        <span style={{ fontSize: '11px', color: '#ddd', letterSpacing: '0.1em' }}>TODAY</span>
      </nav>

      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '32px 20px' }}>
        {error ? (
          <p style={{ color: '#f87171' }}>Couldn't load your session: {error}</p>
        ) : notReady ? (
          <div style={{ textAlign: 'center', paddingTop: '40px' }}>
            <p style={{ color: '#ddd', marginBottom: '20px' }}>
              {!profile?.program_ready
                ? 'Your program isn\'t set up yet.'
                : today && isRestSlot(today)
                ? 'Today is a rest day.'
                : 'Do your quick arm check-in on the dashboard first, then come back here.'}
            </p>
            <Link href={profile?.program_ready ? '/dashboard' : '/onboarding'} style={{ display: 'inline-block', padding: '12px 28px', backgroundColor: '#e03d2d', color: 'white', borderRadius: '6px', textDecoration: 'none', fontWeight: 700 }}>
              {profile?.program_ready ? 'Go to dashboard' : 'Finish setup'}
            </Link>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: '28px' }}>
              <div style={{ fontSize: '11px', color: '#ddd', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '8px' }}>
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </div>
              <h1 style={{ fontSize: '36px', fontWeight: 900, color: 'white', margin: 0 }}>{dayLabel(today.day_type, today.slot_number, profile?.days_per_week)}</h1>
            </div>

            {today.soreness_adjustment?.message && (
              <div style={{ backgroundColor: '#2b2312', border: '1px solid #f59e0b55', borderRadius: '8px', padding: '12px 16px', marginBottom: '20px', fontSize: '13px', color: '#f59e0b', lineHeight: 1.5 }}>
                {today.soreness_adjustment.message}
              </div>
            )}

            {targets.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${targets.length}, 1fr)`, gap: '10px', marginBottom: '24px' }}>
                {targets.map(([label, val]) => (
                  <div key={label} style={{ backgroundColor: 'white', border: `1px solid ${C.accent}33`, borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
                    <div style={{ fontSize: '10px', color: C.accent, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '6px' }}>{label}</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: C.primary }}>{val}</div>
                  </div>
                ))}
              </div>
            )}

            <div style={card}>
              <div style={{ ...head, color: C.accent }}>Warmup</div>
              {WARMUP.map((item, i) => (
                <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '10px' }}>
                  <span style={{ color: C.secondary, fontSize: '12px', marginTop: '2px' }}>→</span>
                  <span style={{ fontSize: '13px', color: C.dark, lineHeight: 1.5 }}>{item}</span>
                </div>
              ))}
            </div>

            <div style={card}>
              <div style={{ ...head, color: C.secondary }}>The Work</div>
              <div style={{ fontSize: '13px', color: C.dark, lineHeight: 1.6 }}>
                {today.target_throw_count != null && <>Complete at least {today.target_throw_count_min ?? today.target_throw_count} throws (goal {today.target_throw_count}). </>}
                {today.target_distance != null && <>Work out to {Number(today.target_distance)} ft. </>}
                {today.target_velocity != null && <>Aim for {Number(today.target_velocity)} mph. </>}
                Hit your velocity or your distance with the throw count and the session counts. If anything feels sharp, stop and log it.
              </div>
            </div>

            <div style={{ ...card, marginBottom: '32px' }}>
              <div style={{ ...head, color: C.accent }}>Cooldown</div>
              {COOLDOWN.map((item, i) => (
                <div key={i} style={{ display: 'flex', gap: '12px', marginBottom: '10px' }}>
                  <span style={{ color: C.secondary, fontSize: '12px', marginTop: '2px' }}>→</span>
                  <span style={{ fontSize: '13px', color: C.dark, lineHeight: 1.5 }}>{item}</span>
                </div>
              ))}
            </div>

            <Link href="/report" style={{ display: 'block', width: '100%', padding: '16px', textAlign: 'center', backgroundColor: C.secondary, color: 'white', borderRadius: '8px', textDecoration: 'none', fontSize: '15px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', boxSizing: 'border-box' }}>
              Log Session →
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
