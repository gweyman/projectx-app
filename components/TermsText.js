'use client';

import { useEffect, useRef } from 'react';
import { colors, fonts } from '@/lib/theme';

// DRAFT wording. A lawyer must write and review the final terms, privacy policy and waiver before launch.
export const TERMS_VERSION = 'draft-2026-12-21';

const SECTIONS = [
  ['TERMS OF USE', [
    'TRO is an arm-care and throwing program for baseball players. By using TRO you agree to these terms.',
    'You must be 18 or older to use TRO during the pre-beta. TRO is provided as is. It may change, have errors, or be unavailable at times.',
    'Your plan is built from what you tell us and what you log. If what you enter is wrong, your plan will be wrong. Please be honest and accurate, especially about pain.',
    'You are responsible for your account and for keeping your password private. Do not share your account.',
    'We may update these terms. If we make a big change we will ask you to agree again.',
  ]],
  ['NOT MEDICAL ADVICE', [
    'TRO is not medical advice, a diagnosis, or treatment. It does not replace a doctor, athletic trainer, or physical therapist.',
    'If you have pain, an injury, or a doctor has told you not to exercise or throw, do not use TRO to throw. See a qualified medical professional first.',
    'If you feel sharp pain, popping, numbness, or tingling, stop throwing right away and get checked.',
  ]],
  ['PRIVACY POLICY', [
    'We collect what you give us: your name, email, birthday, body and throwing numbers, health check answers, and the sessions you log.',
    'We use it to build and adjust your plan, run the app, and keep it safe. We do not sell your personal information.',
    'Your data is stored with our service providers (hosting and database). We share it only with those providers as needed to run TRO, or when the law requires.',
    'You can ask us to delete your account and data at any time from Profile, Delete account.',
  ]],
  ['LIABILITY WAIVER AND RELEASE', [
    'Throwing a baseball and training your arm carry real risks, including muscle, tendon, ligament, and joint injuries, some of them serious. These risks cannot be removed completely, even when you follow your plan.',
    'By agreeing, you confirm that you are healthy enough to throw, that you will stop and get medical help if something feels wrong, and that you choose to use TRO at your own risk.',
    'To the fullest extent the law allows, you release TRO, its owners, and its staff from claims for injury, loss, or damage that come from your use of the program, including claims about the plan or targets TRO gave you.',
    'This does not release anyone from harm caused by their own gross negligence or intentional wrongdoing, or from anything the law does not allow to be released.',
  ]],
];

export default function TermsText({ onBottom }) {
  const box = useRef(null);
  const check = () => {
    const el = box.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 6) onBottom?.();
  };
  useEffect(() => { check(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} onScroll={check} tabIndex={0} aria-label="Terms of Use, Privacy Policy and Liability Waiver" style={{ height: '58vh', overflowY: 'auto', border: `1px solid ${colors.edge}`, borderRadius: 4, padding: '4px 16px 16px', fontFamily: fonts.body }}>
      <div style={{ margin: '14px 0 0', padding: '8px 10px', border: `1px solid ${colors.tan}`, borderRadius: 3, fontFamily: fonts.mono, fontWeight: 600, fontSize: 11, letterSpacing: '0.06em', color: colors.tan }}>DRAFT WORDING · A LAWYER WILL REVIEW AND REPLACE THIS BEFORE LAUNCH</div>
      {SECTIONS.map(([title, paras]) => (
        <section key={title}>
          <h2 style={{ margin: '22px 0 8px', fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.06em' }}>{title}</h2>
          {paras.map((p) => <p key={p} style={{ margin: '0 0 12px', fontSize: 16, lineHeight: 1.55 }}>{p}</p>)}
        </section>
      ))}
      <div style={{ marginTop: 18, fontFamily: fonts.mono, fontWeight: 600, fontSize: 11, letterSpacing: '0.08em', color: colors.muted }}>END OF TERMS</div>
    </div>
  );
}
