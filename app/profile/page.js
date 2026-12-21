'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { phaseLabel, postJson, parseLocalDate } from '@/lib/dayTypes';
import { ARM_OPTIONS, POSITION_OPTIONS, LEVEL_OPTIONS, GOAL_CHOICES, DAYS_OPTIONS } from '@/lib/intake';
import { checkNumbers, checkProfileEdit } from '@/lib/profileEdit';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SEASON = { in_season: 'IN', between_seasons: 'BETWEEN', shut_down: 'SHUT DOWN' };
const inputBox = { width: '100%', height: 48, boxSizing: 'border-box', padding: '0 12px', backgroundColor: 'transparent', border: `1px solid ${colors.edge}`, borderRadius: 3, color: colors.white, fontFamily: fonts.body, fontSize: 16 };

function Section({ title, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ ...label, borderBottom: `1px solid ${colors.line}`, paddingBottom: 8 }}>{title}</div>
      {children}
    </div>
  );
}
const Field = ({ name, children }) => (<label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={label}>{name}</span>{children}</label>);
const NavRow = ({ name, value, href, onClick }) => {
  const style = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, padding: '0 2px', borderBottom: `1px solid ${colors.line}`, color: colors.white, textDecoration: 'none', background: 'none', border: 'none', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: colors.line, width: '100%', cursor: 'pointer', fontFamily: fonts.body, fontSize: 16, textAlign: 'left' };
  const inner = (<><span style={label}>{name}</span><span style={{ fontSize: 15 }}>{value} ›</span></>);
  return href ? <Link href={href} style={style}>{inner}</Link> : <button type="button" onClick={onClick} style={style}>{inner}</button>;
};

// Board: Profile. Edit in place, one SAVE at the bottom.
export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile } = useAthleteData(user?.id);
  const [d, setD] = useState(null);
  const [form, setForm] = useState(null);
  const [nums, setNums] = useState({ velocity: '', longToss: '' });
  const [days, setDays] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    createClient()
      .from('profiles')
      .select('first_name, last_name, birthday, goal, game_date, arm, position, level, season_status, shutdown, top_velocity_mph, long_toss_max_ft, days_per_week, prev_days_per_week, days_change_slot, mound_distance_ft, equipment, notes, agreed_at, current_slot_number')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const p = data ?? {};
        setD(p);
        setForm({
          firstName: p.first_name ?? '', lastName: p.last_name ?? '', arm: p.arm ?? '', position: p.position ?? '', level: p.level ?? '', goal: p.goal ?? '',
          moundFt: p.mound_distance_ft != null ? String(Number(p.mound_distance_ft)) : '60.5', equipment: p.equipment ?? [],
          gameDate: /^\d{4}-\d{2}-\d{2}$/.test(p.game_date ?? '') ? p.game_date : '', notes: p.notes ?? '',
        });
      });
    return () => { active = false; };
  }, [user?.id]);

  if (authLoading || loading || !d || !form) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const bday = parseLocalDate(d.birthday);
  const savedDays = d.days_per_week ?? '';
  const picked = days ?? savedDays;
  const pending = d.days_change_slot != null && d.days_change_slot > (d.current_slot_number ?? 1);

  async function save() {
    setMsg(null);
    const r = checkProfileEdit(form);
    if (r.error) return setMsg(r.error);
    const wantsNums = nums.velocity !== '' || nums.longToss !== '';
    let n = null;
    if (wantsNums) {
      n = checkNumbers(nums, d);
      if (n.error) return setMsg(n.error);
    }
    setBusy(true);
    try {
      const sb = createClient();
      const { error } = await sb.from('profiles').update({ ...r.update, ...(n?.update ?? {}) }).eq('id', user.id);
      if (error) throw new Error(`We couldn't save that: ${error.message}`);
      let note = 'Saved.';
      if (days && days !== savedDays) {
        const res = await postJson('/api/plan/days', { daysPerWeek: days });
        note = res.unchanged ? 'Saved.' : 'Saved. Your days change starts next full week.';
        setDays(null);
      }
      setD((x) => ({ ...x, ...r.update, ...(n?.update ?? {}) }));
      setNums({ velocity: '', longToss: '' });
      setMsg(note);
      router.refresh();
    } catch (e) {
      setMsg(e.message);
    }
    setBusy(false);
  }

  const initials = `${(d.first_name ?? '')[0] ?? ''}${(d.last_name ?? '')[0] ?? ''}`.toUpperCase();
  const seg = (opts, val, on) => (
    <div style={{ display: 'flex', gap: 8 }}>
      {opts.map((o) => (
        <button key={o} type="button" aria-pressed={val === o} onClick={() => on(val === o ? '' : o)} style={{ flex: 1, height: 48, borderRadius: 3, border: `1px solid ${val === o ? colors.blue : colors.edge}`, backgroundColor: val === o ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 20, cursor: 'pointer' }}>{o}</button>
      ))}
    </div>
  );

  return (
    <AppFrame>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', border: `2px solid ${colors.tan}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: 26 }}>{initials}</div>
        <div>
          <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 30, textTransform: 'uppercase', lineHeight: 1 }}>{d.first_name} {d.last_name}</div>
          <div style={{ fontSize: 14, color: colors.muted, marginTop: 4 }}>{user?.email}</div>
        </div>
      </div>
      {profile?.program_ready && <div style={{ ...label, color: colors.tan }}>{phaseLabel(profile.phase, profile.week_in_phase).toUpperCase()}</div>}

      <Section title="PLAYER">
        <Field name="FIRST NAME"><input style={inputBox} value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
        <Field name="LAST NAME"><input style={inputBox} value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
        <Field name="BIRTHDAY"><div style={{ ...inputBox, display: 'flex', alignItems: 'center', color: colors.muted }}>{bday ? `${MONTHS[bday.getMonth()]} ${bday.getDate()}, ${bday.getFullYear()}` : '—'}</div></Field>
        <Field name="ARM">{seg(ARM_OPTIONS, form.arm, (v) => set('arm', v))}</Field>
        <Field name="POSITION"><select style={inputBox} value={form.position} onChange={(e) => set('position', e.target.value)}>{POSITION_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select></Field>
        <Field name="LEVEL"><select style={inputBox} value={form.level} onChange={(e) => set('level', e.target.value)}><option value="">Choose…</option>{LEVEL_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select></Field>
      </Section>

      <Section title="SEASON">
        <Field name="STATUS"><div style={{ ...inputBox, display: 'flex', alignItems: 'center', color: colors.muted }}>{SEASON[d.season_status] ?? '—'}</div></Field>
        <Field name="FIRST GAME">
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="date" style={{ ...inputBox, flex: 1, minWidth: 0 }} value={form.gameDate} onChange={(e) => set('gameDate', e.target.value)} />
            <button type="button" disabled={!form.gameDate} onClick={() => set('gameDate', '')} style={{ height: 48, padding: '0 16px', borderRadius: 3, border: `1px solid ${colors.edge}`, backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 18, letterSpacing: '0.06em', cursor: form.gameDate ? 'pointer' : 'not-allowed', opacity: form.gameDate ? 1 : 0.4 }}>CLEAR</button>
          </div>
          <span style={{ ...label, fontSize: 10, color: colors.muted }}>{form.gameDate ? 'TAP CLEAR, THEN SAVE, TO REMOVE IT.' : 'NO GAME SET. LEAVE IT BLANK IF YOU DON’T HAVE ONE.'}</span>
        </Field>
      </Section>

      <Section title="NUMBERS">
        <Field name={`TOP MOUND VELO${d.top_velocity_mph != null ? ` · NOW ${d.top_velocity_mph} MPH` : ''}`}><input style={inputBox} inputMode="numeric" placeholder="New number (mph)" value={nums.velocity} onChange={(e) => setNums((n) => ({ ...n, velocity: e.target.value.replace(/\D/g, '') }))} /></Field>
        <Field name={`LONG TOSS${d.long_toss_max_ft != null ? ` · NOW ${d.long_toss_max_ft} FT` : ''}`}><input style={inputBox} inputMode="numeric" placeholder="New number (ft)" value={nums.longToss} onChange={(e) => setNums((n) => ({ ...n, longToss: e.target.value.replace(/\D/g, '') }))} /></Field>
        <div style={{ ...label, fontSize: 10, color: colors.muted }}>NUMBERS CAN ONLY GO UP.</div>
      </Section>

      <Section title="PROGRAM">
        <Field name={`DAYS / WEEK · NOW ${savedDays ? savedDays.replace(' days', '') : '—'}`}>
          <div style={{ display: 'flex', gap: 6 }}>
            {DAYS_OPTIONS.map((v) => {
              const on = picked === v;
              return (
                <button key={v} type="button" aria-pressed={on} onClick={() => setDays(on && v !== savedDays ? null : v)}
                  style={{ flex: 1, minHeight: 48, borderRadius: 4, border: `1px solid ${on ? colors.blue : colors.edge}`, backgroundColor: on ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 22, cursor: 'pointer' }}>
                  {v.replace(' days', '')}
                </button>
              );
            })}
          </div>
        </Field>
        <Field name="GOAL"><select style={inputBox} value={form.goal} onChange={(e) => set('goal', e.target.value)}>{GOAL_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></Field>
        <div style={{ ...label, fontSize: 10, color: colors.muted }}>{pending ? 'A CHANGE IS WAITING FOR NEXT FULL WEEK.' : 'A CHANGE STARTS NEXT FULL WEEK.'}</div>
      </Section>

      <Section title="ACCOUNT">
        <NavRow name="EMAIL" value={user?.email} href="/profile/email" />
        <NavRow name="PASSWORD" value="Change" href="/forgot" />
      </Section>

      <Section title="MORE">
        <NavRow name="REMINDER" value="Daily nudge" href="/reminder" />
        <NavRow name="TIME OFF" value="Trips, finals" href="/time-off" />
        <NavRow name="GEAR" value="Equipment" href="/profile/gear" />
        <NavRow name="TERMS + WAIVER" value={d.agreed_at ? `Signed ${MONTHS[new Date(d.agreed_at).getMonth()]} ${new Date(d.agreed_at).getDate()}` : 'View'} href="/profile/terms" />
        <NavRow name="HELP + FEEDBACK" value="Questions, bugs" href="/help" />
      </Section>

      <Section title="ACCOUNT ACTIONS">
        <NavRow name="LOG OUT" value="" onClick={async () => { await createClient().auth.signOut(); router.push('/login'); router.refresh(); }} />
        <NavRow name="DELETE ACCOUNT" value="" href="/delete" />
      </Section>

      {msg && <div role="status" style={{ fontSize: 14, color: /^Saved/.test(msg) ? colors.tan : colors.error }}>{msg}</div>}
      <button type="button" disabled={busy} onClick={save} style={{ height: 55, border: 'none', borderRadius: 4, backgroundColor: colors.blue, color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.08em', opacity: busy ? 0.6 : 1, cursor: 'pointer' }}>{busy ? 'SAVING…' : 'SAVE'}</button>
    </AppFrame>
  );
}
