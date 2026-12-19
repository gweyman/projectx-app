'use client';

import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Deload explained.
const POINTS = [
  'Fewer throws, shorter distances, easy effort.',
  'Rest days between every throwing day.',
  'No velocity targets. Nothing to hit.',
  'When the week is done, your program picks back up.',
  'If pain shows up again on a throwing day, we ask you to stop and see a doctor.',
];

export default function DeloadInfoPage() {
  const { loading } = useRequireAuth();
  if (loading) return null;
  return (
    <Flow>
      <div style={mono}>DELOAD WEEK</div>
      <h1 style={bigTitle(52)}>Why a<br /><span style={{ color: colors.deload }}>deload</span> week?</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>A deload is a full week of short, easy throws with rest days between. It gives your arm time to settle. It doesn&apos;t count against your progress, and it&apos;s not a miss.</p>
      <div>
        {POINTS.map((t) => (<div key={t} style={{ display: 'flex', gap: 12, padding: '12px 0', borderTop: `1px solid ${colors.line}`, fontSize: 16, lineHeight: 1.4 }}><span style={{ color: colors.deload, fontFamily: fonts.mono }}>—</span><span>{t}</span></div>))}
      </div>
      <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Back to home</Link></div>
    </Flow>
  );
}
