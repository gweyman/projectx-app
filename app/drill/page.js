'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { drillById } from '@/lib/drills';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Drill detail. One drill: how to do it and one tip. The video box is a placeholder.
export default function DrillPage() {
  const { loading } = useRequireAuth();
  const router = useRouter();
  const [id, setId] = useState(undefined);
  useEffect(() => { setId(new URLSearchParams(window.location.search).get('id')); }, []);
  if (loading || id === undefined) return null;
  const found = id ? drillById(id) : null;
  if (!found) {
    return (<Flow close="/session"><p style={{ margin: 0, fontSize: 16 }}>We couldn&apos;t find that drill.</p><Link href="/session" style={redBtn(false)}>Back to session</Link></Flow>);
  }
  const { kind, index, total, drill } = found;
  return (
    <Flow close="/session">
      <div style={mono}>{kind} · {index + 1} OF {total}</div>
      <h1 style={bigTitle(40)}>{drill.title}<br /><span style={{ color: colors.tan }}>{drill.dose}</span></h1>
      <div style={{ height: 170, border: `1px solid ${colors.edge}`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ ...mono, color: colors.muted }}>VIDEO COMING SOON</span>
      </div>
      <div>
        <div style={mono}>HOW TO</div>
        <ol style={{ margin: '8px 0 0', paddingLeft: 22, fontSize: 16, lineHeight: 1.6 }}>{drill.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
      <div style={{ borderTop: `1px solid ${colors.line}`, paddingTop: 14 }}>
        <div style={mono}>TIP</div>
        <p style={{ margin: '6px 0 0', fontSize: 16, lineHeight: 1.5, fontFamily: fonts.body }}>{drill.tip}</p>
      </div>
      <div style={{ ...mono, fontSize: 10, color: colors.muted }}>GENERIC DRILL · PLACEHOLDER WORDING</div>
      <div style={{ marginTop: 'auto' }}><button type="button" onClick={() => router.back()} style={redBtn(false)}>Got it</button></div>
    </Flow>
  );
}
