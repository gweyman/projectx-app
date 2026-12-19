'use client';

import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: RPE guide.
const ROWS = [
  ['1–2', 'Very easy', 'Barely any effort. Could do it all day.'],
  ['3–4', 'Easy', 'Loose and relaxed. Can talk the whole time.'],
  ['5', 'Steady', 'Working, but smooth and under control.'],
  ['6', 'Moderate', 'A normal moderate day. Solid, not straining.'],
  ['7', 'Hard', "Have to focus. Can't keep it up for long."],
  ['8', 'Very hard', 'A hard long toss day. Close to your limit.'],
  ['9', 'Nearly max', 'Almost everything you have.'],
  ['10', 'Max effort', 'All out. Nothing left.'],
];

export default function RpePage() {
  const { loading } = useRequireAuth();
  if (loading) return null;
  return (
    <Flow close="/report">
      <div style={mono}>LOG 2 OF 3 · EFFORT (RPE)</div>
      <h1 style={bigTitle(44)}>How hard did that session feel?</h1>
      <div>
        {ROWS.map(([n, t, d]) => (
          <div key={n} style={{ display: 'flex', gap: 16, padding: '12px 0', borderTop: `1px solid ${colors.line}` }}>
            <div style={{ width: 48, fontFamily: fonts.display, fontWeight: 800, fontSize: 28, color: colors.tan }}>{n}</div>
            <div><div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 22, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{t}</div><div style={{ fontSize: 15, lineHeight: 1.4, color: colors.muted }}>{d}</div></div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto' }}><Link href="/report" style={redBtn(false)}>Got it</Link></div>
    </Flow>
  );
}
