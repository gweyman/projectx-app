'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';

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
  flagNote: { marginTop: '10px', padding: '10px 14px', backgroundColor: '#2a1a00', border: '1px solid #5a3a00', borderRadius: '6px', fontSize: '12px', color: '#f0a020', lineHeight: 1.5 },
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

  const [form, setForm] = useState({
    firstName: '', lastName: '', age: '', height: '', weight: '', gradYear: '',
    arm: '', position: '', level: '',
    velocity: '', pulldown: '', innings: '', shutdown: '', longTossDist: '',
    veloProg: '', weightAge: '', squat: '', bench: '', deadlift: '', pullups: '',
    armHealth: '', injuryHistory: '', otherLimitations: '',
    equipment: [], daysPerWeek: '', availableDays: [],
    goal: '', gameDate: '', gamesPerWeek: '', notes: '',
  });

  // Account fields are tracked separately from the athletic questionnaire —
  // they map to auth.users, not profiles, and need their own validation.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  // Someone already signed in (plan build failed before, or they logged in before
  // finishing setup) must not be asked to create an account a second time.
  const [signedIn, setSignedIn] = useState(null);
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active) setSignedIn(data?.user ?? null);
    });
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

  const required = ['arm', 'position', 'level', 'velocity', 'innings', 'shutdown', 'armHealth', 'daysPerWeek', 'goal', 'gameDate'];
  const filled = required.filter(k => form[k]).length;
  const pct = Math.round((filled / required.length) * 100);

  const injured = form.armHealth === 'Dealing with something — managed' || form.armHealth === 'Coming back from injury';

  async function handleSubmit() {
    setSubmitError(null);

    // --- Account validation (skipped when already signed in) ---
    const alreadyIn = signedIn;
    if (!alreadyIn && (!email.trim() || !password)) {
      setSubmitError('Email and password are required to create your account.');
      return;
    }
    if (!alreadyIn && password.length < 8) {
      setSubmitError('Password must be at least 8 characters.');
      return;
    }
    if (!alreadyIn && password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setSubmitting(true);

    let userId;
    if (alreadyIn) {
      userId = alreadyIn.id;
    } else {
      // --- Create the account ---
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (signUpError) {
        console.log("SUPABASE SIGNUP ERROR:", signUpError);
        setSubmitting(false);
        setSubmitError(
          signUpError.message.toLowerCase().includes('already registered')
            ? 'An account with this email already exists. Try logging in instead.'
            : signUpError.message
        );
        return;
      }

      userId = signUpData?.user?.id;
      let hasSession = !!signUpData?.session;

      if (!hasSession) {
        // signUp() didn't hand back a session — normally means "Confirm email" is
        // on, or this is a re-signup of an unconfirmed address. Product decision
        // is immediate sign-in with background verification, so fall back to an
        // explicit sign-in instead of dead-ending the athlete on a "check your
        // email" message they shouldn't ever have to see.
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError || !signInData?.session) {
          setSubmitting(false);
          setSubmitError(
            'Your account was created, but you need to confirm your email before continuing. ' +
            'Check your inbox for a confirmation link, then come back and log in.'
          );
          return;
        }

        userId = signInData.user.id;
        hasSession = true;
      }

      if (!userId) {
        setSubmitting(false);
        setSubmitError('Something went wrong creating your account. Please try again.');
        return;
      }
    }

    // --- Save the questionnaire answers to the auto-created profile row ---
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        first_name: form.firstName || null,
        last_name: form.lastName || null,
        age: form.age ? parseInt(form.age, 10) : null,
        height: form.height || null,
        weight: form.weight || null,
        grad_year: form.gradYear || null,
        arm: form.arm || null,
        position: form.position || null,
        level: form.level || null,
        velocity: form.velocity || null,
        pulldown: form.pulldown || null,
        innings: form.innings || null,
        shutdown: form.shutdown || null,
        long_toss_dist: form.longTossDist || null,
        velo_prog: form.veloProg || null,
        weight_age: form.weightAge || null,
        squat: form.squat ? parseInt(form.squat, 10) : null,
        bench: form.bench ? parseInt(form.bench, 10) : null,
        deadlift: form.deadlift ? parseInt(form.deadlift, 10) : null,
        pullups: form.pullups ? parseInt(form.pullups, 10) : null,
        arm_health: form.armHealth || null,
        injury_history: form.injuryHistory || null,
        other_limitations: form.otherLimitations || null,
        equipment: form.equipment,
        days_per_week: form.daysPerWeek || null,
        available_days: form.availableDays,
        goal: form.goal || null,
        game_date: form.gameDate || null,
        games_per_week: form.gamesPerWeek || null,
        notes: form.notes || null,
      })
      .eq('id', userId);

    if (profileError) {
      setSubmitting(false);
      setSubmitError(`Your account was created, but we couldn't save your profile: ${profileError.message}`);
      return;
    }

    setSubmitting(false);

    try {
      const res = await fetch('/api/plan/generate', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Plan generation failed.');
    } catch (planError) {
      // Profile saved, but no plan yet. Safe state — middleware keeps them
      // on /onboarding since program_ready is still false. They just need
      // to submit again.
      setSubmitError(
        "Your info was saved, but we couldn't build your plan yet. Please try submitting again."
      );
      setSubmitting(false);
      return;
    }

    setSubmitted(true);
    setTimeout(() => router.push('/dashboard'), 1800);
  }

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
          <div style={s.eyebrow}>Project X — Athlete Setup</div>
          <div style={s.title}>ONBOARDING QUESTIONNAIRE</div>
          <p style={s.subtitle}>Answer every section so we can build a program that actually fits you — not a generic template.</p>
          <div style={s.progressBar}>
            <div style={{ ...s.progressFill, width: `${pct}%` }} />
          </div>
          <div style={s.progressLabels}>
            <span style={s.progressText}>{filled} of {required.length} required</span>
            <span style={s.progressText}>{pct}% complete</span>
          </div>
        </div>

        {/* Body */}
        <div style={s.body}>

          {/* Section 1 */}
          <div style={s.section}>
            <SL num="01" title="Who You Are" />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '16px' }}>
              {[['firstName','First name','text','First'],['lastName','Last name','text','Last'],['age','Age','number','e.g. 17']].map(([k,l,t,p]) => (
                <div key={k}>
                  <div style={s.fieldLabel}>{l} {['firstName','lastName','age'].includes(k) && <span style={{ color: colors.amber }}>*</span>}</div>
                  <input type={t} placeholder={p} value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} style={s.input} />
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '20px' }}>
              {[['height','Height','text',"e.g. 6'1\""],['weight','Weight (lbs)','number','e.g. 185'],['gradYear','Grad year / level','text','e.g. 2026 / HS Jr']].map(([k,l,t,p]) => (
                <div key={k}>
                  <div style={s.fieldLabel}>{l}</div>
                  <input type={t} placeholder={p} value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} style={s.input} />
                </div>
              ))}
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Throwing arm <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid2}>
                {['Right','Left'].map(v => <Radio key={v} name="arm" value={v} label={v} selected={form.arm===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Primary position <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid3}>
                {['Pitcher','Catcher','Infield','Outfield','Two-way','Not sure yet'].map(v => <Radio key={v} name="position" value={v} label={v} selected={form.position===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Highest level played <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid2}>
                {['Little League / rec','Travel / club ball','High school JV','High school varsity','JUCO / D3 / NAIA','D1 / D2 college'].map(v => <Radio key={v} name="level" value={v} label={v} selected={form.level===v} onSelect={setR} />)}
              </div>
            </div>
          </div>

          {/* Section 2 */}
          <div style={s.section}>
            <SL num="02" title="Throwing Background" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Current pitching velocity (mound) <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.hint}>Best guess is fine. If you don't pitch, use your best throw from your position.</div>
              <div style={s.grid3}>
                {['Under 65 mph','65–74 mph','75–79 mph','80–84 mph','85–89 mph','90+ mph'].map(v => <Radio key={v} name="velocity" value={v} label={v} selected={form.velocity===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Pulldown / max-effort velocity (if known)</div>
              <div style={s.hint}>Max-effort throws from a run-up, not off a mound. Leave blank if you've never done them.</div>
              <input type="text" placeholder="e.g. 95 mph, or leave blank" value={form.pulldown} onChange={e => setForm(f => ({ ...f, pulldown: e.target.value }))} style={s.input} />
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Innings / games thrown this past spring + summer? <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid2}>
                {["I didn't play / was shut down","Light — a few games","Moderate — half a season","Full season (spring + summer)","Heavy — multiple teams"].map(v => <Radio key={v} name="innings" value={v} label={v} selected={form.innings===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>How long have you been shut down / not throwing? <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.hint}>This sets your build-up length. Be honest — it directly affects how your program starts.</div>
              <div style={s.grid2}>
                {['Still throwing / not shut down','1–2 weeks','3–4 weeks','5–8 weeks','2–3 months','4+ months'].map(v => <Radio key={v} name="shutdown" value={v} label={v} selected={form.shutdown===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Current max long toss distance</div>
              <div style={s.hint}>How far can you air it out right now? Best estimate is fine.</div>
              <div style={s.grid3}>
                {['Under 90 ft','90–120 ft','120–150 ft','150–180 ft','180–220 ft','220 ft+'].map(v => <Radio key={v} name="longTossDist" value={v} label={v} selected={form.longTossDist===v} onSelect={setR} />)}
              </div>
            </div>
          </div>

          {/* Section 3 */}
          <div style={s.section}>
            <SL num="03" title="Training History" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Have you done a structured velocity program before? <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid2}>
                {['No — this is my first','Yes — online/PDF program','Yes — with a facility / coach','Yes — multiple programs'].map(v => <Radio key={v} name="veloProg" value={v} label={v} selected={form.veloProg===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Weight room training age <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.hint}>How long have you been seriously lifting — not gym class, but real structured training?</div>
              <div style={s.grid2}>
                {['Never / just started','Less than 1 year','1–2 years','3+ years'].map(v => <Radio key={v} name="weightAge" value={v} label={v} selected={form.weightAge===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Weight room numbers (best lift or recent working set)</div>
              <div style={s.hint}>Fill in what you know. Leave blank if you don't track these.</div>
              <div style={s.grid2}>
                {[['squat','Back squat (lbs)','e.g. 225'],['bench','Bench press (lbs)','e.g. 185'],['deadlift','Deadlift (lbs)','e.g. 275'],['pullups','Max pullups (reps)','e.g. 12']].map(([k,l,p]) => (
                  <div key={k}>
                    <div style={{ ...s.fieldLabel, fontSize: '12px', color: '#555' }}>{l}</div>
                    <input type="number" placeholder={p} value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} style={s.input} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 4 */}
          <div style={s.section}>
            <SL num="04" title="Health & Injuries" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Any current arm or shoulder issues? <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid2}>
                {['Feeling 100% — no issues','Minor soreness, nothing structural','Dealing with something — managed','Coming back from injury'].map(v => <Radio key={v} name="armHealth" value={v} label={v} selected={form.armHealth===v} onSelect={setR} />)}
              </div>
              {injured && <div style={s.flagNote}>Please describe your injury or current issue below. Your program will be adjusted accordingly.</div>}
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Previous arm, shoulder, or elbow injuries</div>
              <div style={s.hint}>Include surgeries, UCL issues, labrum, rotator cuff. Write "none" if you're clean.</div>
              <textarea placeholder='e.g. UCL sprain right elbow 2022, 6 weeks rest. Or: none.' value={form.injuryHistory} onChange={e => setForm(f => ({ ...f, injuryHistory: e.target.value }))} style={s.textarea} />
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Any other physical limitations?</div>
              <textarea placeholder="e.g. lower back tightness, hip issue. Write 'none' if nothing." value={form.otherLimitations} onChange={e => setForm(f => ({ ...f, otherLimitations: e.target.value }))} style={s.textarea} />
            </div>
          </div>

          {/* Section 5 */}
          <div style={s.section}>
            <SL num="05" title="Equipment & Availability" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Equipment you have regular access to <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.hint}>Select all that apply.</div>
              <div style={s.grid2}>
                {['Radar gun','Pitching mound','200+ ft of open space','Throwing net / wall','Plyo balls','Weighted balls','Resistance bands','Foam roller / lacrosse ball','Weight room access','Catching partner'].map(v => (
                  <Check key={v} value={v} label={v} checked={form.equipment.includes(v)} onToggle={v => togArr('equipment', v)} />
                ))}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Days per week you can throw <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.hint}>Be realistic — this is what your weekly template is built around.</div>
              <div style={s.grid3}>
                {['3 days','4 days','5 days','6 days','7 days','It varies'].map(v => <Radio key={v} name="daysPerWeek" value={v} label={v} selected={form.daysPerWeek===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Which days are you typically available?</div>
              <div style={s.grid7}>
                {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => {
                  const checked = form.availableDays.includes(day);
                  return (
                    <button key={day} type="button" onClick={() => togArr('availableDays', day)} style={{ ...optBtn(checked), flexDirection: 'column', gap: '6px', padding: '10px 4px', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={sq(checked)} />
                      <span style={{ fontSize: '11px' }}>{day}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 6 */}
          <div style={s.section}>
            <SL num="06" title="Program Goal & Timeline" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Main goal right now <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.grid2}>
                {['Build up arm — ramp-up from time off','Velocity development — add mph','In-season maintenance — stay healthy','Bullpen development — improve on mound'].map(v => <Radio key={v} name="goal" value={v} label={v} selected={form.goal===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>When is your first game / season start? <span style={{ color: colors.amber }}>*</span></div>
              <div style={s.hint}>This drives how many weeks you have for each phase.</div>
              <div style={s.grid2}>
                {['Less than 3 weeks away','3–5 weeks away','6–8 weeks away','9–12 weeks away','3–4 months away','No season / training only'].map(v => <Radio key={v} name="gameDate" value={v} label={v} selected={form.gameDate===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Games per week during your season?</div>
              <div style={s.grid3}>
                {['1 game/week','2 games/week','3+ games/week','Tournament weekends','Varies / no season'].map(v => <Radio key={v} name="gamesPerWeek" value={v} label={v} selected={form.gamesPerWeek===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Anything else we should know?</div>
              <textarea placeholder="Personal goals, concerns, previous program frustrations..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} style={{ ...s.textarea, minHeight: '100px' }} />
            </div>
          </div>

          {/* Section 7 — Account creation, folded into the end of onboarding */}
          <div style={{ ...s.section, borderBottom: 'none' }}>
            <SL num="07" title="Create Your Account" />
            <div style={s.hint}>This is what you'll use to log back in and see your program.</div>

            {signedIn ? (
              <div style={s.hint}>You&apos;re signed in as {signedIn.email}. Your answers will be saved to this account.</div>
            ) : (
            <div style={s.grid2}>
              <div style={s.qitem}>
                <div style={s.fieldLabel}>Email <span style={{ color: colors.amber }}>*</span></div>
                <input type="email" autoComplete="email" placeholder="you@email.com" value={email} onChange={e => setEmail(e.target.value)} style={s.input} />
              </div>
              <div />
              <div style={s.qitem}>
                <div style={s.fieldLabel}>Password <span style={{ color: colors.amber }}>*</span></div>
                <input type="password" autoComplete="new-password" placeholder="8+ characters" value={password} onChange={e => setPassword(e.target.value)} style={s.input} />
              </div>
              <div style={s.qitem}>
                <div style={s.fieldLabel}>Confirm Password <span style={{ color: colors.amber }}>*</span></div>
                <input type="password" autoComplete="new-password" placeholder="Re-enter password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={s.input} />
              </div>
            </div>
            )}
          </div>
        </div>

        {/* Submit */}
        <div style={s.submitArea}>
          <button type="button" onClick={handleSubmit} disabled={submitting} style={{ ...s.submitBtn, cursor: submitting ? 'not-allowed' : 'pointer', opacity: submitting ? 0.6 : 1 }}>
            {submitting ? 'Creating Your Account…' : 'Submit & Build My Program'}
          </button>
          <p style={s.submitNote}>Your answers are saved to your profile and used to generate your first week.</p>
          {submitError && <div style={s.errorNote}>{submitError}</div>}
        </div>

      </div>
    </div>
  );
}
