'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Reminder. A daily nudge on throwing days. The choice is saved on the profile.
const SLOTS = [['Morning', '07:00'], ['After school', '15:30'], ['Evening', '18:30']];
const label12 = (t) => { const [h, m] = (t || '18:30').split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const chip = (on) => ({ flex: 1, minHeight: 48, borderRadius: 3, border: `1px solid ${on ? colors.blue : colors.edge}`, backgroundColor: on ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 17, letterSpacing: '0.04em', textTransform: 'uppercase', cursor: 'pointer' });

export default function ReminderPage() {
  const { user, loading } = useRequireAuth();
  const [on, setOn] = useState(true);
  const [time, setTime] = useState('18:30');
  const [how, setHow] = useState('email');
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user?.id) return;
    createClient().from('profiles').select('reminder_on, reminder_time, reminder_channel').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (data?.reminder_time) { setOn(!!data.reminder_on); setTime(data.reminder_time); setHow(data.reminder_channel ?? 'email'); }
      setReady(true);
    });
  }, [user?.id]);
  if (loading || !ready) return null;
  async function save() {
    setBusy(true); setMsg(null);
    const { error } = await createClient().from('profiles').update({ reminder_on: on, reminder_time: time, reminder_channel: how }).eq('id', user.id);
    setBusy(false);
    setMsg(error ? `We couldn't save that: ${error.message}` : 'Saved.');
  }
  return (
    <Flow close="/profile">
      <Link href="/profile" style={{ ...mono, color: colors.white, textDecoration: 'none' }}>← PROFILE</Link>
      <h1 style={bigTitle(48)}>Daily<br />reminder</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>A nudge on your throwing days so you do not forget to log.</p>
      <button type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 60, padding: '0 2px', background: 'none', border: 'none', borderTop: `1px solid ${colors.line}`, borderBottom: `1px solid ${colors.line}`, color: colors.white, cursor: 'pointer', textAlign: 'left' }}>
        <span><span style={{ display: 'block', fontFamily: fonts.display, fontWeight: 800, fontSize: 22, letterSpacing: '0.04em' }}>REMIND ME</span><span style={{ ...mono, fontSize: 11, color: colors.muted }}>ON THROWING DAYS ONLY</span></span>
        <span style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: on ? colors.blue : colors.edge, position: 'relative' }}><span style={{ position: 'absolute', top: 3, left: on ? 25 : 3, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white }} /></span>
      </button>
      {on && (
        <>
          <div>
            <div style={mono}>WHAT TIME?</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {SLOTS.map(([n, t]) => <button key={n} type="button" aria-pressed={time === t} onClick={() => setTime(t)} style={chip(time === t)}>{n}</button>)}
            </div>
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={mono}>EXACT TIME · NOW {label12(time).toUpperCase()}</span>
            <input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} style={{ height: 48, boxSizing: 'border-box', padding: '0 12px', background: 'transparent', border: `1px solid ${colors.edge}`, borderRadius: 3, color: colors.white, fontFamily: fonts.body, fontSize: 16 }} />
          </label>
          <div>
            <div style={mono}>HOW?</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button type="button" aria-pressed={how === 'email'} onClick={() => setHow('email')} style={chip(how === 'email')}>Email</button>
              <button type="button" aria-pressed={how === 'push'} onClick={() => setHow('push')} style={chip(how === 'push')}>Phone notification</button>
            </div>
            <p style={{ margin: '8px 0 0', fontSize: 13, color: colors.muted }}>Phone notifications need the app added to your home screen.</p>
          </div>
          <div style={{ border: `1px solid ${colors.edge}`, borderRadius: 3, padding: '12px 14px' }}>
            <div style={mono}>WHAT IT LOOKS LIKE</div>
            <p style={{ margin: '8px 0 0', fontSize: 15, lineHeight: 1.5 }}><b>TRO · {label12(time)}</b><br />Today is Long Toss. Open TRO to see your numbers and start.</p>
          </div>
        </>
      )}
      <div style={{ ...mono, fontSize: 10, color: colors.muted }}>YOUR CHOICE IS SAVED. SENDING REMINDERS IS NOT TURNED ON YET · PLACEHOLDER</div>
      {msg && <div role="status" style={{ fontSize: 14, color: msg === 'Saved.' ? colors.tan : colors.error }}>{msg}</div>}
      <div style={{ marginTop: 'auto' }}><button type="button" disabled={busy} onClick={save} style={redBtn(busy)}>{busy ? 'Saving…' : 'Save reminder'}</button></div>
    </Flow>
  );
}
