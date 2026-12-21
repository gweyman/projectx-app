'use client';

import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';
import TermsText from '@/components/TermsText';

// Terms of Use, Privacy Policy, Not medical advice and Liability waiver, all in one place.
// Public: it can be read before an account exists. (Agreeing happens in setup, after reading.)
export default function TermsPage() {
  return (
    <Flow close={null}>
      <div style={mono}>READ BEFORE YOU AGREE</div>
      <h1 style={bigTitle(44)}>Terms,<br />privacy<br />and waiver</h1>
      <TermsText />
      <div style={{ marginTop: 'auto' }}><button type="button" onClick={() => window.history.length > 1 ? window.history.back() : (window.location.href = '/')} style={redBtn(false)}>Back</button></div>
    </Flow>
  );
}
