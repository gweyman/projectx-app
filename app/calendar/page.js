'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { createClient } from '@/lib/supabaseClient';
import { daysForSlot, dayCode, dayTone } from '@/lib/dayTypes';
import { projectDays, lastPreviewDate } from '@/lib/calendarProjection';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

const MONTH_NAMES = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const LEGEND = [
  ['MODERATE', colors.amber],
  ['LONG TOSS', colors.green],
  ['BULLPEN', colors.bullpen],
  ['LIGHT CATCH', colors.cyan],
  ['RECOVERY', colors.red],
  ['DELOAD', colors.deload],
];
const pad = (n) => String(n).padStart(2, '0');
const key = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

// Board: Calendar. Day grid only: no throw counts, no distances.
export default function CalendarPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile } = useAthleteData(user?.id);
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [rows, setRows] = useState(null);
  const [plan, setPlan] = useState(null); // { profile, last } for the four week preview

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const supabase = createClient();
    Promise.all([
      supabase.from('profiles').select('phase, phase_start_slot, days_per_week, prev_days_per_week, days_change_slot, hybrid_graduated, shutdown, reentry_until_slot').eq('id', user.id).maybeSingle(),
      supabase.from('sessions').select('slot_number, scheduled_date').eq('profile_id', user.id).order('slot_number', { ascending: false }).limit(1),
    ]).then(([{ data: prof }, { data: last }]) => {
      if (active && prof && last && last[0]) setPlan({ profile: prof, last: last[0] });
    });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const from = key(ym.y, ym.m, 1);
    const to = key(ym.y, ym.m, new Date(ym.y, ym.m + 1, 0).getDate());
    createClient()
      .from('sessions')
      .select('slot_number, scheduled_date, day_type, hybrid_role, status')
      .eq('profile_id', user.id)
      .gte('scheduled_date', from)
      .lte('scheduled_date', to)
      .then(({ data }) => {
        if (active) setRows(data ?? []);
      });
    return () => {
      active = false;
    };
  }, [user?.id, ym.y, ym.m]);

  const todayStr = key(now.getFullYear(), now.getMonth(), now.getDate());
  const preview = useMemo(
    () => (plan ? projectDays(plan.profile, plan.last.slot_number, String(plan.last.scheduled_date).slice(0, 10), lastPreviewDate(todayStr)) : {}),
    [plan, todayStr]
  );

  if (authLoading || loading) return null;

  const byDate = {};
  (rows ?? []).forEach((r) => {
    byDate[String(r.scheduled_date).slice(0, 10)] = r;
  });
  const first = new Date(ym.y, ym.m, 1).getDay();
  const count = new Date(ym.y, ym.m + 1, 0).getDate();
  const todayKey = key(now.getFullYear(), now.getMonth(), now.getDate());
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(d);

  const go = (delta) => setYm(({ y, m }) => {
    const d = new Date(y, m + delta, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const arrow = { width: '44px', height: '44px', boxSizing: 'border-box', border: `1px solid ${colors.edge}`, borderRadius: '3px', backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '26px', cursor: 'pointer' };

  return (
    <AppFrame>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: '55px', lineHeight: 1, textTransform: 'uppercase' }}>Calendar</h1>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button type="button" aria-label="Previous month" onClick={() => go(-1)} style={arrow}>‹</button>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '26px', letterSpacing: '0.08em' }}>{MONTH_NAMES[ym.m]} {ym.y}</div>
        <button type="button" aria-label="Next month" onClick={() => go(1)} style={arrow}>›</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={i} style={{ ...label, textAlign: 'center', fontSize: '11px' }}>{d}</div>
        ))}
        {cells.map((d, i) => {
          if (d == null) return <div key={`b${i}`} />;
          const k = key(ym.y, ym.m, d);
          const r = byDate[k];
          const isToday = k === todayKey;
          const past = k < todayKey;
          const base = { height: '58px', boxSizing: 'border-box', borderRadius: '3px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px' };
          if (!r && preview[k] && k >= todayKey) {
            const pv = preview[k];
            if (pv.day_type === 'new_phase') {
              return (
                <div key={k} style={{ ...base, border: `1px solid ${colors.tan}`, opacity: 0.9 }}>
                  <div style={{ fontFamily: fonts.mono, fontSize: '11px', color: colors.muted }}>{d}</div>
                  <div style={{ fontFamily: fonts.mono, fontWeight: 600, fontSize: '8px', lineHeight: 1.1, textAlign: 'center', color: colors.tan, letterSpacing: '0.04em' }}>NEW<br />PHASE</div>
                </div>
              );
            }
            const pOff = pv.day_type === 'off';
            const pTone = dayTone(pv.day_type);
            return (
              <div key={k} style={{ ...base, border: `1px dashed ${colors.line}`, opacity: 0.55 }}>
                <div style={{ fontFamily: fonts.mono, fontSize: '11px', color: colors.muted }}>{d}</div>
                <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '20px', lineHeight: 1, color: pTone }}>
                  {pOff ? '—' : dayCode(pv.day_type, pv.slot, daysForSlot(plan.profile, pv.slot), pv.hybrid)}
                </div>
              </div>
            );
          }
          if (!r) {
            return (
              <div key={k} style={{ ...base, border: '1px dashed #2A2522' }}>
                <div style={{ fontFamily: fonts.mono, fontSize: '12px', color: colors.quiet }}>{d}</div>
              </div>
            );
          }
          const skipped = r.status === 'skipped_unavailable' || r.status === 'skipped_soreness';
          const off = r.day_type === 'off';
          const tone = skipped ? colors.quiet : dayTone(r.day_type);
          const code = skipped ? '✕' : off ? '—' : dayCode(r.day_type, r.slot_number, daysForSlot(profile, r.slot_number), r.hybrid_role);
          return (
            <div
              key={k}
              style={{
                ...base,
                border: `1px solid ${isToday ? tone : colors.line}`,
                backgroundColor: isToday && !off && !skipped ? tone : 'transparent',
                color: isToday && !off && !skipped ? colors.black : colors.white,
                opacity: past && !isToday ? 0.55 : 1,
              }}
            >
              <div style={{ fontFamily: fonts.mono, fontSize: '11px' }}>{d}</div>
              <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '20px', lineHeight: 1, color: isToday && !off && !skipped ? colors.black : tone }}>{code}</div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
        {LEGEND.map(([name, c]) => (
          <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: c }} />
            <span style={{ ...label, fontSize: '11px' }}>{name}</span>
          </div>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.5, color: colors.muted }}>
        Faded days are a look ahead. They can change based on how your sessions go.{Object.values(preview).some((p) => p.day_type === 'new_phase') && ' NEW PHASE marks where your plan changes.'}
      </p>
    </AppFrame>
  );
}
