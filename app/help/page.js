'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { colors, fonts, label } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

// Board: Help.
const QA = [
  ['How is my plan chosen?', 'Your plan starts from your numbers and how long you have been off. After each session it adjusts to how your arm felt and how you did.'],
  ['What if I miss a day?', "Tap I CAN'T THROW TODAY. Your next throwing day is trimmed a little so you ease back in. Nothing else shifts."],
  ['What does RPE mean?', 'How hard the session felt, from 1 to 10. You rate it when you log.'],
  ['Is this medical advice?', 'No. TRO is not medical advice. If something hurts, stop and see a doctor.'],
];

export default function HelpPage() {
  const { loading } = useRequireAuth();
  const [open, setOpen] = useState(null);
  if (loading) return null;
  return (
    <AppFrame>
      <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: '55px', lineHeight: 1, textTransform: 'uppercase' }}>Help</h1>
      <div style={label}>COMMON QUESTIONS</div>
      <div>
        {QA.map(([q, a], i) => (
          <div key={q} style={{ borderTop: `1px solid ${colors.line}`, borderBottom: i === QA.length - 1 ? `1px solid ${colors.line}` : 'none' }}>
            <button type="button" onClick={() => setOpen(open === i ? null : i)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '16px 0', background: 'none', border: 'none', color: colors.white, fontFamily: fonts.body, fontSize: '17px', textAlign: 'left', cursor: 'pointer' }}>
              <span>{q}</span><span style={{ fontFamily: fonts.mono, fontSize: '18px' }}>{open === i ? '−' : '+'}</span>
            </button>
            {open === i && <p style={{ margin: '0 0 16px', fontSize: '15px', lineHeight: 1.5, color: colors.muted }}>{a}</p>}
          </div>
        ))}
      </div>
      <div style={label}>STILL STUCK?</div>
      <a href="mailto:support@tro.app" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '55px', padding: '0 16px', boxSizing: 'border-box', border: `1px solid ${colors.edge}`, borderRadius: '3px', color: colors.white, textDecoration: 'none', fontSize: '16px' }}>
        <span>support@tro.app</span><span style={label}>EMAIL</span>
      </a>
      <Link href="/feedback" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '55px', borderRadius: '4px', backgroundColor: colors.blue, color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: '22px', letterSpacing: '0.08em' }}>SEND FEEDBACK</Link>
    </AppFrame>
  );
}
