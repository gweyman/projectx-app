'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import WeekdayPicker from '@/components/WeekdayPicker';
import { weekdaysText } from '@/lib/weekdays';
import {
  SEASON_STATUS, SEASON_OPTIONS, SHUTDOWN_OPTIONS, SEASON_END_OPTIONS, GAMES_PER_WEEK_OPTIONS,
  ARM_OPTIONS, POSITION_OPTIONS, LEVEL_OPTIONS, GOAL_OPTIONS, RECENCY_OPTIONS,
  EQUIPMENT_OPTIONS, VELO_PROG_OPTIONS, WEIGHT_AGE_OPTIONS, UNKNOWN, CAGE_ONLY, MOUND_OPTIONS,
  velocityChoices, pulldownChoices, longTossChoices, missingFields,
  STEPS, STEP_COUNT, EMPTY_FORM, stepMissing, stepUpdate, resumeStep, profileToForm,
} from '@/lib/intake';

const s = {
  page: { minHeight: '100vh', backgroundColor: colors.black, padding: '40px 16px', fontFamily: fonts.body },
  wrap: { maxWidth: '680px', margin: '0 auto' },
  header: { backgroundColor: '#111', border: '1px solid #222', borderBottom: 'none', borderRadius: '12px 12px 0 0', padding: '28px 32px' },
  eyebrow: { fontSize: '11px', letterSpacing: '0.15em', textTransform: 'uppercase', color: colors.uiBlue, marginBottom: '8px' },
  title: { fontFamily: fonts.display, fontSize: '44px', fontWeight: 800, color: 'white', letterSpacing: '0.04em', marginBottom: '8px', lineHeight: 0.95 },
  subtitle: { fontSize: '13px', color: '#666', lineHeight: 1.6 },
  progressBar: { height: '2px', backgroundColor: '#222', borderRadius: '2px', overflow: 'hidden', marginTop: '20px' },
  progressFill: { height: '100%', backgroundColor: colors.amber, borderRadius: '2px', transition: 'width 0.4s ease' },
  progressLabels: { display: 'flex', justifyContent: 'space-between', marginTop: '8px' },
  progressText: { fontSize: '11px', color: '#444', fontFamily: fonts.mono },
  body: { backgroundColor: '#0d0d0d', border: '1px solid #222', borderTop: 'none' },
  section: { padding: '28px 32px', borderBottom: '1px solid #1a1a1a' },
  secLabel: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' },
  secLabelText: { fontSize: '10px', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: colors.uiBlue, whiteSpace: 'nowrap' },
  secLabelLine: { flex: 1, height: '1px', backgroundColor: '#1a1a1a' },
  fieldLabel: { fontSize: '13px', fontWeight: 500, color: '#ddd', marginBottom: '4px' },
  hint: { fontSize: '12px', color: '#555', lineHeight: 1.5, marginBottom: '10px' },
  input: { width: '100%', padding: '10px 12px', backgroundColor: '#111', border: '1px solid #2a2a2a', borderRadius: '6px', fontSize: '13px', color: 'white', outline: 'none', boxSizing: 'border-box' },
  textarea: { width: '100%', padding: '10px 12px', backgroundColor: '#111', border: '1px solid #2a2a2a', borderRadius: '6px', fontSize: '13px', color: 'white', outline: 'none', resize: 'vertical', minHeight: '80px', boxSizing: 'border-box', fontFamily: fonts.body },
  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' },
  grid3: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' },
  grid7: { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px' },
  qitem: { marginBottom: '20px' },
  submitArea: { backgroundColor: '#111', border: '1px solid #222', borderTop: 'none', borderRadius: '0 0 12px 12px', padding: '24px 32px' },
  submitBtn: { width: '100%', minHeight: '52px', padding: '14px', fontFamily: fonts.display, fontSize: '22px', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', backgroundColor: colors.blue, color: 'white', border: `2px solid ${colors.white}`, borderRadius: '4px', cursor: 'pointer' },
  submitNote: { fontSize: '11px', color: '#444', textAlign: 'center', marginTop: '10px' },
  errorNote: { marginTop: '16px', padding: '12px 16px', backgroundColor: '#2b0d0d', border: '1px solid #5a1a1a', borderRadius: '6px', fontSize: '12px', color: '#ef4444', lineHeight: 1.5 },
  success: { minHeight: '100vh', backgroundColor: colors.black, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' },
  successInner: { textAlign: 'center', maxWidth: '400px' },
  successIcon: { width: '64px', height: '64px', borderRadius: '50%', backgroundColor: colors.blue, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: '24px', color: 'white' },
  successTitle: { fontFamily: fonts.display, fontSize: '56px', fontWeight: 800, color: 'white', letterSpacing: '0.04em', marginBottom: '12px', lineHeight: 0.95 },
  successSub: { fontSize: '14px', color: '#666', lineHeight: 1.6 },
};

function optBtn(selected) {
  return {
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '10px 14px', borderRadius: '6px', cursor: 'pointer',
    fontSize: '13px', textAlign: 'left', border: 'none', transition: 'all 0.12s',
    backgroundColor: selected ? colors.blue : '#111',
    color: selected ? 'white' : '#aaa',
    outline: selected ? `1px solid ${colors.uiBlue}` : '1px solid #222',
  };
}

function dot(selected) {
  return {
    width: '13px', height: '13px', borderRadius: '50%', flexShrink: 0,
    border: selected ? `1px solid ${colors.uiBlue}` : '1px solid #444',
    backgroundColor: selected ? colors.uiBlue : 'transparent',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  };
}

function sq(selected) {
  return {
    width: '13px', height: '13px', borderRadius: '3px', flexShrink: 0,
    border: selected ? `1px solid ${colors.uiBlue}` : '1px solid #444',
    backgroundColor: selected ? colors.uiBlue : 'transparent',
  };
}

function Radio({ name, value, label, selected, onSelect }) {
  return (
    <button type="button" onClick={() => onSelect(name, value)} style={optBtn(selected)}>
      <span style={dot(selected)}>{selected && <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'white', display: 'block' }} />}</span>
      {label}
    </button>
  );
}

function Check({ value, label, checked, onToggle }) {
  return (
    <button type="button" onClick={() => onToggle(value)} style={optBtn(checked)}>
      <span style={sq(checked)} />
      {label}
    </button>
  );
}

function Dropdown({ value, onChange, children, style }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...s.input, appearance: 'auto', ...style }}>
      {children}
    </select>
  );
}

function Req() { return <span style={{ color: colors.amber }}>*</span>; }

function SL({ num, title }) {
  return (
    <div style={s.secLabel}>
      <span style={s.secLabelText}>{num} — {title}</span>
      <div style={s.secLabelLine} />
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [user, setUser] = useState(null);
  const [step, setStep] = useState(1);
  const [savedStep, setSavedStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [resumed, setResumed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  // Who is this, and how far did they get last time?
  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (!data?.user) {
        router.replace('/login?mode=signup');
        return;
      }
      setUser(data.user);
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
      if (!active) return;
      if (profile?.program_ready) {
        router.replace('/dashboard');
        return;
      }
      const done = profile?.intake_step ?? 0;
      setSavedStep(done);
      setForm(profileToForm(profile));
      setStep(resumeStep(done));
      setResumed(done > 0);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setR(name, value) { setForm(f => ({ ...f, [name]: value })); }
  function togArr(field, value) {
    setForm(f => {
      const arr = f[field] || [];
      return { ...f, [field]: arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value] };
    });
  }

  const inSeason = form.seasonStatus === SEASON_STATUS.IN_SEASON;
  const shutDown = form.seasonStatus === SEASON_STATUS.SHUT_DOWN;
  const velo = velocityChoices();
  const hasLongToss = form.longTossMax && form.longTossMax !== UNKNOWN && form.longTossMax !== CAGE_ONLY;
  const pct = Math.round(((step - 1) / STEP_COUNT) * 100);
  const stillNeeded = (list) => 'Still needed: ' + list.map((m) => m.message).join('; ') + '.';

  // Save this group of answers (and how far they got) so nothing is lost if they leave.
  async function saveStep(n) {
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, ...stepUpdate(n, form, savedStep) }, { onConflict: 'id' });
    if (error) throw error;
    setSavedStep((v) => Math.max(v, n));
  }

  async function buildProgram() {
    const missing = missingFields(form);
    if (missing.length) {
      const first = STEPS.find((st) => stepMissing(st.n, form).length);
      if (first) setStep(first.n);
      setSubmitError(stillNeeded(missing));
      return;
    }
    const res = await fetch('/api/plan/generate', { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Plan generation failed.');
    setSubmitted(true);
    setTimeout(() => router.push('/dashboard'), 1800);
  }

  async function next() {
    setSubmitError(null);
    const missing = stepMissing(step, form);
    if (missing.length) {
      setSubmitError(stillNeeded(missing));
      return;
    }
    setBusy(true);
    try {
      await saveStep(step);
      if (step < STEP_COUNT) {
        setStep(step + 1);
        window.scrollTo(0, 0);
      } else {
        await buildProgram();
      }
    } catch (e) {
      setSubmitError(
        step < STEP_COUNT
          ? `We couldn't save that: ${e.message}. Please try again.`
          : `Your answers are saved, but we couldn't build your program yet: ${e.message}. Please try again.`
      );
    } finally {
      setBusy(false);
    }
  }

  function back() {
    setSubmitError(null);
    setStep((n) => Math.max(1, n - 1));
    window.scrollTo(0, 0);
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  if (!loaded && !submitted) return null;

  if (submitted) {
    return (
      <div style={s.success}>
        <div style={s.successInner}>
          <div style={s.successIcon}>✓</div>
          <div style={s.successTitle}>YOU'RE LOCKED IN.</div>
          <p style={s.successSub}>Your profile is set. Taking you to your dashboard now...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <div style={s.wrap}>

        {/* Header */}
        <div style={s.header}>
          <div style={s.eyebrow}>TRO — Athlete Setup</div>
          <div style={s.title}>LET'S BUILD YOUR PROGRAM</div>
          <p style={s.subtitle}>
            {resumed && step > 1
              ? 'Welcome back. Pick up where you left off. Your earlier answers are saved.'
              : 'A few quick choices so we can start your program in the right place. Your answers save as you go.'}
          </p>
          <div style={s.progressBar}>
            <div style={{ ...s.progressFill, width: `${pct}%` }} />
          </div>
          <div style={s.progressLabels}>
            <span style={s.progressText}>Step {step} of {STEP_COUNT}</span>
            <span style={s.progressText}>{user?.email}</span>
          </div>
        </div>

        {/* Body: one group of questions at a time */}
        <div style={{ ...s.body, borderBottom: 'none' }}>
          {step === 1 && (
            <>
          <div style={s.section}>
            <SL num="01" title="Who You Are" />

            <div style={{ ...s.grid2, marginBottom: '20px' }}>
              {[['firstName','First name'],['lastName','Last name']].map(([k,l]) => (
                <div key={k}>
                  <div style={s.fieldLabel}>{l} <Req /></div>
                  <input type="text" value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} style={s.input} />
                </div>
              ))}
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Throwing arm <Req /></div>
              <div style={s.grid2}>
                {ARM_OPTIONS.map(v => <Radio key={v} name="arm" value={v} label={v} selected={form.arm===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Position <Req /></div>
              <div style={s.grid3}>
                {POSITION_OPTIONS.map(v => <Radio key={v} name="position" value={v} label={v} selected={form.position===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Level <Req /></div>
              <div style={s.grid2}>
                {LEVEL_OPTIONS.map(v => <Radio key={v} name="level" value={v} label={v} selected={form.level===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={{ ...s.qitem, marginBottom: 0 }}>
              <div style={s.fieldLabel}>Please confirm <Req /></div>
              <div style={{ display: 'grid', gap: '8px' }}>
                <Check value="adult" label="I'm 18 or older" checked={form.adultConfirmed} onToggle={() => setR('adultConfirmed', !form.adultConfirmed)} />
                <Check value="healthy" label="My arm is healthy and I'm cleared to throw" checked={form.healthyConfirmed} onToggle={() => setR('healthyConfirmed', !form.healthyConfirmed)} />
              </div>
            </div>
          </div>

            </>
          )}
          {step === 2 && (
            <>
          <div style={s.section}>
            <SL num="02" title="Where You Are Right Now" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Which one fits you today? <Req /></div>
              <div style={{ display: 'grid', gap: '8px' }}>
                {SEASON_OPTIONS.map(o => <Radio key={o.value} name="seasonStatus" value={o.value} label={o.label} selected={form.seasonStatus===o.value} onSelect={setR} />)}
              </div>
            </div>

            {shutDown && (
              <div style={s.qitem}>
                <div style={s.fieldLabel}>How long since you last threw? <Req /></div>
                <div style={s.hint}>Your program starts lighter the longer you have been off.</div>
                <div style={s.grid3}>
                  {SHUTDOWN_OPTIONS.map(v => <Radio key={v} name="shutdown" value={v} label={v} selected={form.shutdown===v} onSelect={setR} />)}
                </div>
              </div>
            )}

            {inSeason && (
              <>
                <div style={s.qitem}>
                  <div style={s.fieldLabel}>When does your season end? <Req /></div>
                  <div style={s.grid3}>
                    {SEASON_END_OPTIONS.map(v => <Radio key={v} name="seasonEnd" value={v} label={v} selected={form.seasonEnd===v} onSelect={setR} />)}
                  </div>
                </div>
                <div style={s.qitem}>
                  <div style={s.fieldLabel}>How often do you play?</div>
                  <div style={s.grid2}>
                    {GAMES_PER_WEEK_OPTIONS.map(v => <Radio key={v} name="gamesPerWeek" value={v} label={v} selected={form.gamesPerWeek===v} onSelect={setR} />)}
                  </div>
                </div>
              </>
            )}

            {form.seasonStatus && !inSeason && (
              <div style={{ ...s.qitem, marginBottom: 0 }}>
                <div style={s.fieldLabel}>When is your first game? <Req /></div>
                <div style={s.hint}>We build backwards from this date.</div>
                <input type="date" disabled={form.noSeason} value={form.gameDate} onChange={e => setForm(f => ({ ...f, gameDate: e.target.value }))} style={{ ...s.input, marginBottom: '8px', opacity: form.noSeason ? 0.4 : 1 }} />
                <Check value="noSeason" label="No season. Training only" checked={form.noSeason} onToggle={() => setForm(f => ({ ...f, noSeason: !f.noSeason, gameDate: '' }))} />
              </div>
            )}
          </div>

            </>
          )}
          {step === 3 && (
            <>
          <div style={s.section}>
            <SL num="03" title="Your Numbers" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Top velocity <Req /></div>
              <div style={s.hint}>If you don't know it, say so. We won't guess. We'll start you at the beginning and build from how your arm responds.</div>
              <Dropdown value={form.velocity} onChange={v => setR('velocity', v)}>
                <option value="">Choose…</option>
                <option value={UNKNOWN}>I don't know</option>
                {velo.map(v => <option key={v} value={v}>{v}</option>)}
              </Dropdown>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Pulldown velocity</div>
              <div style={s.hint}>Optional.</div>
              <Dropdown value={form.pulldown} onChange={v => setR('pulldown', v)}>
                <option value="">I don't know / haven't tested</option>
                {pulldownChoices().map(v => <option key={v} value={v}>{v}</option>)}
              </Dropdown>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Longest long toss you've thrown <Req /></div>
              <div style={s.hint}>Your best distance, even if it was a while ago.</div>
              <Dropdown value={form.longTossMax} onChange={v => setForm(f => ({ ...f, longTossMax: v, longTossRecency: '' }))}>
                <option value="">Choose…</option>
                <option value={UNKNOWN}>I don't know</option>
                <option value={CAGE_ONLY}>Cage only / no space to long toss</option>
                {longTossChoices().map(d => <option key={d} value={String(d)}>{d} ft</option>)}
              </Dropdown>
            </div>

            {hasLongToss && (
              <div style={{ ...s.qitem, marginBottom: 0 }}>
                <div style={s.fieldLabel}>When did you throw that? <Req /></div>
                <div style={s.grid3}>
                  {RECENCY_OPTIONS.map(v => <Radio key={v} name="longTossRecency" value={v} label={v} selected={form.longTossRecency===v} onSelect={setR} />)}
                </div>
              </div>
            )}
          </div>

            </>
          )}
          {step === 4 && (
            <>
          <div style={s.section}>
            <SL num="04" title="Your Program" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Which days can you throw? <Req /></div>
              <div style={s.hint}>Pick the days you can stick to, every week. We spread your harder and easier days across them so your arm gets rest in between. That is why we ask for the days, not just a number. You can change them later in your profile.</div>
              <WeekdayPicker value={form.weekdays} onChange={(v) => setForm(f => ({ ...f, weekdays: v }))} />
              {form.weekdays.length > 0 && <div style={{ ...s.hint, marginTop: '10px' }}>{weekdaysText(form.weekdays)}</div>}
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>How far is the mound you throw from?</div>
              <div style={s.hint}>Younger players throw from 46 or 50 ft. The full field is 60 ft 6 in. Not sure? Leave it on 60 ft 6 in. You can change it later in your profile.</div>
              <div style={s.grid2}>
                {MOUND_OPTIONS.map(o => <Radio key={o.value} name="moundFt" value={o.value} label={o.label} selected={form.moundFt===o.value} onSelect={setR} />)}
              </div>
            </div>

            <div style={{ ...s.qitem, marginBottom: 0 }}>
              <div style={s.fieldLabel}>Main goal <Req /></div>
              <div style={{ display: 'grid', gap: '8px' }}>
                {GOAL_OPTIONS.map(v => <Radio key={v} name="goal" value={v} label={v} selected={form.goal===v} onSelect={setR} />)}
              </div>
            </div>
          </div>

            </>
          )}
          {step === 5 && (
            <>
          <div style={s.section}>
            <SL num="05" title="Optional" />
            <div style={s.hint}>Skip any of these. They help us improve TRO.</div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Equipment you have regular access to</div>
              <div style={s.grid2}>
                {EQUIPMENT_OPTIONS.map(v => (
                  <Check key={v} value={v} label={v} checked={form.equipment.includes(v)} onToggle={v => togArr('equipment', v)} />
                ))}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Have you done a velocity program before?</div>
              <div style={s.grid2}>
                {VELO_PROG_OPTIONS.map(v => <Radio key={v} name="veloProg" value={v} label={v} selected={form.veloProg===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>How long have you lifted weights?</div>
              <div style={s.grid2}>
                {WEIGHT_AGE_OPTIONS.map(v => <Radio key={v} name="weightAge" value={v} label={v} selected={form.weightAge===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={{ ...s.qitem, marginBottom: 0 }}>
              <div style={s.fieldLabel}>Anything else we should know?</div>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} style={s.textarea} />
            </div>
          </div>

            </>
          )}
        </div>

        {/* Next / back */}
        <div style={s.submitArea}>
          <button type="button" onClick={next} disabled={busy} style={{ ...s.submitBtn, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
            {busy ? 'Saving…' : step < STEP_COUNT ? 'Next' : 'Build My Program'}
          </button>
          {step > 1 && (
            <button type="button" onClick={back} disabled={busy} style={{ display: 'block', width: '100%', marginTop: '10px', minHeight: '44px', background: 'none', border: 'none', color: '#888', fontSize: '14px', textDecoration: 'underline', cursor: 'pointer' }}>
              Back
            </button>
          )}
          <p style={s.submitNote}>
            Your answers are saved as you go. You can leave and log back in to finish.{' '}
            <button type="button" onClick={logOut} style={{ background: 'none', border: 'none', color: '#777', textDecoration: 'underline', cursor: 'pointer', fontSize: '11px', padding: 0 }}>Log out</button>
          </p>
          {submitError && <div role="alert" style={s.errorNote}>{submitError}</div>}
        </div>

      </div>
    </div>
  );
}
