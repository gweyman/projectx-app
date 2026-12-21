'use client';

import { colors, fonts } from '@/lib/theme';

// Every calendar date the app asks for goes through this: a date box with a CLEAR button beside it,
// so a date picked by mistake can always be taken back (CEO, 2026-12-21). Style comes from the caller.
export default function DateField({ value, onChange, inputStyle, disabled = false, min, height = 48 }) {
  return (
    <div style={{ display: 'flex', gap: 8, width: '100%' }}>
      <input type="date" value={value} min={min} disabled={disabled} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, flex: 1, minWidth: 0, width: 'auto', colorScheme: 'dark' }} />
      <button type="button" disabled={!value || disabled} onClick={() => onChange('')} aria-label="Clear the date" style={{ height, minHeight: height, boxSizing: 'border-box', padding: '0 16px', borderRadius: 3, border: `1px solid ${colors.edge}`, backgroundColor: 'transparent', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: 18, letterSpacing: '0.06em', cursor: value && !disabled ? 'pointer' : 'not-allowed', opacity: value && !disabled ? 1 : 0.4 }}>CLEAR</button>
    </div>
  );
}
