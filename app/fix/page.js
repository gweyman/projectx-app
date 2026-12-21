'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { daysForSlot, dayLabel, parseLocalDate, postJson, WEEKDAY_SHORT } from '@/lib/dayTypes';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn, whiteBtn } from '@/components/Flow';

// Board: Fix a session. Change the numbers of a session logged in the last 7 days. Pain stays as logged.
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const input = { height: 48, boxSizing: 'border-box', padding: '0 12px', background: 'transparent', border: `1px solid ${colors.edge}`, borderRadius: 3, color: colors.white, fontFamily: fonts.body, fontSize: 16, width: '100%' };

export default function FixPage() {
  const router = useRouter();
  const { user, loading } = useRequireAuth();
  const { loading: dl, profile } = useAthleteData(user?.id);
  const [row, setRow] = useState(undefined);
  const [f, setF] = useState({});
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user?.id) return;
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) return setRow(null);
    createClient().from('sessions').select('*').eq('profile_id', user.id).eq('id', id).maybeSingle().then(({ data }) => {
      setRow(data ?? null);
      if (data) setF({ count: data.actual_throw_count ?? '', dist: data.actual_distance ?? '', velo: data.actual_velocity ?? '', rpe: data.rpe ?? '', sore: data.soreness ?? '' });
    });
  }, [user?.id]);
  if (loading || dl || row === undefined) return null;
  const ok = row && row.status === 'completed' && row.day_type !== 'off' && row.day_type !== 'game';
  if (!ok) return (<Flow close="/history"><p style={{ margin: 0, fontSize: 16 }}>We couldn&apos;t find a session you can change.</p><Link href="/history" style={redBtn(false)}>Back to history</Link></Flow>);
  const d = parseLocalDate(row.scheduled_date);
  const limit = new Date(); limit.setHours(0, 0, 0, 0); limit.setDate(limit.getDate() - 7);
  const locked = !d || d < limit;
  const name = dayLabel(row.day_type, row.slot_number, daysForSlot(profile, row.slot_number), row.hybrid_role);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const field = (k, title, extra = {}) => (
    <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={mono}>{title}</span>
      <input inputMode="numeric" style={input} value={f[k]} onChange={(e) => set(k, e.target.value.replace(/[^0-9.]/g, ''))} {...extra} /></label>
  );
  async function save() {
    setMsg(null); setBusy(true);
    try {
      await postJson('/api/session/edit', { sessionId: row.id, throwCount: f.count, actualDistance: f.dist, actualVelocity: f.velo, rpe: f.rpe, soreness: f.sore });
      router.push(`/review?id=${row.id}`);
    } catch (e) { setMsg(e.message); setBusy(false); }
  }
  return (
    <Flow close="/history">
      <Link href="/history" style={{ ...mono, color: colors.white, textDecoration: 'none' }}>← HISTORY</Link>
      <h1 style={bigTitle(48)}>Fix a<br />session</h1>
      <div style={mono}>{d ? `${WEEKDAY_SHORT[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()} · ` : ''}{name.toUpperCase()}</div>
      {locked ? <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>This session is more than 7 days old, so it can&apos;t be changed.</p> : (
        <>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Typed something wrong? Change it here. Your next targets update to match.</p>
          {field('count', 'THROWS')}
          {row.actual_distance != null && field('dist', 'DISTANCE (FT)')}
          {row.actual_velocity != null && field('velo', 'TOP SPEED (MPH)')}
          {field('rpe', 'EFFORT (1-10)')}
          {field('sore', 'HOW SORE AFTERWARD (1-10)')}
          <p style={{ margin: 0, fontSize: 13, color: colors.muted }}>Only the last 7 days can be changed. Pain you logged stays as it is. To change that, contact us from Help.</p>
        </>
      )}
      {msg && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{msg}</div>}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {!locked && <button type="button" disabled={busy} onClick={save} style={redBtn(busy)}>{busy ? 'Saving…' : 'Save changes'}</button>}
        <Link href={`/review?id=${row.id}`} style={whiteBtn}>{locked ? 'Back' : 'Cancel'}</Link>
      </div>
    </Flow>
  );
}
