'use client';

import Link from 'next/link';
import { colors, fonts } from '@/lib/theme';

// Shell for the session, log and result screens: TRO header with a close button
// (boards: Session, Log, Result). `close` is where the X goes; null hides it.
export default function Flow({ close = '/dashboard', children }) {
  return (
    <main style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '55px', flex: '0 0 55px', padding: '0 21px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', letterSpacing: '0.08em' }}>TRO</div>
        {close && (
          <Link href={close} aria-label="Close" style={{ width: 44, height: 44, boxSizing: 'border-box', border: `1px solid ${colors.edge}`, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: 26 }}>✕</Link>
        )}
      </div>
      <div style={{ flex: 1, padding: '13px 21px 34px', display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0 }}>{children}</div>
    </main>
  );
}

export const mono = { fontFamily: fonts.mono, fontWeight: 600, fontSize: '12px', letterSpacing: '0.08em', color: colors.white };
export const bigTitle = (size = 56) => ({ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: size, lineHeight: 0.95, textTransform: 'uppercase' });
export const redBtn = (disabled) => ({
  display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: 55, boxSizing: 'border-box', border: 'none', borderRadius: 4,
  backgroundColor: colors.blue, color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: 26, letterSpacing: '0.08em',
  textTransform: 'uppercase', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1,
});
export const whiteBtn = { ...redBtn(false), backgroundColor: 'transparent', border: `2px solid ${colors.white}` };

// 1..10 picker: a row of numbered buttons with end labels.
export function Scale({ value, onPick, lo, hi, name }) {
  return (
    <div>
      <div role="group" aria-label={name} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button key={n} type="button" aria-pressed={value === n} onClick={() => onPick(value === n ? null : n)} style={{ height: 48, borderRadius: 3, border: `1px solid ${value === n ? colors.blue : colors.edge}`, backgroundColor: value === n ? colors.blue : 'transparent', color: colors.white, fontFamily: fonts.mono, fontWeight: 600, fontSize: 18, cursor: 'pointer' }}>{n}</button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, ...mono, fontSize: 11 }}>
        <span>1 {lo}</span><span>10 {hi}</span>
      </div>
    </div>
  );
}
