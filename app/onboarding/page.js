'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import {
  SEASON_STATUS, SEASON_OPTIONS, SHUTDOWN_OPTIONS, SEASON_END_OPTIONS, GAMES_PER_WEEK_OPTIONS,
  DAYS_OPTIONS, ARM_OPTIONS, POSITION_OPTIONS, LEVEL_OPTIONS, GOAL_OPTIONS, RECENCY_OPTIONS,
  EQUIPMENT_OPTIONS, VELO_PROG_OPTIONS, WEIGHT_AGE_OPTIONS, UNKNOWN, CAGE_ONLY,
  velocityChoices, pulldownChoices, longTossChoices, missingFields, toProfileUpdate,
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

  const [form, setForm] = useState({
    firstName: '', lastName: '', adultConfirmed: false, healthyConfirmed: false,
    arm: '', position: '', level: '',
    seasonStatus: '', shutdown: '', seasonEnd: '', gamesPerWeek: '', gameDate: '', noSeason: false,
    velocity: '', pulldown: '', longTossMax: '', longTossRecency: '',
    daysPerWeek: '', goal: '', equipment: [],
    veloProg: '', weightAge: '', notes: '',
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

  const TOTAL_REQUIRED = 15;
  const missing = missingFields(form);
  const filled = Math.max(0, TOTAL_REQUIRED - missing.length);
  const required = { length: TOTAL_REQUIRED };
  const pct = Math.round((filled / TOTAL_REQUIRED) * 100);
  const inSeason = form.seasonStatus === SEASON_STATUS.IN_SEASON;
  const shutDown = form.seasonStatus === SEASON_STATUS.SHUT_DOWN;
  const velo = velocityChoices();
  const hasLongToss = form.longTossMax && form.longTossMax !== UNKNOWN && form.longTossMax !== CAGE_ONLY;

  async function handleSubmit() {
    setSubmitError(null);

    if (missing.length) {
      setSubmitError('Still needed: ' + missing.map((m) => m.message).join('; ') + '.');
      return;
    }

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
      .update(toProfileUpdate(form))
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
          <div style={s.eyebrow}>TRO — Athlete Setup</div>
          <div style={s.title}>LET'S BUILD YOUR PROGRAM</div>
          <p style={s.subtitle}>A few quick choices so we can start your program in the right place.</p>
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

          {/* Section 2 */}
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

          {/* Section 3 */}
          <div style={s.section}>
            <SL num="03" title="Your Numbers" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Top velocity <Req /></div>
              <div style={s.hint}>Pick your number if you know it. If not, pick the closest range.</div>
              <Dropdown value={form.velocity} onChange={v => setR('velocity', v)}>
                <option value="">Choose…</option>
                <optgroup label="My number">
                  {velo.exact.map(v => <option key={v} value={v}>{v}</option>)}
                </optgroup>
                <optgroup label="I don't know. Closest range">
                  {velo.ranges.map(v => <option key={v} value={v}>{v}</option>)}
                </optgroup>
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

          {/* Section 4 */}
          <div style={s.section}>
            <SL num="04" title="Your Program" />

            <div style={s.qitem}>
              <div style={s.fieldLabel}>Days per week you can throw <Req /></div>
              <div style={s.hint}>Pick the number you can stick to. Your week is built around it.</div>
              <div style={s.grid3}>
                {DAYS_OPTIONS.map(v => <Radio key={v} name="daysPerWeek" value={v} label={v} selected={form.daysPerWeek===v} onSelect={setR} />)}
              </div>
            </div>

            <div style={{ ...s.qitem, marginBottom: 0 }}>
              <div style={s.fieldLabel}>Main goal <Req /></div>
              <div style={{ display: 'grid', gap: '8px' }}>
                {GOAL_OPTIONS.map(v => <Radio key={v} name="goal" value={v} label={v} selected={form.goal===v} onSelect={setR} />)}
              </div>
            </div>
          </div>

          {/* Section 5 */}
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

          {/* Section 6 — Account creation, folded into the end of onboarding */}
          <div style={{ ...s.section, borderBottom: 'none' }}>
            <SL num="06" title="Create Your Account" />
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
