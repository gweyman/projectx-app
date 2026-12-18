'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { daysForSlot, dayLabel, isRestSlot, targetList, postJson, isPastDay } from '@/lib/dayTypes';
import { colors, fonts, label, box, display, btnDark, btnBlue, input } from '@/lib/theme';

function Scale({ value, onPick, name }) {
  return (
    <div role="group" aria-label={name} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '6px' }}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          onClick={() => onPick(n)}
          style={{ minHeight: '48px', borderRadius: '4px', border: `1px solid ${colors.edge}`, cursor: 'pointer', fontFamily: fonts.mono, fontWeight: 600, fontSize: '18px', backgroundColor: value === n ? colors.white : colors.black, color: value === n ? colors.black : colors.white }}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

function Option({ text, value, selected, onSelect }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(value)}
      style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '48px', padding: '10px 14px', borderRadius: '4px', cursor: 'pointer', textAlign: 'left', fontFamily: fonts.body, fontSize: '16px', border: `1px solid ${selected ? colors.white : colors.edge}`, backgroundColor: selected ? colors.white : colors.black, color: selected ? colors.black : colors.white }}
    >
      {text}
    </button>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ ...box, padding: '18px 16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={label}>{title}</div>
      {children}
    </div>
  );
}

const q = { fontSize: '16px', lineHeight: 1.4 };
const hint = { fontSize: '13px', color: colors.onBlueMuted };
const SORENESS_NOTE = {
  1: 'No soreness. Arm feels fresh.',
  2: 'No soreness. Arm feels fresh.',
  3: 'Mild awareness. Slight fatigue, loosens up right away.',
  4: 'Noticeable soreness. Aware at rest but the arm responds once warmed up.',
  5: 'Moderate soreness. Affected warmup, felt heavy or stiff early.',
  6: 'Moderate soreness. Affected warmup, felt heavy or stiff early.',
  7: 'Significant soreness. Affected mechanics and effort level.',
  8: 'Significant soreness. Affected mechanics and effort level.',
  9: 'Severe. You may have altered your motion to compensate.',
  10: 'Cannot throw. Full rest required.',
};

export default function ReportPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const { loading, profile, today } = useAthleteData(user?.id);
  const [form, setForm] = useState({ velocity: '', distance: '', throwCount: '', soreness: null, rpe: null, fatigue: null, hitTarget: '', feelRating: '', painFlag: '', notes: '' });
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  if (authLoading || loading) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  // Pain answer is required: a skipped pain question must never read as "no pain".
  const canSubmit = !saving && form.soreness && form.rpe && form.fatigue && form.painFlag;
  const flagged = form.soreness >= 7 || form.painFlag === 'yes';
  const targets = targetList(today);
  // ?late=1 comes from the "did you throw?" pop-up: a day that has passed can be
  // logged without the arm check. The server re-checks the date.
  const late = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('late') === '1';
  const lateOk = late && !!today && isPastDay(today.scheduled_date);
  const reportable = profile?.program_ready && today && !isRestSlot(today) && (today.pre_soreness != null || lateOk);

  async function submit() {
    if (!canSubmit) return;
    setSaving(true);
    setSubmitError(null);
    try {
      const extra = [form.feelRating && `Felt: ${form.feelRating}`, form.hitTarget && `Self-rated target: ${form.hitTarget}`].filter(Boolean).join(' · ');
      const res = await postJson('/api/session/report', {
        sessionId: today.id,
        lateLog: lateOk,
        actualVelocity: form.velocity,
        actualDistance: form.distance,
        throwCount: form.throwCount,
        soreness: form.soreness,
        rpe: form.rpe,
        fatigue: form.fatigue,
        painFlag: form.painFlag === 'yes',
        notes: [extra, form.notes].filter(Boolean).join('\n'),
      });
      setResult(res);
      setSubmitted(true);
    } catch (e) {
      setSubmitError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const page = (children) => (
    <div style={{ minHeight: '100vh', backgroundColor: colors.black, color: colors.white, padding: '22px 20px 48px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '430px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>{children}</div>
    </div>
  );

  if (!reportable) {
    return page(
      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.5 }}>
          {!profile?.program_ready
            ? "Your program isn't set up yet."
            : "There's no session to report right now. Start today's session and do your arm check first."}
        </p>
        <Link href={profile?.program_ready ? '/session' : '/onboarding'} style={btnDark(false)}>
          {profile?.program_ready ? 'Go to session' : 'Finish setup'}
        </Link>
        {profile?.program_ready && (
          <Link href="/dashboard" style={{ color: colors.white, textAlign: 'center', fontSize: '15px' }}>Back to home</Link>
        )}
      </div>
    );
  }

  if (submitted) {
    return page(
      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: '22px', marginTop: '24px' }}>
        <h1 style={display('72px')}>Session logged</h1>
        <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.6, color: flagged ? colors.amber : colors.white }}>
          {result?.messages?.length
            ? result.messages.join(' ')
            : flagged
            ? 'Your soreness or pain levels are elevated. Your next session has been adjusted. Rest up.'
            : 'Good work. Your data has been recorded and your next session has been updated.'}
        </p>
        <Link href="/dashboard" style={btnDark(false)}>Back to home</Link>
        <Link href="/history" style={{ color: colors.white, textAlign: 'center', fontSize: '15px' }}>See your history</Link>
      </div>
    );
  }

  return page(
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link href="/session" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', fontFamily: fonts.display, fontWeight: 800, fontSize: '18px', letterSpacing: '0.1em', textTransform: 'uppercase', textDecoration: 'none', color: colors.white }}>
          &larr; Session
        </Link>
        <div style={{ fontSize: '14px', fontWeight: 500, color: colors.muted }}>{dayLabel(today.day_type, today.slot_number, daysForSlot(profile, today.slot_number), today.hybrid_role)}</div>
      </div>
      <h1 style={display('64px')}>Session report</h1>
      {lateOk && today.pre_soreness == null && (
        <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5, color: colors.onBlueMuted }}>
          Log what you threw. Your arm check was skipped, so tell us how your arm feels now.
        </p>
      )}

      <Section title="1 · What you threw">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px' }}>
            Peak velocity (mph)
            <input type="number" inputMode="decimal" placeholder="e.g. 86" value={form.velocity} onChange={(e) => set('velocity', e.target.value)} style={input} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px' }}>
            Max distance (ft)
            <input type="number" inputMode="decimal" placeholder="e.g. 120" value={form.distance} onChange={(e) => set('distance', e.target.value)} style={input} />
          </label>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', maxWidth: '50%' }}>
          Total throws
          <input type="number" inputMode="numeric" placeholder="e.g. 35" value={form.throwCount} onChange={(e) => set('throwCount', e.target.value)} style={input} />
        </label>
      </Section>

      <Section title="2 · How the arm felt">
        {[
          { key: 'soreness', text: 'Arm soreness right now', low: 'No soreness', high: 'Cannot throw' },
          { key: 'rpe', text: 'RPE, your effort level', low: 'Easy', high: 'Max effort' },
          { key: 'fatigue', text: 'Overall fatigue', low: 'Fresh', high: 'Completely drained' },
        ].map(({ key, text, low, high }) => (
          <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={q}>{text} <span style={{ color: colors.amber }}>*</span></div>
            <Scale value={form[key]} onPick={(n) => set(key, n)} name={text} />
            <div style={{ display: 'flex', justifyContent: 'space-between', ...hint }}>
              <span>{low}</span>
              <span>{high}</span>
            </div>
            {key === 'soreness' && form.soreness && (
              <div style={{ padding: '10px 12px', border: `1px solid ${colors.edge}`, borderRadius: '4px', fontSize: '14px', lineHeight: 1.4 }}>{SORENESS_NOTE[form.soreness]}</div>
            )}
          </div>
        ))}
      </Section>

      <Section title="3 · How did it go?">
        <div style={hint}>Target: {targets.map(([k, v]) => `${k} ${v}`).join(' · ') || 'see your session'}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[['yes', 'Yes, hit the target'], ['close', 'Close, within range but not quite'], ['no', 'No, fell short'], ['over', 'Went over, felt too easy and pushed further']].map(([v, l]) => (
            <Option key={v} text={l} value={v} selected={form.hitTarget === v} onSelect={(x) => set('hitTarget', x)} />
          ))}
        </div>
        <div style={q}>How did the arm feel overall?</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          {[['great', "Great, best it's felt"], ['good', 'Good, normal day'], ['ok', 'OK, got through it'], ['off', 'Off, not my day']].map(([v, l]) => (
            <Option key={v} text={l} value={v} selected={form.feelRating === v} onSelect={(x) => set('feelRating', x)} />
          ))}
        </div>
      </Section>

      <Section title="4 · Any pain?">
        <div style={q}>Any sharp pain, popping, or discomfort? <span style={{ color: colors.amber }}>*</span></div>
        <div style={hint}>Soreness is normal. Pain is different. Be honest.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[['no', 'No, just normal soreness'], ['yes', 'Yes, something felt off']].map(([v, l]) => (
            <Option key={v} text={l} value={v} selected={form.painFlag === v} onSelect={(x) => set('painFlag', x)} />
          ))}
        </div>
        {form.painFlag === 'yes' && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '15px', color: colors.amber }}>
            Describe what you felt
            <textarea placeholder="Where was it? Sharp, dull, burning? When during the session?" value={form.notes} onChange={(e) => set('notes', e.target.value)} style={{ ...input, minHeight: '96px', resize: 'vertical' }} />
          </label>
        )}
      </Section>

      <Section title="5 · Anything else?">
        <textarea aria-label="Anything else" placeholder="Mechanics felt off, weather, cut it short, equipment issues..." value={form.painFlag !== 'yes' ? form.notes : ''} disabled={form.painFlag === 'yes'} onChange={(e) => set('notes', e.target.value)} style={{ ...input, minHeight: '96px', resize: 'vertical' }} />
      </Section>

      {!canSubmit && !saving && <div style={{ ...hint, textAlign: 'center', color: colors.muted }}>Fill in soreness, RPE, fatigue and the pain question to submit.</div>}
      {submitError && <div style={{ fontSize: '14px', textAlign: 'center', color: colors.error }}>{submitError}</div>}
      <button type="button" disabled={!canSubmit} onClick={submit} style={btnBlue(!canSubmit)}>
        {saving ? 'Saving…' : 'Submit report'}
      </button>
    </>
  );
}
