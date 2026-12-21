'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { daysForSlot, dayLabel, isRestSlot, isFutureDay, postJson, isPastDay, parseLocalDate, WEEKDAY_SHORT } from '@/lib/dayTypes';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn, whiteBtn, Scale } from '@/components/Flow';
import { savePendingLog } from '@/lib/pendingLog';
import { useRouter } from 'next/navigation';

// Boards: Log 1 (what you threw), Log 2 (how it felt), Log 3 (any pain), and the
// three results: on target, pain flagged (Deload), pain flagged twice (see a doctor).
const SORENESS_NOTE = {
  1: 'No soreness. Arm feels fresh.', 2: 'No soreness. Arm feels fresh.',
  3: 'Mild awareness. Slight fatigue, loosens up right away.',
  4: 'Noticeable soreness. Aware at rest but the arm responds once warmed up.',
  5: 'Moderate soreness. Affected warmup, felt heavy or stiff early.', 6: 'Moderate soreness. Affected warmup, felt heavy or stiff early.',
  7: 'Significant soreness. Affected mechanics and effort level.', 8: 'Significant soreness. Affected mechanics and effort level.',
  9: 'Severe. You may have altered your motion to compensate.', 10: 'Cannot throw. Full rest required.',
};

function Stepper({ value, onChange, step = 1, min = 0 }) {
  const b = { width: 54, height: 54, boxSizing: 'border-box', border: `1px solid ${colors.edge}`, borderRadius: 3, backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 30, cursor: 'pointer' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <button type="button" aria-label="Less" style={b} onClick={() => onChange(Math.max(min, value - step))}>–</button>
      <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 56, lineHeight: 1 }}>{value}</div>
      <button type="button" aria-label="More" style={b} onClick={() => onChange(value + step)}>+</button>
    </div>
  );
}

function YesNo({ value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {[['yes', 'YES'], ['no', 'NO']].map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(value === v ? '' : v)} style={{ flex: 1, height: 48, borderRadius: 3, border: `1px solid ${value === v ? colors.blue : colors.edge}`, backgroundColor: value === v ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.mono, fontWeight: 600, fontSize: 13, letterSpacing: '0.08em', cursor: 'pointer' }}>{l}</button>
      ))}
    </div>
  );
}

function Stat({ name, value, unit, target, ok }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: `1px solid ${colors.line}` }}>
      <div>
        <div style={mono}>{name}</div>
        {target && <div style={{ ...mono, fontSize: 10, color: colors.muted, marginTop: 2 }}>TARGET {target}</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 34 }}>{value}</span>
        <span style={mono}>{unit}</span>
        {ok != null && <span style={{ color: ok ? colors.green : colors.muted, fontSize: 18, marginLeft: 6 }}>{ok ? '✓' : '·'}</span>}
      </div>
    </div>
  );
}

export default function ReportPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile, today } = useAthleteData(user?.id);
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ count: null, hitDist: '', dist: null, hitVelo: '', velo: null, rpe: null, soreness: null, fatigue: null, pain: '', notes: '' });
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [netFail, setNetFail] = useState(false);
  const [lastBody, setLastBody] = useState(null);
  const router = useRouter();

  if (authLoading || loading) return null;

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const late = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('late') === '1';
  const lateOk = late && !!today && isPastDay(today.scheduled_date);
  const reportable = profile?.program_ready && today && !isFutureDay(today.scheduled_date) && !isRestSlot(today) && (today.pre_soreness != null || lateOk);

  if (!reportable) {
    return (
      <Flow>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>
          {!profile?.program_ready ? "Your program isn't set up yet." : "There's no session to report right now. Start today's session and do your arm check first."}
        </p>
        <Link href={profile?.program_ready ? '/session' : '/onboarding'} style={redBtn(false)}>{profile?.program_ready ? 'Go to session' : 'Finish setup'}</Link>
      </Flow>
    );
  }

  const tCount = today.target_throw_count_min ?? today.target_throw_count;
  const tGoal = today.target_throw_count ?? tCount;
  const tDist = today.target_distance != null ? Number(today.target_distance) : null;
  const tVelo = today.target_velocity != null ? Number(today.target_velocity) : null;
  const count = f.count ?? tGoal ?? 0;
  // Distance is the main target. Velocity only counts when the athlete has a radar gun
  // (it unlocks that section), or when velocity is the only target on the day. They only
  // have to hit one of the two.
  const hasRadar = Array.isArray(profile?.equipment) && profile.equipment.includes('Radar gun');
  const showDist = tDist != null;
  const showVelo = tVelo != null && (hasRadar || !showDist);
  const dist = f.hitDist === 'yes' ? tDist : f.hitDist === 'no' ? (f.dist ?? tDist) : null;
  const velo = f.hitVelo === 'yes' ? tVelo : f.hitVelo === 'no' ? (f.velo ?? tVelo) : null;
  const distAnswered = !showDist || !!f.hitDist;
  const veloAnswered = !showVelo || !!f.hitVelo;
  // With both showing, one answer is enough; otherwise the one that shows must be answered.
  const log1Ready = showDist && showVelo ? !!(f.hitDist || f.hitVelo) : distAnswered && veloAnswered;
  const name = dayLabel(today.day_type, today.slot_number, daysForSlot(profile, today.slot_number), today.hybrid_role);

  async function submit() {
    setSaving(true);
    setSubmitError(null);
    setNetFail(false);
    const payload = {
        sessionId: today.id,
        lateLog: lateOk,
        actualVelocity: showVelo && velo != null ? velo : '',
        actualDistance: showDist && dist != null ? dist : '',
        throwCount: count,
        soreness: f.soreness,
        rpe: f.rpe,
        fatigue: f.fatigue,
        painFlag: f.pain === 'yes',
        notes: f.notes,
    };
    setLastBody(payload);
    try {
      const res = await postJson('/api/session/report', payload);
      setResult(res);
    } catch (e) {
      setNetFail(!!e.network);
      setSubmitError(e.message);
    } finally {
      setSaving(false);
    }
  }

  // ---- Results ----
  if (result) {
    const types = (result.flags ?? []).map((x) => x.type);
    const effort = (
      <div>
        <Stat name="EFFORT (RPE)" value={f.rpe} unit="/ 10" />
        <Stat name="ARM NOW" value={f.soreness} unit="/ 10" />
        <Stat name="FATIGUE" value={f.fatigue} unit="/ 10" />
      </div>
    );
    if (types.includes('phase_transition')) {
      return (
        <Flow close={null}>
          <div style={mono}>{name} · DONE</div>
          <h1 style={bigTitle(56)}>New<br /><span style={{ color: colors.tan }}>phase</span></h1>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>{result.messages?.length ? result.messages.join(' ') : 'Your session is logged and your plan has moved on.'}</p>
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link href="/phase" style={redBtn(false)}>See my phase</Link>
            <Link href="/dashboard" style={whiteBtn}>Back to home</Link>
          </div>
        </Flow>
      );
    }
    if (types.includes('pain_see_doctor')) {
      return (
        <Flow close={null}>
          <div style={mono}>PAIN FLAGGED TWICE</div>
          <h1 style={bigTitle(56)}>Stop<br /><span style={{ color: colors.tan }}>throwing</span></h1>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>You&apos;ve reported pain two sessions in a row. Please stop throwing and see a doctor or other qualified medical professional before you throw again. This app can&apos;t diagnose or treat pain.</p>
          <div style={{ borderTop: `1px solid ${colors.line}`, paddingTop: 14 }}><div style={mono}>YOUR PLAN</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 28, marginTop: 4 }}>OFF UNTIL YOU&apos;RE CLEARED</div></div>
          <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
        </Flow>
      );
    }
    if (types.includes('deload')) {
      return (
        <Flow close={null}>
          <div style={mono}>{name} · LOGGED</div>
          <h1 style={bigTitle(56)}>Session<br /><span style={{ color: colors.tan }}>logged</span></h1>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>You flagged pain during that session, so your next week is a Deload: short, easy throws with rest days between, no questions asked. This doesn&apos;t count against your progress, and it&apos;s not a miss.</p>
          <div>
            <div style={mono}>NEXT 7 DAYS · DELOAD WEEK</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginTop: 8 }}>
              {['D', 'D', 'D', 'D', 'D', 'D', 'D'].map((x, i) => <div key={i} style={{ height: 44, borderRadius: 3, border: `1px solid ${colors.deload}`, color: colors.deload, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: 20 }}>{x}</div>)}
            </div>
          </div>
          {effort}
          <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
        </Flow>
      );
    }
    const nx = result.next;
    const nd = nx ? parseLocalDate(nx.scheduled_date) : null;
    const nextName = nx ? dayLabel(nx.day_type, nx.slot_number, daysForSlot(profile, nx.slot_number)) : null;
    return (
      <Flow close={null}>
        <div style={mono}>{name} · DONE</div>
        <h1 style={bigTitle(56)}>Session<br /><span style={{ color: colors.tan }}>logged</span></h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>
          {result.messages?.length ? result.messages.join(' ') : 'Good work. Your data has been recorded and your next session has been updated.'}
        </p>
        <div>
          <Stat name="THROWS" value={count} unit="" target={tGoal != null ? `${tGoal}` : null} ok={tCount != null ? count >= tCount : null} />
          {showDist && dist != null && <Stat name="DISTANCE" value={dist} unit="FT" target={String(tDist)} ok={dist >= tDist} />}
          {showVelo && velo != null && <Stat name="VELOCITY" value={velo} unit="MPH" target={String(tVelo)} ok={velo >= tVelo} />}
          {effort}
        </div>
        {nextName && (
          <div style={{ borderTop: `1px solid ${colors.line}`, paddingTop: 14 }}>
            <div style={mono}>NEXT UP</div>
            <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 28, marginTop: 4, textTransform: 'uppercase' }}>{nd ? `${WEEKDAY_SHORT[nd.getDay()]} ${nd.getDate()} · ` : ''}{nextName}</div>
          </div>
        )}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Link href="/dashboard" style={redBtn(false)}>Back to home</Link>
          <Link href="/history" style={whiteBtn}>See history</Link>
        </div>
      </Flow>
    );
  }

  // ---- Log not saved: the answers stay on screen, so Try again resends them. ----
  if (submitError && !saving) {
    const saveForLater = () => {
      if (savePendingLog(user.id, lastBody)) router.push('/dashboard');
      else setSubmitError("We couldn't keep it on this phone. Keep this screen open and try again.");
    };
    return (
      <Flow>
        <div style={mono}>LOG NOT SAVED</div>
        <h1 style={bigTitle(52)}>Couldn&apos;t save<br />your log</h1>
        {netFail ? (
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Your numbers are safe on this phone. Try again now, or save it for later and we&apos;ll send it as soon as you&apos;re back online.</p>
        ) : (
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Your numbers are still here on this screen. Try again, and if it keeps failing, check your connection.</p>
        )}
        <p style={{ margin: 0, fontSize: 13, color: colors.muted }}>{submitError}</p>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={submit} style={redBtn(false)}>Try again</button>
          {netFail ? <button type="button" onClick={saveForLater} style={{ ...whiteBtn, cursor: 'pointer' }}>Save for later</button> : <Link href="/dashboard" style={whiteBtn}>Back to home</Link>}
        </div>
      </Flow>
    );
  }

  // ---- Log 1 ----
  if (step === 1) {
    return (
      <Flow>
        <div style={mono}>LOG 1 OF 3</div>
        <h1 style={bigTitle(52)}>What did<br />you throw?</h1>
        <div>
          <div style={mono}>TOTAL THROWS</div>
          <div style={{ ...mono, fontSize: 10, color: colors.muted, margin: '4px 0 10px' }}>{tCount != null ? `TARGET ${tGoal}` : ''}</div>
          <Stepper value={count} onChange={(n) => set('count', n)} />
        </div>
        {showDist && (
          <div>
            <div style={mono}>DID YOU HIT YOUR DISTANCE?</div>
            <div style={{ ...mono, fontSize: 10, color: colors.muted, margin: '4px 0 10px' }}>TARGET {tDist} FT</div>
            <YesNo value={f.hitDist} onChange={(v) => setF((x) => ({ ...x, hitDist: v, dist: v === 'no' ? Math.max(0, tDist - 5) : null }))} />
            {f.hitDist === 'no' && <div style={{ marginTop: 12 }}><Stepper value={f.dist ?? tDist} onChange={(n) => set('dist', n)} step={5} /></div>}
          </div>
        )}
        {showVelo && (
          <div>
            <div style={mono}>{showDist ? 'RADAR GUN: DID YOU HIT YOUR VELOCITY?' : 'DID YOU HIT YOUR VELOCITY?'}</div>
            <div style={{ ...mono, fontSize: 10, color: colors.muted, margin: '4px 0 10px' }}>TARGET {tVelo} MPH</div>
            <YesNo value={f.hitVelo} onChange={(v) => setF((x) => ({ ...x, hitVelo: v, velo: v === 'no' ? Math.max(0, tVelo - 1) : null }))} />
            {f.hitVelo === 'no' && <div style={{ marginTop: 12 }}><Stepper value={f.velo ?? tVelo} onChange={(n) => set('velo', n)} /></div>}
          </div>
        )}
        {showDist && (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: colors.muted }}>
            {showVelo
              ? 'Distance is your main target. You only need to hit one of the two, so if you can’t get the full distance because of space, your radar gun velocity counts instead.'
              : 'Distance is your main target. Add a radar gun in Profile, Gear, and a velocity target unlocks here too.'}
          </p>
        )}
        <div style={{ marginTop: 'auto' }}>
          <button type="button" disabled={!log1Ready} onClick={() => setStep(2)} style={redBtn(!log1Ready)}>Next</button>
        </div>
      </Flow>
    );
  }

  // ---- Log 2 ----
  if (step === 2) {
    const ok = f.rpe && f.soreness && f.fatigue;
    return (
      <Flow>
        <div style={mono}>LOG 2 OF 3</div>
        <h1 style={bigTitle(52)}>How did<br />it feel?</h1>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={mono}>EFFORT (RPE)</div>
            <Link href="/rpe" style={{ ...mono, color: colors.white, textDecoration: 'underline' }}>WHAT IS RPE?</Link>
          </div>
          <Scale value={f.rpe} onPick={(n) => set('rpe', n)} lo="EASY" hi="MAX EFFORT" name="Effort, RPE" />
          <p style={{ margin: '8px 0 0', fontSize: 14, color: colors.muted }}>6 is a moderate day. 8 is a hard long toss.</p>
        </div>
        <div>
          <div style={{ ...mono, marginBottom: 8 }}>ARM SORENESS NOW</div>
          <Scale value={f.soreness} onPick={(n) => set('soreness', n)} lo="NONE" hi="CAN'T THROW" name="Arm soreness" />
          {f.soreness && <p style={{ margin: '8px 0 0', fontSize: 14, color: colors.muted }}>{SORENESS_NOTE[f.soreness]}</p>}
        </div>
        <div>
          <div style={{ ...mono, marginBottom: 8 }}>OVERALL FATIGUE</div>
          <Scale value={f.fatigue} onPick={(n) => set('fatigue', n)} lo="FRESH" hi="DRAINED" name="Overall fatigue" />
        </div>
        <div style={{ marginTop: 'auto', display: 'flex', gap: 10 }}>
          <button type="button" onClick={() => setStep(1)} style={{ ...whiteBtn, width: 110, cursor: 'pointer' }}>Back</button>
          <button type="button" disabled={!ok} onClick={() => setStep(3)} style={redBtn(!ok)}>Next</button>
        </div>
      </Flow>
    );
  }

  // ---- Log 3 ----
  const opt = (v, l) => (
    <button key={v} type="button" aria-pressed={f.pain === v} onClick={() => set('pain', f.pain === v ? '' : v)} style={{ width: '100%', minHeight: 56, padding: '0 16px', borderRadius: 3, border: `1px solid ${f.pain === v ? colors.blue : colors.edge}`, backgroundColor: f.pain === v ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 20, letterSpacing: '0.06em', textAlign: 'left', cursor: 'pointer' }}>{l}</button>
  );
  return (
    <Flow>
      <div style={mono}>LOG 3 OF 3</div>
      <h1 style={bigTitle(52)}>Any<br />pain?</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Any sharp pain, popping or discomfort? Soreness is normal. Pain is different. Be honest.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {opt('no', 'NO, JUST NORMAL SORENESS')}
        {opt('yes', 'YES, SOMETHING FELT OFF')}
      </div>
      <label style={{ display: 'block' }}>
        <div style={{ ...mono, marginBottom: 8 }}>ANYTHING ELSE? (OPTIONAL)</div>
        <textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} rows={4} placeholder="Mechanics felt off, weather, cut it short..." style={{ width: '100%', boxSizing: 'border-box', padding: 12, backgroundColor: 'transparent', border: `1px solid ${colors.edge}`, borderRadius: 3, color: colors.white, fontFamily: fonts.body, fontSize: 16, resize: 'vertical' }} />
      </label>
      {submitError && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{submitError}</div>}
      <div style={{ marginTop: 'auto', display: 'flex', gap: 10 }}>
        <button type="button" onClick={() => setStep(2)} style={{ ...whiteBtn, width: 110, cursor: 'pointer' }}>Back</button>
        <button type="button" disabled={!f.pain || saving} onClick={submit} style={redBtn(!f.pain || saving)}>{saving ? 'Saving…' : 'Submit session'}</button>
      </div>
    </Flow>
  );
}
