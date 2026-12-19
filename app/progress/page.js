'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Board: Progress. Everything comes from what the athlete logged.
export default function ProgressPage() {
  const { user, loading } = useRequireAuth();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!user?.id) return;
    createClient().from('sessions').select('slot_number, day_type, status, actual_distance, actual_velocity, actual_throw_count, target_distance, target_velocity, target_throw_count_min, target_throw_count').eq('profile_id', user.id).eq('status', 'completed').order('slot_number').then(({ data }) => setRows(data ?? []));
  }, [user?.id]);
  if (loading || rows === null) return null;

  const done = rows.filter((r) => r.day_type !== 'off');
  const wk = (r) => Math.floor((r.slot_number - 1) / 7) + 1;
  const tosses = done.filter((r) => r.day_type === 'long_toss' && r.actual_distance != null);
  const byWeek = {};
  tosses.forEach((r) => { byWeek[wk(r)] = Math.max(byWeek[wk(r)] ?? 0, Number(r.actual_distance)); });
  const weeks = Object.keys(byWeek).map(Number).sort((a, b) => a - b);
  const maxD = Math.max(1, ...Object.values(byWeek));
  const bestLT = tosses.reduce((b, r) => (Number(r.actual_distance) > (b?.d ?? 0) ? { d: Number(r.actual_distance), w: wk(r) } : b), null);
  const velos = done.filter((r) => r.actual_velocity != null);
  const bestV = velos.reduce((b, r) => (Number(r.actual_velocity) > (b?.v ?? 0) ? { v: Number(r.actual_velocity), w: wk(r) } : b), null);
  const hit = (r) => {
    const t = r.target_throw_count_min ?? r.target_throw_count;
    if (t != null && r.actual_throw_count != null && r.actual_throw_count < t) return false;
    if (r.target_distance != null && r.actual_distance != null && Number(r.actual_distance) < Number(r.target_distance)) return false;
    if (r.target_velocity != null && r.actual_velocity != null && Number(r.actual_velocity) < Number(r.target_velocity)) return false;
    return true;
  };
  const onTarget = done.filter(hit).length;

  const stat = (n, v, u) => (<div style={{ flex: 1 }}><div style={label}>{n}</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 40, lineHeight: 1, marginTop: 4 }}>{v}<span style={{ ...label, marginLeft: 4 }}>{v === '—' ? '' : u}</span></div></div>);
  const best = (n, w, v) => (<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: `1px solid ${colors.line}` }}><div><div style={{ fontSize: 16 }}>{n}</div><div style={{ ...label, fontSize: 10, color: colors.muted }}>{w}</div></div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 28 }}>{v}</div></div>);

  return (
    <AppFrame>
      <Link href="/history" style={{ ...label, textDecoration: 'none', color: colors.white }}>‹ HISTORY</Link>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: 55, lineHeight: 1, textTransform: 'uppercase' }}>Progress</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Where you started and where you are now.</p>
      <div style={{ display: 'flex', gap: 12 }}>
        {stat('TOP VELO', bestV ? bestV.v : '—', 'MPH')}
        {stat('LONG TOSS', bestLT ? bestLT.d : '—', 'FT')}
        {stat('SESSIONS DONE', done.length, '')}
      </div>
      <div>
        <div style={{ ...label, marginBottom: 10 }}>LONG TOSS DISTANCE, BY WEEK</div>
        {weeks.length === 0 ? (<div style={{ fontSize: 14, color: colors.muted }}>Your Long Toss weeks show up here once you log one.</div>) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 120 }}>
            {weeks.map((w) => (<div key={w} title={`Week ${w}: ${byWeek[w]} ft`} style={{ flex: 1, height: `${(byWeek[w] / maxD) * 100}%`, minHeight: 6, backgroundColor: colors.tan, borderRadius: 2 }} />))}
          </div>
        )}
        {weeks.length > 0 && (<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, ...label, fontSize: 10 }}><span>WEEK {weeks[0]}</span><span>WEEK {weeks[weeks.length - 1]}</span></div>)}
      </div>
      <div>
        <div style={{ ...label, marginBottom: 6 }}>YOUR BESTS</div>
        {best('Longest Long Toss', bestLT ? `WEEK ${bestLT.w}` : 'NOT YET', bestLT ? `${bestLT.d} FT` : '—')}
        {best('Fastest throw', bestV ? `WEEK ${bestV.w}` : 'NOT YET', bestV ? `${bestV.v} MPH` : '—')}
        {best('Sessions on target', 'ALL SESSIONS', done.length ? `${onTarget} OF ${done.length}` : '—')}
      </div>
      <div style={{ ...label, fontSize: 10, color: colors.muted }}>NUMBERS COME FROM WHAT YOU LOG, SO LOG EVERY SESSION.</div>
    </AppFrame>
  );
}
