'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { daysForSlot, dayLabel, parseLocalDate, WEEKDAY_SHORT } from '@/lib/dayTypes';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function Row({ name, value, unit, target, ok }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: `1px solid ${colors.line}` }}>
      <div><div style={mono}>{name}</div>{target && <div style={{ ...mono, fontSize: 10, color: colors.muted, marginTop: 2 }}>TARGET {target}</div>}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 32 }}>{value}</span><span style={mono}>{unit}</span>
        {ok != null && <span style={{ color: ok ? colors.green : colors.muted, marginLeft: 6 }}>{ok ? '✓' : '·'}</span>}
      </div>
    </div>
  );
}

// Board: Session review. A logged session, read only.
export default function ReviewPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile } = useAthleteData(user?.id);
  const [row, setRow] = useState(undefined);

  useEffect(() => {
    if (!user?.id) return;
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) return setRow(null);
    let active = true;
    createClient().from('sessions').select('*').eq('profile_id', user.id).eq('id', id).maybeSingle().then(({ data }) => active && setRow(data ?? null));
    return () => { active = false; };
  }, [user?.id]);

  if (authLoading || loading || row === undefined) return null;
  if (!row) {
    return (<Flow close="/history"><p>We couldn&apos;t find that session.</p><Link href="/history" style={redBtn(false)}>Back to history</Link></Flow>);
  }
  const d = parseLocalDate(row.scheduled_date);
  const name = dayLabel(row.day_type, row.slot_number, daysForSlot(profile, row.slot_number), row.hybrid_role);
  const tCount = row.target_throw_count_min ?? row.target_throw_count;
  const tDist = row.target_distance != null ? Number(row.target_distance) : null;
  const tVelo = row.target_velocity != null ? Number(row.target_velocity) : null;
  const when = row.completed_at ? new Date(row.completed_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null;
  const done = row.status === 'completed';
  return (
    <Flow close="/history">
      <div style={mono}>SESSION REVIEW</div>
      <h1 style={bigTitle(44)}>Your log</h1>
      <div>
        <div style={mono}>{d ? `${WEEKDAY_SHORT[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}` : ''}</div>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 28, textTransform: 'uppercase', marginTop: 4 }}>{name}{done ? ' · DONE' : ' · MISSED'}</div>
      </div>
      {done && (
        <div>
          {row.actual_throw_count != null && <Row name="THROWS" value={row.actual_throw_count} unit="" target={(row.target_throw_count ?? tCount) != null ? `${row.target_throw_count ?? tCount}` : null} ok={tCount != null ? row.actual_throw_count >= tCount : null} />}
          {row.actual_distance != null && <Row name="DISTANCE" value={Number(row.actual_distance)} unit="FT" target={tDist} ok={tDist != null ? Number(row.actual_distance) >= tDist : null} />}
          {row.actual_velocity != null && <Row name="VELOCITY" value={Number(row.actual_velocity)} unit="MPH" target={tVelo} ok={tVelo != null ? Number(row.actual_velocity) >= tVelo : null} />}
          {row.rpe != null && <Row name="EFFORT (RPE)" value={row.rpe} unit="/ 10" />}
          {row.soreness != null && <Row name="ARM NOW" value={row.soreness} unit="/ 10" />}
          {row.fatigue != null && <Row name="FATIGUE" value={row.fatigue} unit="/ 10" />}
          <Row name="ANY PAIN?" value={row.pain_flag ? 'YES' : 'NO'} unit="" />
        </div>
      )}
      {row.notes && (<div><div style={mono}>YOUR NOTES</div><p style={{ margin: '6px 0 0', fontSize: 16, lineHeight: 1.5 }}>{row.notes}</p></div>)}
      {(() => { const lim = new Date(); lim.setHours(0, 0, 0, 0); lim.setDate(lim.getDate() - 7); const fixable = done && row.day_type !== 'off' && row.day_type !== 'game' && d && d >= lim; return (
        <>
          <div style={{ ...mono, fontSize: 10, color: colors.muted }}>{when ? `LOGGED ${when} · ` : ''}{fixable ? 'YOU CAN FIX THIS LOG FOR 7 DAYS' : 'THIS LOG IS LOCKED'}{row.edited_at ? ' · EDITED' : ''}</div>
          {fixable && <Link href={`/fix?id=${row.id}`} style={{ ...mono, color: colors.white, textDecoration: 'underline' }}>FIX THIS SESSION ›</Link>}
        </>
      ); })()}
      <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
    </Flow>
  );
}
