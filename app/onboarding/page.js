'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import TermsText, { TERMS_VERSION } from '@/components/TermsText';
import { localDateOffset, startDayLabel } from '@/lib/weekdays';
import {
  SEASON_STATUS, SEASON_OPTIONS, SHUTDOWN_OPTIONS, SEASON_END_OPTIONS, GAMES_PER_WEEK_OPTIONS,
  ARM_OPTIONS, POSITION_OPTIONS, LEVEL_OPTIONS, GOAL_CHOICES, RECENCY_OPTIONS,
  EQUIPMENT_OPTIONS, VELO_PROG_OPTIONS, WEIGHT_AGE_OPTIONS, UNKNOWN, MOUND_OPTIONS, NO_SEASON_LABEL, DAYS_OPTIONS,
  MONTHS, birthdayString, isMinorBirthday,
  velocityChoices, pulldownChoices, longTossChoices, missingFields,
  STEPS, STEP_COUNT, AGREE_STEP, EMPTY_FORM, stepMissing, stepUpdate, resumeStep, profileToForm,
  needsDoctor, agreeMissing, agreeUpdate, nameMatches,
} from '@/lib/intake';

// Layout and wording come from the "TRO screens 2" boards: Setup 1 to 5,
// Under 18, Before your plan (Agree) and See a doctor first (Stop).

const TITLES = {
  1: ['Who you are', 'So we know who we are building this for.'],
  2: ['Where you are now', 'This decides where your first week starts.'],
  3: ['Your numbers', "Know them? Enter them. Don't? We never guess. We find them as you train."],
  4: ['Your program', 'How often you can throw, and what you are after.'],
  5: ['A little more', 'All optional. Skip anything you like.'],
};

const mono = { fontFamily: fonts.mono, fontWeight: 600, fontSize: '12px', letterSpacing: '0.08em', color: colors.white };
const boxBase = { boxSizing: 'border-box', minHeight: '54px', borderRadius: '4px', border: `1px solid ${colors.edge}`, backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.body };

function Label({ children, mt = 20 }) {
  return <div style={{ ...mono, marginTop: mt, marginBottom: 8 }}>{children}</div>;
}

// A choice button. `sub` is the small line under the title.
function Chip({ label, sub, on, onClick, size = 16, align = 'center', height }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      style={{
        ...boxBase, flex: 1, padding: '10px 14px', cursor: 'pointer', ...(height ? { height, minHeight: height } : {}), display: 'flex', flexDirection: 'column',
        justifyContent: 'center', alignItems: align === 'left' ? 'flex-start' : 'center', textAlign: align,
        border: on ? `2px solid ${colors.blue}` : boxBase.border, backgroundColor: on ? colors.blue : 'transparent',
      }}
    >
      <span style={{ fontSize: size }}>{label}</span>
      {sub && <span style={{ fontSize: '13px', marginTop: 2, opacity: 0.85 }}>{sub}</span>}
    </button>
  );
}

function Row({ children, gap = 8 }) {
  return <div style={{ display: 'flex', gap }}>{children}</div>;
}

// Chips laid out in rows of `per`.
function Grid({ items, per, render }) {
  const rows = [];
  for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rows.map((r, i) => (
        <Row key={i}>
          {r.map(render)}
          {r.length < per && Array.from({ length: per - r.length }).map((_, k) => <div key={`pad${k}`} style={{ flex: 1 }} />)}
        </Row>
      ))}
    </div>
  );
}

function Field({ value, onChange, placeholder, type = 'text', focus = false, autoComplete }) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      autoComplete={autoComplete}
      onChange={(e) => onChange(e.target.value)}
      style={{ ...boxBase, width: '100%', padding: '0 16px', fontSize: '19px', outline: 'none', border: focus ? `2px solid ${colors.blue}` : boxBase.border, colorScheme: 'dark' }}
    />
  );
}

function Select({ value, onChange, children, flex = 'none' }) {
  // Alone in a column it must not stretch (that left a gap under it); inside a Row, pass flex.
  return (
    <div style={{ position: 'relative', flex }}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ ...boxBase, width: '100%', padding: '0 36px 0 16px', fontSize: '19px', appearance: 'none', WebkitAppearance: 'none', outline: 'none', colorScheme: 'dark' }}
      >
        {children}
      </select>
      <span style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', fontSize: 14, pointerEvents: 'none' }}>▾</span>
    </div>
  );
}

function CheckRow({ on, onToggle, children, disabled = false }) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onToggle}
      aria-pressed={on}
      aria-disabled={disabled}
      style={{ ...boxBase, display: 'flex', alignItems: 'center', gap: 13, padding: '12px 14px', width: '100%', textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.45 : 1 }}
    >
      <span style={{ width: 22, height: 22, boxSizing: 'border-box', borderRadius: 3, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', border: on ? 'none' : `1px solid ${colors.edge}`, backgroundColor: on ? colors.blue : 'transparent', fontFamily: fonts.display, fontWeight: 800, fontSize: 18 }}>
        {on ? '✓' : ''}
      </span>
      <span style={{ fontSize: 16, lineHeight: 1.35 }}>{children}</span>
    </button>
  );
}

const primaryBtn = (disabled) => ({
  boxSizing: 'border-box', minHeight: '58px', border: 'none', borderRadius: '4px', backgroundColor: colors.blue, color: colors.white,
  fontFamily: fonts.display, fontWeight: 800, fontSize: '25px', letterSpacing: '0.08em', textTransform: 'uppercase',
  cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1,
});
const backBtn = {
  boxSizing: 'border-box', minHeight: '58px', borderRadius: '4px', backgroundColor: colors.black, color: colors.white, border: `2px solid ${colors.white}`,
  fontFamily: fonts.display, fontWeight: 800, fontSize: '25px', letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer', padding: '0 22px',
};

function Shell({ children, right, progress }) {
  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body, padding: '40px 24px 24px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '30px', letterSpacing: '0.08em' }}>TRO</div>
        {right && <div style={mono}>{right}</div>}
      </div>
      {progress != null && (
        <div style={{ display: 'flex', gap: 4, marginTop: 12 }}>
          {Array.from({ length: STEP_COUNT }).map((_, i) => (
            <div key={i} style={{ flex: 1, height: 4, backgroundColor: i < progress ? colors.tan : colors.edge }} />
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

function Heading({ title, sub }) {
  return (
    <>
      <h1 style={{ margin: '18px 0 0', fontFamily: fonts.display, fontWeight: 800, fontSize: '48px', lineHeight: 0.92, textTransform: 'uppercase' }}>{title}</h1>
      {sub && <div style={{ fontSize: 16, lineHeight: 1.4, marginTop: 6 }}>{sub}</div>}
    </>
  );
}

function ErrorBox({ children }) {
  if (!children) return null;
  return (
    <div role="alert" style={{ marginTop: 18, padding: '10px 14px', border: `1px solid ${colors.error}`, borderRadius: 4, fontSize: 14, lineHeight: 1.4, color: colors.error }}>
      {children}
    </div>
  );
}

const today = () => new Date();
const todayLabel = () => today().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [readTerms, setReadTerms] = useState(false);
  const [reading, setReading] = useState(false);
  const [atBottom, setAtBottom] = useState(false);
  useEffect(() => { try { if (window.localStorage.getItem('px_terms_read') === TERMS_VERSION) setReadTerms(true); } catch {} }, []);
  const [agree, setAgree] = useState({ healthPain: '', healthDoctorNo: '', agreeTerms: false, agreeNotMedical: false, agreeWaiver: false, signedName: '' });
  const [parent, setParent] = useState({ name: '', email: '' });
  const [cleared, setCleared] = useState(false);
  const [view, setView] = useState('step'); // 'step' | 'under18' | 'parentSaved' | 'stop'
  const [user, setUser] = useState(null);
  const [step, setStep] = useState(1);
  const [savedStep, setSavedStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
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
      const f = profileToForm(profile);
      setSavedStep(done);
      setForm(f);
      setStep(resumeStep(done));
      if (profile?.parent_status) setParent({ name: profile.parent_name ?? '', email: profile.parent_email ?? '' });
      if (profile?.birthday && isMinorBirthday(profile.birthday)) setView(profile.parent_status ? 'parentSaved' : 'under18');
      if (profile) setAgree((a) => ({ ...a, healthPain: profile.health_pain == null ? '' : profile.health_pain ? 'yes' : 'no', healthDoctorNo: profile.health_doctor_no == null ? '' : profile.health_doctor_no ? 'yes' : 'no' }));
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));
  const toggleEquip = (v) => setForm((f) => ({ ...f, equipment: f.equipment.includes(v) ? f.equipment.filter((x) => x !== v) : [...f.equipment, v] }));
  const fullName = `${form.firstName} ${form.lastName}`.trim();

  const inSeason = form.seasonStatus === SEASON_STATUS.IN_SEASON;
  const shutDown = form.seasonStatus === SEASON_STATUS.SHUT_DOWN;
  const hasLongToss = form.longTossMax && form.longTossMax !== UNKNOWN;
  const stillNeeded = (list) => 'Still needed: ' + list.map((m) => m.message).join('; ') + '.';
  const years = [];
  for (let y = new Date().getFullYear() - 8; y >= new Date().getFullYear() - 60; y--) years.push(y);

  async function saveStep(n) {
    const { error } = await supabase.from('profiles').upsert({ id: user.id, ...stepUpdate(n, form, savedStep) }, { onConflict: 'id' });
    if (error) throw error;
    setSavedStep((v) => Math.max(v, n));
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
      if (step === 1 && isMinorBirthday(birthdayString(form))) {
        setView('under18');
        window.scrollTo(0, 0);
      } else if (step < STEP_COUNT) {
        setStep(step + 1);
        window.scrollTo(0, 0);
      } else {
        setStep(AGREE_STEP);
        window.scrollTo(0, 0);
      }
    } catch (e) {
      setSubmitError(`We couldn't save that: ${e.message}. Please try again.`);
    } finally {
      setBusy(false);
    }
  }

  function back() {
    setSubmitError(null);
    setView('step');
    setStep((n) => Math.max(1, n - 1));
    window.scrollTo(0, 0);
  }

  async function sendParent() {
    setSubmitError(null);
    if (!parent.name.trim()) return setSubmitError('Enter your parent or guardian\u2019s full name.');
    if (!/^\S+@\S+\.\S+$/.test(parent.email.trim())) return setSubmitError('Enter their email address.');
    setBusy(true);
    try {
      const { error } = await supabase.from('profiles').upsert({ id: user.id, parent_name: parent.name.trim(), parent_email: parent.email.trim(), parent_status: 'requested' }, { onConflict: 'id' });
      if (error) throw error;
      setView('parentSaved');
    } catch (e) {
      setSubmitError(`We couldn't save that: ${e.message}. Please try again.`);
    } finally {
      setBusy(false);
    }
  }

  // Build the plan. Used by "Build my plan" on both Before your plan and See a doctor first.
  async function buildPlan(clearedByDoctor) {
    setSubmitError(null);
    const allMissing = missingFields(form);
    if (allMissing.length) {
      const first = STEPS.find((st) => stepMissing(st.n, form).length);
      if (first) { setView('step'); setStep(first.n); }
      setSubmitError(stillNeeded(allMissing));
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from('profiles').upsert({ id: user.id, ...agreeUpdate(agree, fullName, clearedByDoctor) }, { onConflict: 'id' });
      if (error) throw error;
      const res = await fetch('/api/plan/generate', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Plan generation failed.');
      setSubmitted(true);
      setTimeout(() => router.push('/dashboard'), 1500);
    } catch (e) {
      setSubmitError(`Your answers are saved, but we couldn't build your plan yet: ${e.message}. Please try again.`);
    } finally {
      setBusy(false);
    }
  }

  async function submitAgree() {
    setSubmitError(null);
    const miss = agreeMissing(agree, fullName);
    if (miss.length) return setSubmitError('Still needed: ' + miss.join('; ') + '.');
    if (needsDoctor(agree)) {
      // Save the answers, then ask for a doctor's clearance before building anything.
      setBusy(true);
      try {
        const { error } = await supabase.from('profiles').upsert({ id: user.id, health_pain: agree.healthPain === 'yes', health_doctor_no: agree.healthDoctorNo === 'yes', signed_name: agree.signedName.trim(), healthy_confirmed: false }, { onConflict: 'id' });
        if (error) throw error;
        setView('stop');
        window.scrollTo(0, 0);
      } catch (e) {
        setSubmitError(`We couldn't save that: ${e.message}. Please try again.`);
      } finally {
        setBusy(false);
      }
      return;
    }
    await buildPlan(false);
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  if (!loaded && !submitted) return null;

  if (submitted) {
    return (
      <Shell>
        <Heading title="You're set" sub="Building your first week. Taking you to Home." />
      </Shell>
    );
  }

  // ---------- Under 18 ----------
  if (view === 'under18' || view === 'parentSaved') {
    return (
      <Shell right="STEP 1 OF 5" progress={1}>
        <Heading title="A parent or guardian signs first" sub="You told us you are under 18. A parent or guardian needs to say yes before you can start." />
        {view === 'under18' ? (
          <>
            <Label>PARENT OR GUARDIAN NAME</Label>
            <Field value={parent.name} onChange={(v) => setParent((p) => ({ ...p, name: v }))} placeholder="Full name" autoComplete="off" />
            <Label>THEIR EMAIL</Label>
            <Field type="email" value={parent.email} onChange={(v) => setParent((p) => ({ ...p, email: v }))} placeholder="name@email.com" autoComplete="off" />
            <Label mt={26}>WHAT HAPPENS NEXT</Label>
            <div style={{ fontSize: 16, lineHeight: 1.45 }}>We email them a link. They read the health check, terms and waiver, and approve. You can look around the app while you wait, but your plan does not start until they approve.</div>
            <Label mt={22}>THEY WILL AGREE TO</Label>
            <div style={{ fontSize: 16, lineHeight: 1.7 }}>The athlete is healthy and cleared to throw<br />The terms of use and waiver<br />How we handle the athlete&apos;s information</div>
            <ErrorBox>{submitError}</ErrorBox>
            <div style={{ marginTop: 'auto', paddingTop: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" disabled={busy} onClick={sendParent} style={{ ...primaryBtn(busy), width: '100%' }}>Email my parent</button>
              <button type="button" onClick={() => { setView('step'); setStep(1); }} style={{ background: 'none', border: 'none', color: colors.white, textDecoration: 'underline', fontSize: 15, cursor: 'pointer', minHeight: 44 }}>
                I made a mistake, I am 18 or older
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ marginTop: 26, padding: '14px 16px', border: `1px solid ${colors.edge}`, borderRadius: 4, fontSize: 16, lineHeight: 1.45 }}>
              We saved {parent.name || 'your parent or guardian'} ({parent.email}). Emailing parents is not switched on yet, so your plan stays on hold for now.
            </div>
            <div style={{ marginTop: 'auto', paddingTop: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" onClick={() => setView('under18')} style={{ ...backBtn, width: '100%' }}>Change their details</button>
              <button type="button" onClick={logOut} style={{ background: 'none', border: 'none', color: colors.white, textDecoration: 'underline', fontSize: 15, cursor: 'pointer', minHeight: 44 }}>Log out</button>
            </div>
          </>
        )}
      </Shell>
    );
  }

  // ---------- See a doctor first ----------
  if (view === 'stop') {
    const canBuild = cleared && nameMatches(agree.signedName, fullName);
    return (
      <Shell right="✕">
        <div style={{ ...mono, marginTop: 36 }}>WE CAN&apos;T BUILD YOUR PLAN YET</div>
        <h1 style={{ margin: '10px 0 0', fontFamily: fonts.display, fontWeight: 800, fontSize: '56px', lineHeight: 0.92, textTransform: 'uppercase' }}>See a doctor first</h1>
        <div style={{ fontSize: 16, lineHeight: 1.45, marginTop: 14 }}>Based on your answers, please talk to a doctor before you start any training program.</div>
        <div style={{ fontSize: 16, lineHeight: 1.45, marginTop: 12 }}>Once you have been cleared, confirm it below and we&apos;ll build your plan. Your setup is saved.</div>
        <Label mt={26}>ALREADY CLEARED?</Label>
        <CheckRow on={cleared} onToggle={() => setCleared((c) => !c)}>A doctor has cleared me to exercise and throw.</CheckRow>
        <Label>TYPE YOUR FULL NAME TO CONFIRM</Label>
        <Row>
          <div style={{ flex: 1 }}><Field value={agree.signedName} onChange={(v) => setAgree((a) => ({ ...a, signedName: v }))} placeholder={fullName} /></div>
          <div style={{ ...mono, alignSelf: 'center', fontSize: 11 }}>{todayLabel()}</div>
        </Row>
        <ErrorBox>{submitError}</ErrorBox>
        <div style={{ marginTop: 'auto', paddingTop: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button type="button" disabled={busy || !canBuild} onClick={() => buildPlan(true)} style={{ ...primaryBtn(busy || !canBuild), width: '100%' }}>Build my plan</button>
          <button type="button" onClick={logOut} style={{ ...backBtn, width: '100%' }}>Log out</button>
          <div style={{ textAlign: 'center', fontSize: 13 }}>TRO is not medical advice.</div>
        </div>
      </Shell>
    );
  }

  // ---------- Reading the terms (the boxes stay locked until this has been read to the end) ----------
  if (step === AGREE_STEP && reading) {
    const done = () => {
      try { window.localStorage.setItem('px_terms_read', TERMS_VERSION); } catch {}
      setReadTerms(true);
      setReading(false);
    };
    return (
      <Shell>
        <Heading title="Terms, privacy and waiver" sub="Read all of it. Scroll to the bottom to unlock the boxes." />
        <div style={{ marginTop: 16 }}><TermsText onBottom={() => setAtBottom(true)} /></div>
        <div style={{ ...mono, fontSize: 11, marginTop: 10, textAlign: 'center', color: atBottom ? colors.tan : colors.muted }}>{atBottom ? 'YOU REACHED THE END' : 'SCROLL TO THE BOTTOM TO CONTINUE'}</div>
        <div style={{ marginTop: 16 }}>
          <Row gap={12}>
            <button type="button" onClick={() => setReading(false)} style={backBtn}>Back</button>
            <button type="button" disabled={!atBottom} onClick={done} style={{ ...primaryBtn(!atBottom), flex: 1 }}>I have read it</button>
          </Row>
        </div>
      </Shell>
    );
  }

  // ---------- Before your plan ----------
  if (step === AGREE_STEP) {
    const yn = (key) => (
      <Row>
        <Chip label="Yes" on={agree[key] === 'yes'} onClick={() => setAgree((a) => ({ ...a, [key]: a[key] === 'yes' ? '' : 'yes' }))} />
        <Chip label="No" on={agree[key] === 'no'} onClick={() => setAgree((a) => ({ ...a, [key]: a[key] === 'no' ? '' : 'no' }))} />
      </Row>
    );
    return (
      <Shell>
        <Heading title="Before your plan" sub="A quick health check and our agreements. Then we build it." />
        <Label mt={24}>HEALTH CHECK</Label>
        <div style={{ fontSize: 16, lineHeight: 1.4, marginBottom: 10 }}>Do you have any pain or injury right now?</div>
        {yn('healthPain')}
        <div style={{ fontSize: 16, lineHeight: 1.4, margin: '18px 0 10px' }}>Has a doctor told you not to exercise or play sports?</div>
        {yn('healthDoctorNo')}
        <Label mt={26}>AGREEMENTS</Label>
        <button type="button" onClick={() => { setAtBottom(false); setReading(true); }} style={{ ...backBtn, width: '100%', fontSize: 20, marginBottom: 10 }}>{readTerms ? 'Read the terms again' : 'Read the terms, privacy and waiver'}</button>
        {!readTerms && <div style={{ fontSize: 14, lineHeight: 1.4, marginBottom: 10, color: colors.muted }}>You need to read all of it before you can tick these boxes.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <CheckRow disabled={!readTerms} on={agree.agreeTerms} onToggle={() => setAgree((a) => ({ ...a, agreeTerms: !a.agreeTerms }))}>I agree to the Terms of Use and Privacy Policy.</CheckRow>
          <CheckRow disabled={!readTerms} on={agree.agreeNotMedical} onToggle={() => setAgree((a) => ({ ...a, agreeNotMedical: !a.agreeNotMedical }))}>I understand TRO is not medical advice and does not replace a doctor.</CheckRow>
          <CheckRow disabled={!readTerms} on={agree.agreeWaiver} onToggle={() => setAgree((a) => ({ ...a, agreeWaiver: !a.agreeWaiver }))}>I accept the risks of throwing and release TRO from liability.</CheckRow>
        </div>
        <Label>TYPE YOUR FULL NAME TO SIGN</Label>
        <Row>
          <div style={{ flex: 1 }}><Field value={agree.signedName} onChange={(v) => setAgree((a) => ({ ...a, signedName: v }))} placeholder={fullName} /></div>
          <div style={{ ...mono, alignSelf: 'center', fontSize: 11 }}>{todayLabel()}</div>
        </Row>
        <ErrorBox>{submitError}</ErrorBox>
        <div style={{ marginTop: 28 }}>
          <Row gap={12}>
            <button type="button" onClick={back} style={backBtn}>Back</button>
            <button type="button" disabled={busy} onClick={submitAgree} style={{ ...primaryBtn(busy), flex: 1 }}>{busy ? 'Saving…' : 'Build my plan'}</button>
          </Row>
          <div style={{ textAlign: 'center', fontSize: 13, marginTop: 12 }}>You can read these again any time in Profile.</div>
        </div>
      </Shell>
    );
  }

  // ---------- Steps 1 to 5 ----------
  const [title, sub] = TITLES[step];
  return (
    <Shell right={`STEP ${step} OF ${STEP_COUNT}`} progress={step}>
      <Heading title={title} sub={sub} />

      {step === 1 && (
        <>
          <Label>FIRST NAME</Label>
          <Row gap={12}>
            <div style={{ flex: 1 }}><Field value={form.firstName} onChange={(v) => set('firstName', v)} placeholder="First" autoComplete="given-name" /></div>
            <div style={{ flex: 1 }}><Field value={form.lastName} onChange={(v) => set('lastName', v)} placeholder="Last" autoComplete="family-name" /></div>
          </Row>
          <Label>BIRTHDAY</Label>
          <Row>
            <Select flex={1.6} value={form.birthMonth} onChange={(v) => set('birthMonth', v)}>
              <option value="">Month</option>
              {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
            </Select>
            <Select flex={1} value={form.birthDay} onChange={(v) => set('birthDay', v)}>
              <option value="">Day</option>
              {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}
            </Select>
            <Select flex={1.2} value={form.birthYear} onChange={(v) => set('birthYear', v)}>
              <option value="">Year</option>
              {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
            </Select>
          </Row>
          <Label>THROWING ARM</Label>
          <Row>{ARM_OPTIONS.map((v) => <Chip key={v} label={v} size={17} on={form.arm === v} onClick={() => set('arm', form.arm === v ? '' : v)} />)}</Row>
          <Label>POSITION</Label>
          <Grid items={POSITION_OPTIONS} per={3} render={(v) => <Chip key={v} label={v} on={form.position === v} onClick={() => set('position', form.position === v ? '' : v)} />} />
          <Label>LEVEL</Label>
          <Select value={form.level} onChange={(v) => set('level', v)}>
            <option value="">Choose…</option>
            {LEVEL_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
        </>
      )}

      {step === 2 && (
        <>
          <Label>YOUR SEASON</Label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {SEASON_OPTIONS.map((o) => (
              <Row key={o.value}><Chip label={o.label} sub={o.sub} align="left" size={19} on={form.seasonStatus === o.value} onClick={() => set('seasonStatus', form.seasonStatus === o.value ? '' : o.value)} /></Row>
            ))}
          </div>
          {shutDown && (
            <>
              <Label>HOW LONG HAVE YOU BEEN SHUT DOWN?</Label>
              <Grid items={SHUTDOWN_OPTIONS} per={3} render={(v) => <Chip key={v} label={v} on={form.shutdown === v} onClick={() => set('shutdown', form.shutdown === v ? '' : v)} />} />
            </>
          )}
          {inSeason && (
            <>
              <Label>WHEN DOES YOUR SEASON END?</Label>
              <Grid items={SEASON_END_OPTIONS} per={2} render={(v) => <Chip key={v} label={v} on={form.seasonEnd === v} onClick={() => set('seasonEnd', form.seasonEnd === v ? '' : v)} />} />
              <Label>HOW OFTEN DO YOU PLAY?</Label>
              <Grid items={GAMES_PER_WEEK_OPTIONS} per={2} render={(v) => <Chip key={v} label={v} on={form.gamesPerWeek === v} onClick={() => set('gamesPerWeek', form.gamesPerWeek === v ? '' : v)} />} />
            </>
          )}
          {form.seasonStatus && !inSeason && (
            <>
              <Label>FIRST GAME</Label>
              <input
                type="date"
                disabled={form.noSeason}
                value={form.gameDate}
                onChange={(e) => set('gameDate', e.target.value)}
                style={{ ...boxBase, width: '100%', padding: '0 16px', fontSize: '19px', outline: 'none', opacity: form.noSeason ? 0.4 : 1, colorScheme: 'dark' }}
              />
              <div style={{ marginTop: 8 }}>
                <Row><Chip label={NO_SEASON_LABEL} on={form.noSeason} onClick={() => setForm((f) => ({ ...f, noSeason: !f.noSeason, gameDate: '' }))} /></Row>
              </div>
            </>
          )}
        </>
      )}

      {step === 3 && (
        <>
          <Label>TOP MOUND VELOCITY</Label>
          <Row>
            <Select flex={1} value={form.velocity === UNKNOWN ? '' : form.velocity} onChange={(v) => set('velocity', v)}>
              <option value="">Choose…</option>
              {velocityChoices().map((v) => <option key={v} value={v}>{v}</option>)}
            </Select>
            <Chip label="Not sure" on={form.velocity === UNKNOWN} onClick={() => set('velocity', form.velocity === UNKNOWN ? '' : UNKNOWN)} />
          </Row>
          <Label>PULLDOWN VELOCITY (OPTIONAL)</Label>
          <Select value={form.pulldown} onChange={(v) => set('pulldown', v)}>
            <option value="">Choose…</option>
            {pulldownChoices().map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
          <Label>LONGEST LONG TOSS DISTANCE</Label>
          <Row>
            <Select flex={1} value={form.longTossMax === UNKNOWN ? '' : form.longTossMax} onChange={(v) => setForm((f) => ({ ...f, longTossMax: v, longTossRecency: '' }))}>
              <option value="">Choose…</option>
              {longTossChoices().map((d) => <option key={d} value={String(d)}>{d} ft</option>)}
            </Select>
            <Chip label="Not sure" on={form.longTossMax === UNKNOWN} onClick={() => setForm((f) => ({ ...f, longTossMax: f.longTossMax === UNKNOWN ? '' : UNKNOWN, longTossRecency: '' }))} />
          </Row>
          {hasLongToss && (
            <>
              <Label>WHEN DID YOU THROW IT?</Label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {RECENCY_OPTIONS.map((v) => <Row key={v}><Chip label={v} on={form.longTossRecency === v} onClick={() => set('longTossRecency', form.longTossRecency === v ? '' : v)} /></Row>)}
              </div>
            </>
          )}
        </>
      )}

      {step === 4 && (
        <>
          <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '28px', letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1.1 }}>Your program starts when you do</div>
          <div style={{ fontSize: 15, lineHeight: 1.45, marginTop: 8 }}>TRO builds your program in days, not calendar dates. Your first day is Day 1. Every day after follows in order, with rest built in.</div>
          <Label>HOW MANY DAYS A WEEK CAN YOU THROW?</Label>
          <Grid items={DAYS_OPTIONS} per={3} render={(v) => <Chip key={v} label={v.replace(' days', '')} size={18} on={form.daysPerWeek === v} onClick={() => set('daysPerWeek', form.daysPerWeek === v ? '' : v)} />} />
          <div style={{ fontSize: 14, lineHeight: 1.45, marginTop: 10 }}>Pick what you can stick to. Three or more works best.</div>
          {form.daysPerWeek && (
            <div style={{ ...mono, fontSize: 14, marginTop: 10 }}>{form.daysPerWeek.toUpperCase()} A WEEK, PLUS REST DAYS IN BETWEEN</div>
          )}
          <Label>WHEN IS YOUR FIRST DAY?</Label>
          <Grid items={[0, 1, 2, 3, 4, 5, 6]} per={2} render={(n) => {
            const date = localDateOffset(n);
            const on = (form.startDate || localDateOffset(0)) === date;
            return <Chip key={date} label={startDayLabel(date, n)} size={16} on={on} onClick={() => set('startDate', on ? '' : date)} />;
          }} />
          <div style={{ fontSize: 14, lineHeight: 1.45, marginTop: 10 }}>This is your Day 1. If you can't throw on a day, tap "I can't throw today" and we'll adjust.</div>
          <Label>HOW FAR IS YOUR MOUND?</Label>
          <Row gap={6}>
            {MOUND_OPTIONS.map((o) => <Chip key={o.value} label={o.label} size={14} on={form.moundFt === o.value} onClick={() => set('moundFt', form.moundFt === o.value ? '' : o.value)} />)}
          </Row>
          <div style={{ fontSize: 14, lineHeight: 1.45, marginTop: 10 }}>Younger players throw from 46 or 50 ft. The full field is 60 ft 6 in. Not sure? Leave it on 60 ft 6 in.</div>
          <Label>YOUR GOAL</Label>
          <Grid items={GOAL_CHOICES} per={2} render={(g) => <Chip key={g.value} label={g.label} sub={g.sub} align="left" size={17} on={form.goal === g.value} onClick={() => set('goal', form.goal === g.value ? '' : g.value)} />} />
        </>
      )}

      {step === 5 && (
        <>
          <Label>EQUIPMENT YOU HAVE</Label>
          <Grid items={EQUIPMENT_OPTIONS} per={2} render={(v) => <Chip key={v} label={v} size={15} height={64} on={form.equipment.includes(v)} onClick={() => toggleEquip(v)} />} />
          <Label>EVER DONE A STRUCTURED THROWING PROGRAM?</Label>
          <Select value={form.veloProg} onChange={(v) => set('veloProg', v)}>
            <option value="">Choose…</option>
            {VELO_PROG_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
          <Label>LIFTING EXPERIENCE</Label>
          <Select value={form.weightAge} onChange={(v) => set('weightAge', v)}>
            <option value="">Choose…</option>
            {WEIGHT_AGE_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
          </Select>
          <Label>ANYTHING ELSE</Label>
          <textarea
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="Tell us anything we should know"
            style={{ ...boxBase, width: '100%', minHeight: 96, padding: '14px 16px', fontSize: 17, outline: 'none', resize: 'vertical', colorScheme: 'dark' }}
          />
        </>
      )}

      <ErrorBox>{submitError}</ErrorBox>
      <div style={{ marginTop: 28 }}>
        <Row gap={12}>
          {step > 1 && <button type="button" onClick={back} style={backBtn}>Back</button>}
          <button type="button" disabled={busy} onClick={next} style={{ ...primaryBtn(busy), flex: 1 }}>{busy ? 'Saving…' : 'Next'}</button>
        </Row>
        <div style={{ textAlign: 'center', fontSize: 13, marginTop: 12 }}>Your answers save as you go.</div>
      </div>
    </Shell>
  );
}
