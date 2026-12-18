'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { daysForSlot, dayLabel, phaseLabel, parseLocalDate, WEEKDAY_SHORT } from '@/lib/dayTypes';
import { colors, fonts, label, box, display, btnDark } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Logged sessions, newest first, grouped by program week (7 slots per week).
export default function HistoryPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile } = useAthleteData(user?.id);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    createClient()
      .from('sessions')
      .select('id, slot_number, scheduled_date, day_type, hybrid_role, status, actual_throw_count, actual_distance, actual_velocity, rpe, soreness')
      .eq('profile_id', user.id)
      .in('status', ['completed', 'skipped_unavailable', 'skipped_soreness'])
      .order('slot_number', { ascending: false })
      .limit(100)
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) setError(err.message);
        setRows(data ?? []);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (authLoading || loading || rows === null) return null;

  if (!profile?.program_ready) {
    return (
      <AppFrame>
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <p style={{ margin: 0, fontSize: '16px' }}>Your program isn&apos;t set up yet.</p>
          <Link href="/onboarding" style={btnDark(false)}>Finish setup</Link>
        </div>
      </AppFrame>
    );
  }

  const logged = rows.filter((r) => r.status === 'completed' && r.day_type !== 'off');
  const missed = rows.filter((r) => r.status === 'skipped_unavailable' || r.status === 'skipped_soreness');
  const tosses = logged.filter((r) => r.day_type === 'long_toss' && r.actual_distance != null).map((r) => Number(r.actual_distance));
  const longest = tosses.length ? Math.max(...tosses) : null;

  const shown = rows.filter((r) => r.day_type !== 'off');
  const weeks = [];
  for (const r of shown) {
    const wk = Math.floor((r.slot_number - 1) / 7) + 1;
    let g = weeks.find((w) => w.wk === wk);
    if (!g) weeks.push((g = { wk, items: [] }));
    g.items.push(r);
  }

  return (
    <AppFrame phaseLabel={phaseLabel(profile.phase, profile.week_in_phase)}>
      <h1 style={{ ...display('64px'), marginTop: '8px' }}>History</h1>

      <div style={{ ...box, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
        <Stat value={logged.length} caption="Sessions logged" />
        <Stat value={longest != null ? longest : '—'} unit={longest != null ? 'ft' : ''} caption="Longest toss" />
        <Stat value={missed.length} caption="Missed" />
      </div>

      {error && <p style={{ margin: 0, fontSize: '14px', color: colors.error }}>Couldn&apos;t load all of your history: {error}</p>}

      {weeks.length === 0 ? (
        <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>Nothing logged yet. Your sessions show up here after you log them.</p>
          <Link href="/dashboard" style={btnDark(false)}>Go to today</Link>
        </div>
      ) : (
        weeks.map((w) => (
          <div key={w.wk} style={{ ...box, padding: '18px 16px 8px' }}>
            <div style={{ ...label, marginBottom: '6px' }}>{`Week ${w.wk}`}</div>
            {w.items.map((r, i) => {
              const d = parseLocalDate(r.scheduled_date);
              const skipped = r.status !== 'completed';
              const parts = [
                r.actual_throw_count != null ? `${r.actual_throw_count} throws` : null,
                r.actual_distance != null ? `${Number(r.actual_distance)} ft` : null,
                r.actual_velocity != null ? `${Number(r.actual_velocity)} mph` : null,
              ].filter(Boolean);
              return (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 0', borderTop: i ? `1px solid ${colors.lineOnBlue}` : 'none' }}>
                  <div style={{ width: '48px', textAlign: 'center', fontFamily: fonts.mono, fontWeight: 600 }}>
                    <div style={{ fontSize: '11px', letterSpacing: '0.04em', color: colors.onBlueMuted }}>{d ? WEEKDAY_SHORT[d.getDay()] : ''}</div>
                    <div style={{ fontSize: '20px' }}>{d ? d.getDate() : r.slot_number}</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '24px', letterSpacing: '0.02em', textTransform: 'uppercase', lineHeight: 1.05 }}>
                      {dayLabel(r.day_type, r.slot_number, daysForSlot(profile, r.slot_number), r.hybrid_role)}
                    </div>
                    <div style={{ fontSize: '14px', color: colors.onBlueMuted, marginTop: '2px' }}>
                      {skipped ? 'Missed' : parts.join(' · ') || 'Logged'}
                    </div>
                  </div>
                  {!skipped && (
                    <div style={{ textAlign: 'right', fontFamily: fonts.mono, fontWeight: 600, fontSize: '12px', lineHeight: 1.5 }}>
                      {r.rpe != null && <div>RPE {r.rpe}</div>}
                      {r.soreness != null && <div style={{ color: colors.onBlueMuted }}>SORE {r.soreness}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))
      )}
    </AppFrame>
  );
}

function Stat({ value, unit, caption }) {
  return (
    <div>
      <div style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: '40px', lineHeight: 1 }}>
        {value}
        {unit && <span style={{ fontSize: '18px', marginLeft: '3px' }}>{unit}</span>}
      </div>
      <div style={{ fontSize: '12px', fontWeight: 600, color: colors.onBlueMuted, marginTop: '4px' }}>{caption}</div>
    </div>
  );
}
