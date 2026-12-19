'use client';

import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Maintenance (draft). The weekly layout is not decided, so this explains the idea and shows no numbers.
const POINTS = ['Your games set the schedule. Throwing days fit around them.', 'Less hard throwing, so you stay fresh for game day.', 'Your arm check before every session still runs.'];

export default function MaintenancePage() {
  const { loading } = useRequireAuth();
  if (loading) return null;
  return (
    <Flow>
      <div style={mono}>NEW PHASE</div>
      <div style={{ ...mono, color: colors.tan }}>IN-SEASON</div>
      <h1 style={bigTitle(60)}>Maintenance</h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5 }}>Your goal now is to stay healthy and strong while you play.</p>
      <div>{POINTS.map((t) => (<div key={t} style={{ padding: '12px 0', borderTop: `1px solid ${colors.line}`, fontSize: 16, lineHeight: 1.4, fontFamily: fonts.body }}>{t}</div>))}</div>
      <div style={{ ...mono, fontSize: 10, color: colors.muted }}>DRAFT. THE WEEKLY LAYOUT FOR THIS PHASE IS NOT DECIDED YET, SO THIS SCREEN EXPLAINS THE IDEA AND SHOWS NO NUMBERS.</div>
      <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>Got it</Link></div>
    </Flow>
  );
}
