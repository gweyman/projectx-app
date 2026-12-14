'use client';

import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { TYPE_COLORS, sorenessColor, getPhaseColor, getSessionTypeColor } from '@/lib/colors';
import { dayLabel, shortDayLabel, isRestSlot, targetList, postJson } from '@/lib/dayTypes';
import { useState } from 'react';
import Link from 'next/link';

const BG = '#3C3C3C';

export default function DashboardPage() {
  // All hooks first, every render, before any early return.
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, error, profile, slots, today, lastSoreness, reload } = useAthleteData(user?.id);
  const [sorenessVal, setSorenessVal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  if (authLoading || loading) return null;

  if (error) {
    return <Shell><p style={{ color: '#f87171' }}>Couldn't load your program: {error}</p></Shell>;
  }
  if (!profile || !profile.program_ready || !today) {
    return (
      <Shell>
        <p style={{ color: '#ccc', marginBottom: '16px' }}>Your program isn't set up yet.</p>
        <Link href="/onboarding" style={linkBtn('#e03d2d')}>Finish setup →</Link>
      </Shell>
    );
  }

  const phase = getPhaseColor(profile.phase);
  const rest = isRestSlot(today);
  const checked = today.pre_soreness != null;
  const todayColor = getSessionTypeColor(today.day_type);
  const adjusted = today.soreness_adjustment;
  const targets = targetList(today);
  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  async function submitCheck() {
    setBusy(true);
    setActionError(null);
    try {
      await postJson('/api/session/pre-check', { sessionId: today.id, soreness: sorenessVal });
      setSorenessVal(null);
      await reload();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  }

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

  return (
    <Shell nav>
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'white', margin: 0 }}>
            What's up{profile.first_name ? `, ${profile.first_name}` : ''}.
          </h1>
          <span style={{ padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', backgroundColor: phase.bg, color: phase.accent, border: `1px solid ${phase.accent}22` }}>
            {phase.label} · Week {profile.week_in_phase ?? 1}
          </span>
        </div>
        <p style={{ fontSize: '14px', color: '#888', margin: 0 }}>
          {dateStr}
          {lastSoreness != null && (
            <> · Last soreness: <span style={{ color: sorenessColor(lastSoreness), fontWeight: 600 }}>{lastSoreness}/10</span></>
          )}
        </p>
      </div>

      {rest ? (
        <Card center>
          <div style={{ fontSize: '22px', marginBottom: '8px' }}>🌀</div>
          <div style={{ fontSize: '16px', fontWeight: 700, color: '#ddd', marginBottom: '4px' }}>Rest Day</div>
          <div style={{ fontSize: '13px', color: '#999', marginBottom: '16px' }}>
            {adjusted?.message ?? 'No throwing today. Recovery is part of the program.'}
          </div>
          {today.status === 'confirmed' && (
            <button type="button" disabled={busy} onClick={acknowledgeRest} style={solidBtn('#1b98e0', busy)}>
              {busy ? 'Saving…' : 'Mark rest day done'}
            </button>
          )}
          {today.status !== 'confirmed' && (
            <button type="button" disabled={busy} onClick={acknowledgeRest} style={solidBtn('#1b98e0', busy)}>
              {busy ? 'Saving…' : 'Continue to next session'}
            </button>
          )}
        </Card>
      ) : !checked ? (
        <Card accent={todayColor}>
          <Label>Before you throw</Label>
          <div style={{ fontSize: '26px', fontWeight: 900, color: 'white', marginBottom: '6px' }}>{dayLabel(today.day_type, today.slot_number, profile.days_per_week)}</div>
          <p style={{ fontSize: '13px', color: '#aaa', margin: '0 0 16px' }}>
            How sore is your arm right now? Your session is adjusted to your answer.
          </p>
          <div style={{ display: 'flex', gap: '5px', marginBottom: '16px' }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSorenessVal(n)}
                style={{ flex: 1, padding: '10px 0', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 700, backgroundColor: sorenessVal === n ? sorenessColor(n) : '#2a2a2a', color: sorenessVal === n ? 'white' : '#aaa' }}
              >
                {n}
              </button>
            ))}
          </div>
          <button type="button" disabled={!sorenessVal || busy} onClick={submitCheck} style={solidBtn(todayColor, !sorenessVal || busy)}>
            {busy ? 'Checking…' : 'Check in'}
          </button>
        </Card>
      ) : (
        <Card accent={todayColor}>
          <Label>Today's Session</Label>
          <div style={{ fontSize: '26px', fontWeight: 900, color: 'white', marginBottom: '12px' }}>{dayLabel(today.day_type, today.slot_number, profile.days_per_week)}</div>
          {adjusted?.message && (
            <div style={{ fontSize: '13px', color: '#f59e0b', marginBottom: '14px', lineHeight: 1.5 }}>{adjusted.message}</div>
          )}
          {targets.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${targets.length}, 1fr)`, gap: '10px', marginBottom: '18px' }}>
              {targets.map(([k, v]) => (
                <div key={k} style={{ backgroundColor: '#2f2f2f', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '10px', color: '#888', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>{k}</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: 'white' }}>{v}</div>
                </div>
              ))}
            </div>
          )}
          <Link href="/session" style={{ ...linkBtn(todayColor), width: '100%', boxSizing: 'border-box', textAlign: 'center' }}>
            Start Session →
          </Link>
        </Card>
      )}

      {actionError && <p style={{ color: '#f87171', fontSize: '13px', marginTop: '-8px', marginBottom: '16px' }}>{actionError}</p>}

      <div style={{ marginBottom: '24px' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#888', marginBottom: '14px' }}>Your Next 7 Sessions</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px' }}>
          {slots.map((s, i) => {
            const isToday = i === 0;
            const isOff = s.day_type === 'off';
            const color = TYPE_COLORS[s.day_type] || '#666';
            return (
              <div key={s.id} style={{ borderRadius: '8px', padding: '10px 6px', textAlign: 'center', backgroundColor: BG, border: isToday ? `1px solid ${color}88` : '1px solid #151515', position: 'relative' }}>
                <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.1em', color: isToday ? color : '#777', marginBottom: '6px' }}>
                  {isToday ? 'NOW' : `#${i + 1}`}
                </div>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: isOff ? 'transparent' : color, border: isOff ? '1px solid #666' : 'none', margin: '0 auto 6px' }} />
                <div style={{ fontSize: '9px', color: isOff ? '#666' : '#bbb', lineHeight: 1.3 }}>
                  {isOff ? '—' : shortDayLabel(s.day_type, s.slot_number, profile.days_per_week)}
                </div>
                {/* Only today and tomorrow carry numbers; later slots are labels only. */}
                {s.status === 'projected' && <div style={{ fontSize: '8px', color: '#666', marginTop: '2px' }}>TBD</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
        {[
          ['Velocity', profile.velocity ?? '—', '#1b98e0'],
          ['Phase', phase.label, phase.accent],
          ['Last Soreness', lastSoreness != null ? `${lastSoreness}/10` : '—', lastSoreness != null ? sorenessColor(lastSoreness) : '#888'],
        ].map(([label, val, color]) => (
          <div key={label} style={{ backgroundColor: BG, border: '1px solid #151515', borderRadius: '8px', padding: '16px' }}>
            <div style={{ fontSize: '10px', color: '#888', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '6px' }}>{label}</div>
            <div style={{ fontSize: '18px', fontWeight: 800, color }}>{val}</div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function Shell({ children, nav }) {
  return (
    <div style={{ minHeight: '100vh', backgroundColor: BG, fontFamily: 'system-ui, sans-serif', color: '#f0f0ec' }}>
      <nav style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid #151515' }}>
        <span style={{ fontSize: '20px', fontWeight: 900, letterSpacing: '0.08em', color: '#e03d2d' }}>PX</span>
        {nav && <span style={{ fontSize: '12px', color: '#888', letterSpacing: '0.05em' }}>DASHBOARD</span>}
      </nav>
      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '32px 20px' }}>{children}</div>
    </div>
  );
}

function Card({ children, accent, center }) {
  return (
    <div style={{ backgroundColor: BG, border: `1px solid ${accent ? accent + '33' : '#1a1a1a'}`, borderLeft: accent ? `3px solid ${accent}` : undefined, borderRadius: '10px', padding: '24px', marginBottom: '24px', textAlign: center ? 'center' : 'left' }}>
      {children}
    </div>
  );
}

function Label({ children }) {
  return <div style={{ fontSize: '10px', letterSpacing: '0.15em', textTransform: 'uppercase', color: '#888', marginBottom: '8px' }}>{children}</div>;
}

const linkBtn = (color) => ({ display: 'inline-block', padding: '14px 24px', backgroundColor: color, color: 'white', borderRadius: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' });
const solidBtn = (color, disabled) => ({ padding: '14px 24px', backgroundColor: color, color: 'white', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1, width: '100%' });
