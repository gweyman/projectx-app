'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { daysForSlot, dayLabel, dayCode, dayTone, parseLocalDate, WEEKDAY_SHORT } from '@/lib/dayTypes';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Boards: History, History empty. Logged sessions, newest first, grouped by program week.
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
      .select('id, slot_number, scheduled_date, day_type, hybrid_role, status, actual_throw_count, actual_distance, actual_velocity, rpe, soreness, fatigue, pain_flag, notes')
      .eq('profile_id', user.id)
      .in('status', ['completed', 'skipped_unavailable', 'skipped_soreness'])
      .order('slot_number', { ascending: false })
      .limit(200)
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) setError(err.message);
        setRows(data ?? []);
      });
    return () => { active = false; };
  }, [user?.id]);

  if (authLoading || loading || rows === null) return null;

  const shown = rows.filter((r) => r.day_type !== 'off' || r.status !== 'completed');
  const logged = rows.filter((r) => r.status === 'completed' && r.day_type !== 'off');
  const totalThrows = logged.reduce((n, r) => n + (r.actual_throw_count ?? 0), 0);
  const velos = logged.map((r) => Number(r.actual_velocity)).filter((v) => v > 0);
  const top = velos.length ? Math.max(...velos) : null;
  const weeks = [];
  for (const r of shown) {
    const wk = Math.floor((r.slot_number - 1) / 7) + 1;
    let g = weeks.find((w) => w.wk === wk);
    if (!g) weeks.push((g = { wk, items: [] }));
    g.items.push(r);
  }
  const stat = (name, v) => (
    <div style={{ flex: 1 }}>
      <div style={label}>{name}</div>
      <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 44, lineHeight: 1, marginTop: 4 }}>{v}</div>
    </div>
  );

  return (
    <AppFrame>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: 55, lineHeight: 1, textTransform: 'uppercase' }}>History</h1>
      <div style={{ display: 'flex', gap: 12 }}>
        {stat('DAYS THROWN', logged.length)}
        {stat('TOTAL THROWS', totalThrows)}
        {stat('TOP VELO', top ?? '—')}
      </div>
      <Link href="/progress" style={{ ...label, color: colors.white, textDecoration: 'underline' }}>SEE PROGRESS ›</Link>
      {error && <p style={{ margin: 0, fontSize: 14, color: colors.error }}>Couldn&apos;t load all of your history: {error}</p>}

      {weeks.length === 0 ? (
        <div style={{ borderTop: `1px solid ${colors.line}`, paddingTop: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 30, letterSpacing: '0.06em' }}>NOTHING LOGGED YET</div>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Every session you log shows up here, with how it felt.</p>
          <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 55, borderRadius: 4, backgroundColor: colors.blue, color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.08em' }}>BACK TO HOME</Link>
        </div>
      ) : (
        weeks.map((w) => (
          <div key={w.wk}>
            <div style={{ ...label, borderBottom: `1px solid ${colors.line}`, paddingBottom: 8 }}>WEEK {w.wk}</div>
            {w.items.map((r) => {
              const d = parseLocalDate(r.scheduled_date);
              const skipped = r.status !== 'completed';
              const days = daysForSlot(profile, r.slot_number);
              const parts = [
                r.actual_throw_count != null ? `${r.actual_throw_count} THROWS` : null,
                r.actual_distance != null ? `${Number(r.actual_distance)} FT` : null,
                r.actual_velocity != null ? `${Number(r.actual_velocity)} MPH` : null,
              ].filter(Boolean).join(' · ');
              const feel = !skipped ? [r.soreness != null && `ARM ${r.soreness}`, r.fatigue != null && `FATIGUE ${r.fatigue}`, r.pain_flag ? 'PAIN FLAGGED' : 'NO PAIN'].filter(Boolean).join(' · ') : null;
              const tone = skipped ? colors.quiet : dayTone(r.day_type);
              const body = (
                <div style={{ display: 'flex', gap: 12, padding: '14px 0', borderBottom: `1px solid ${colors.line}`, alignItems: 'flex-start' }}>
                  <div style={{ width: 46, textAlign: 'center' }}>
                    <div style={{ ...label, fontSize: 11 }}>{d ? `${WEEKDAY_SHORT[d.getDay()]} ${d.getDate()}` : r.slot_number}</div>
                    <div style={{ marginTop: 4, height: 30, borderRadius: 3, border: `1px solid ${tone}`, color: tone, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: 16 }}>{skipped ? '—' : dayCode(r.day_type, r.slot_number, days, r.hybrid_role)}</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 22, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{skipped ? 'SKIPPED' : dayLabel(r.day_type, r.slot_number, days, r.hybrid_role)}</div>
                    <div style={{ ...label, fontSize: 11, marginTop: 4 }}>{skipped ? 'MARKED SKIPPED' : parts || 'LOGGED'}</div>
                    {feel && <div style={{ ...label, fontSize: 11, color: colors.muted, marginTop: 2 }}>{feel}</div>}
                    {r.notes && !skipped && <div style={{ fontSize: 14, color: colors.muted, marginTop: 4, fontStyle: 'italic' }}>&ldquo;{r.notes.length > 80 ? `${r.notes.slice(0, 80)}…` : r.notes}&rdquo;</div>}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ ...label, fontSize: 10 }}>RPE</div>
                    <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 26 }}>{skipped ? '—' : r.rpe ?? '—'}</div>
                  </div>
                </div>
              );
              return skipped ? <div key={r.id}>{body}</div> : <Link key={r.id} href={`/review?id=${r.id}`} style={{ display: 'block', textDecoration: 'none', color: colors.white }}>{body}</Link>;
            })}
          </div>
        ))
      )}
    </AppFrame>
  );
}
