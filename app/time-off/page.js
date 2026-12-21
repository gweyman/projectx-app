'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { parseLocalDate } from '@/lib/dayTypes';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Time off. Days the athlete tells us about ahead are skipped for them (the dashboard does the
// skipping through the same path as "I can't throw today"), so nothing counts as a miss.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REASONS = ['Travel', 'School', 'Family', 'Other'];
const fmt = (s) => { const d = parseLocalDate(s); return d ? `${MONTHS[d.getMonth()]} ${d.getDate()}` : s; };
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const input = { height: 48, boxSizing: 'border-box', padding: '0 12px', background: 'transparent', border: `1px solid ${colors.edge}`, borderRadius: 3, color: colors.white, fontFamily: fonts.body, fontSize: 16, width: '100%' };

export default function TimeOffPage() {
  const { user, loading } = useRequireAuth();
  const [rows, setRows] = useState(null);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await createClient().from('time_off').select('id, start_date, end_date, reason').eq('profile_id', user.id).gte('end_date', todayStr()).order('start_date', { ascending: true });
    setRows(data ?? []);
  }, [user?.id]);
  useEffect(() => { if (user?.id) load(); }, [user?.id, load]);
  if (loading || rows === null) return null;

  async function save() {
    setMsg(null);
    if (!start || !end) return setMsg('Pick your first and last day off.');
    if (end < start) return setMsg('The last day off cannot be before the first.');
    if (end < todayStr()) return setMsg('Time off has to include today or a day coming up.');
    if (rows.some((r) => start <= r.end_date && end >= r.start_date)) return setMsg('That overlaps time off you already added. Remove it first.');
    setBusy(true);
    const { error } = await createClient().from('time_off').insert({ profile_id: user.id, start_date: start, end_date: end, reason: why || null });
    setBusy(false);
    if (error) return setMsg(`We couldn't save that: ${error.message}`);
    setStart(''); setEnd(''); setWhy('');
    setMsg('Saved.');
    load();
  }
  async function remove(id) {
    const { error } = await createClient().from('time_off').delete().eq('id', id).eq('profile_id', user.id);
    if (error) return setMsg(`We couldn't remove that: ${error.message}`);
    load();
  }
  const days = (r) => Math.round((parseLocalDate(r.end_date) - parseLocalDate(r.start_date)) / 86400000) + 1;
  return (
    <Flow close="/profile">
      <Link href="/profile" style={{ ...mono, color: colors.white, textDecoration: 'none' }}>← PROFILE</Link>
      <h1 style={bigTitle(48)}>Time off</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Away for a trip, finals or a family week? Tell us ahead and we will plan around it.</p>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={mono}>FIRST DAY OFF</span><input type="date" min={todayStr()} value={start} onChange={(e) => { setStart(e.target.value); if (!end || end < e.target.value) setEnd(e.target.value); }} style={input} /></label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={mono}>LAST DAY OFF</span><input type="date" min={start || todayStr()} value={end} onChange={(e) => setEnd(e.target.value)} style={input} /></label>
      <div>
        <div style={mono}>WHY? (OPTIONAL)</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          {REASONS.map((r) => <button key={r} type="button" aria-pressed={why === r} onClick={() => setWhy(why === r ? '' : r)} style={{ flex: 1, minHeight: 44, borderRadius: 3, border: `1px solid ${why === r ? colors.blue : colors.edge}`, backgroundColor: why === r ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 16, textTransform: 'uppercase', cursor: 'pointer' }}>{r}</button>)}
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: colors.muted }}>Days you tell us about ahead of time are not counted as missed. We will adjust your plan for when you are back.</p>
      <div>
        <div style={{ ...mono, borderBottom: `1px solid ${colors.line}`, paddingBottom: 8 }}>COMING UP</div>
        {rows.length === 0 && <p style={{ margin: '12px 0 0', fontSize: 15, color: colors.muted }}>Nothing added.</p>}
        {rows.map((r) => (
          <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: `1px solid ${colors.line}` }}>
            <div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 22 }}>{fmt(r.start_date)} TO {fmt(r.end_date)}</div><div style={{ ...mono, fontSize: 11, color: colors.muted }}>{[r.reason, `${days(r)} ${days(r) === 1 ? 'DAY' : 'DAYS'}`].filter(Boolean).join(' · ').toUpperCase()}</div></div>
            <button type="button" onClick={() => remove(r.id)} style={{ ...mono, background: 'none', border: 'none', color: colors.white, textDecoration: 'underline', cursor: 'pointer', minHeight: 44 }}>REMOVE</button>
          </div>
        ))}
      </div>
      {msg && <div role="status" style={{ fontSize: 14, color: msg === 'Saved.' ? colors.tan : colors.error }}>{msg}</div>}
      <div style={{ marginTop: 'auto' }}><button type="button" disabled={busy} onClick={save} style={redBtn(busy)}>{busy ? 'Saving…' : 'Save time off'}</button></div>
    </Flow>
  );
}
