'use client';

import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useAthleteData } from '@/lib/hooks/useAthleteData';
import { colors, fonts } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Phase change. The app does not move athletes between phases on its own yet,
// so nothing sends anyone here automatically. It shows the athlete's current phase.
const ORDER = [['buildup', 'BUILD-UP'], ['output', 'OUTPUT'], ['mound_blend', 'MOUND'], ['bullpen', 'BULLPEN']];

export default function PhasePage() {
  const { user, loading: a } = useRequireAuth();
  const { loading, profile } = useAthleteData(user?.id);
  if (a || loading) return null;
  const idx = Math.max(0, ORDER.findIndex(([k]) => k === profile?.phase));
  return (
    <Flow>
      <div style={mono}>YOUR PHASE</div>
      <h1 style={bigTitle(52)}>{ORDER[idx][1]}<br /><span style={{ color: colors.tan }}>week {profile?.week_in_phase ?? 1}</span></h1>
      <div style={{ display: 'flex', gap: 6 }}>
        {ORDER.map(([k, name], i) => (
          <div key={k} style={{ flex: 1, borderTop: `3px solid ${i <= idx ? colors.tan : colors.line}`, paddingTop: 8 }}>
            <div style={{ ...mono, fontSize: 10, opacity: i === idx ? 1 : 0.6 }}>{name}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto' }}><Link href="/dashboard" style={redBtn(false)}>See my week</Link></div>
    </Flow>
  );
}
