'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { daysForSlot, dayLabel, isRestSlot, isFutureDay, startsLabel, postJson } from '@/lib/dayTypes';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn, Scale } from '@/components/Flow';
import { WARMUP, COOLDOWN, COOLDOWN_NOTE, drillLine } from '@/lib/drills';

// Boards: Session 1 (arm check), Session 2 and 2b (adjusted / no throwing),
// Session 3 and 3b (the session: warmup, the work, cooldown).
// Generic structure shared by every throwing day. Day-type-specific drill
// content does not exist yet (personalized drills are a future build-out).
function Section({ title, right, open, onToggle, children }) {
  return (
    <div style={{ borderTop: `1px solid ${colors.line}` }}>
      <button type="button" onClick={onToggle} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0', background: 'none', border: 'none', color: colors.white, cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.08em' }}>{title}</span>
        <span style={mono}>{right} {open ? '–' : '+'}</span>
      </button>
      {open && <div style={{ paddingBottom: 16 }}>{children}</div>}
    </div>
  );
}

function Checklist({ items, done, setDone, note }) {
  const rows = [...items.map((d) => ({ key: d.id, text: drillLine(d), id: d.id })), ...(note ? [{ key: 'note', text: note, id: null }] : [])];
  return (
    <div>
      {rows.map((r, i) => {
        const on = done.includes(i);
        return (
          <div key={r.key} style={{ display: 'flex', alignItems: 'center', gap: 6, borderTop: i ? `1px solid ${colors.line}` : 'none' }}>
            <button type="button" onClick={() => setDone(on ? done.filter((x) => x !== i) : [...done, i])} style={{ flex: 1, display: 'flex', gap: 14, alignItems: 'center', padding: '12px 0', background: 'none', border: 'none', color: colors.white, textAlign: 'left', cursor: 'pointer', fontFamily: fonts.body }}>
              <span style={{ width: 26, height: 26, boxSizing: 'border-box', border: `1px solid ${on ? colors.blue : colors.edge}`, backgroundColor: on ? colors.blue : 'transparent', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 26px' }}>{on ? '✓' : ''}</span>
              <span style={{ fontSize: 16, lineHeight: 1.4, flex: 1 }}>{r.text}</span>
            </button>
            {r.id && <Link href={`/drill?id=${r.id}`} aria-label={`How to do ${r.text}`} style={{ ...mono, color: colors.white, textDecoration: 'underline', padding: '12px 4px', minHeight: 44, display: 'flex', alignItems: 'center' }}>HOW ›</Link>}
          </div>
        );
      })}
    </div>
  );
}

export default function SessionPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, error, profile, today, reload } = useAthleteData(user?.id);
  const [sore, setSore] = useState(null);
  const [busy, setBusy] = useState(false);
  const [checkError, setCheckError] = useState(null);
  const [seeSession, setSeeSession] = useState(false);
  const [open, setOpen] = useState('warmup');
  const [warmDone, setWarmDone] = useState([]);
  const [coolDone, setCoolDone] = useState([]);

  if (authLoading || loading) return null;

  async function submitCheck() {
    setBusy(true);
    setCheckError(null);
    try {
      await postJson('/api/session/pre-check', { sessionId: today.id, soreness: sore });
      setSore(null);
      await reload();
    } catch (e) {
      setCheckError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <Flow><p>Couldn&apos;t load your session: {error}</p></Flow>;
  if (!profile?.program_ready || !today) {
    return (
      <Flow>
        <p style={{ fontSize: 16 }}>Your program isn&apos;t set up yet.</p>
        <Link href="/onboarding" style={redBtn(false)}>Finish setup</Link>
      </Flow>
    );
  }

  if (isFutureDay(today.scheduled_date)) {
    return (
      <Flow>
        <div style={mono}>NOT YET</div>
        <h1 style={bigTitle(56)}>Starts<br /><span style={{ color: colors.tan }}>{startsLabel(today.scheduled_date)}</span></h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Your first day is {startsLabel(today.scheduled_date)}, so there is no session to do yet. Come back then.</p>
        <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
      </Flow>
    );
  }

  const days = daysForSlot(profile, today.slot_number);
  const nameOf = (t) => dayLabel(t, today.slot_number, days, today.hybrid_role);
  const planned = nameOf(today.planned_day_type ?? today.day_type);
  const todayName = nameOf(today.day_type);
  const adj = today.soreness_adjustment;

  // Session 2b: too sore, or a rest day.
  if (isRestSlot(today)) {
    return (
      <Flow>
        <div style={mono}>{today.pre_soreness != null ? 'ARM CHECK' : 'TODAY'}</div>
        <h1 style={bigTitle(64)}>No throwing<br /><span style={{ color: colors.tan }}>today</span></h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>
          {adj?.message ?? 'No throwing today. Recovery is part of the program.'}
        </p>
        {today.pre_soreness != null && (
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <div style={{ flex: 1 }}><div style={mono}>PLANNED</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 24, textTransform: 'uppercase', marginTop: 4 }}>{planned}</div></div>
            <div style={{ flex: 1 }}><div style={mono}>TODAY</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 24, color: colors.tan, marginTop: 4 }}>OFF</div></div>
          </div>
        )}
        <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
      </Flow>
    );
  }

  // Session 1: arm check.
  if (today.pre_soreness == null) {
    return (
      <Flow>
        <div style={mono}>ARM CHECK · STEP 1 OF 3</div>
        <h1 style={bigTitle(56)}>How&apos;s your<br />arm?</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>How&apos;s it feeling right now? Today&apos;s session adjusts to your answer.</p>
        <div><div style={mono}>TODAY</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 28, textTransform: 'uppercase', marginTop: 4 }}>{todayName}</div></div>
        <Scale value={sore} onPick={setSore} lo="FRESH" hi="CAN'T THROW" name="Arm soreness from 1 to 10" />
        {checkError && <div role="alert" style={{ color: colors.error, fontSize: 14 }}>{checkError}</div>}
        <div style={{ marginTop: 'auto' }}>
          <button type="button" disabled={!sore || busy} onClick={submitCheck} style={redBtn(!sore || busy)}>{busy ? 'Checking…' : 'Check in'}</button>
        </div>
      </Flow>
    );
  }

  // Session 2: adjusted (shown once, until they tap through).
  if (today.planned_day_type && today.planned_day_type !== today.day_type && !seeSession) {
    return (
      <Flow>
        <div style={mono}>ARM CHECK · STEP 1 OF 3</div>
        <h1 style={bigTitle(56)}>We adjusted<br /><span style={{ color: colors.tan }}>today</span></h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>
          {adj?.message ?? "Your soreness is elevated today so we've dialed back the session. Take care of your arm and we'll push next time."}
        </p>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}><div style={mono}>PLANNED</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 24, textTransform: 'uppercase', marginTop: 4 }}>{planned}</div></div>
          <div style={{ flex: 1 }}><div style={mono}>TODAY</div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 24, textTransform: 'uppercase', color: colors.tan, marginTop: 4 }}>{todayName}</div></div>
        </div>
        <div style={{ marginTop: 'auto' }}><button type="button" onClick={() => setSeeSession(true)} style={redBtn(false)}>See today&apos;s session</button></div>
      </Flow>
    );
  }

  // Session 3 / 3b: the session.
  const count = today.target_throw_count_min ?? today.target_throw_count;
  const dist = today.target_distance != null ? Number(today.target_distance) : null;
  const velo = today.target_velocity != null ? Number(today.target_velocity) : null;
  const toggle = (k) => setOpen(open === k ? null : k);
  return (
    <Flow>
      <div style={mono}>SESSION · STEP 2 OF 3</div>
      <div>
        <div style={mono}>TODAY</div>
        <h1 style={{ ...bigTitle(44), marginTop: 6 }}>{todayName}</h1>
      </div>
      <div>
        <Section title="WARMUP" right={`${warmDone.length} / ${WARMUP.length}`} open={open === 'warmup'} onToggle={() => toggle('warmup')}>
          <Checklist items={WARMUP} done={warmDone} setDone={setWarmDone} />
        </Section>
        <Section title="THE WORK" right={count != null ? `${count}${today.target_throw_count_min != null ? '+' : ''} THROWS` : ''} open={open === 'work'} onToggle={() => toggle('work')}>
          {count != null && (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 58, lineHeight: 1 }}>{count}+</span>
              <span style={mono}>THROWS</span>
            </div>
          )}
          {(dist != null || velo != null) && (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              {dist != null && (<><span style={mono}>AT</span><span style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 58, lineHeight: 1 }}>{dist}</span><span style={mono}>FT</span></>)}
              {dist != null && velo != null && <span style={{ fontFamily: fonts.display, fontSize: 40 }}>/</span>}
              {velo != null && (<><span style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 58, lineHeight: 1 }}>{velo}</span><span style={mono}>MPH</span></>)}
            </div>
          )}
          {today.day_type === 'moderate_midslope' && (
            <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.5, color: colors.muted }}>Your main throws today are from the mound. Warm up and play catch however you like first.</p>
          )}
          <p style={{ margin: '12px 0 0', ...mono, color: colors.tan }}>FELT SOMETHING SHARP? STOP AND LOG IT.</p>
          <Link href="/report" style={{ display: 'inline-block', marginTop: 8, color: colors.white, fontSize: 14 }}>Log it now</Link>
        </Section>
        <Section title="COOLDOWN" right="AFTER" open={open === 'cool'} onToggle={() => toggle('cool')}>
          <Checklist items={COOLDOWN} note={COOLDOWN_NOTE} done={coolDone} setDone={setCoolDone} />
        </Section>
      </div>
      <div style={{ marginTop: 'auto' }}><Link href="/report" style={redBtn(false)}>Finished throwing</Link></div>
    </Flow>
  );
}
