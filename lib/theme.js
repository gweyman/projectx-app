// ============================================================
// TRO DESIGN THEME: the one place to change colors and fonts.
// Every page imports from here, so editing a value below restyles
// the whole app. (Approved design: "TRO screens 2". Black background,
// red boxes and primary buttons, yellow as the accent.)
// ============================================================

export const colors = {
  black: '#000000', //     page background
  blue: '#D62839', //      big boxes and primary fills (the TRO red; name kept so every page still works)
  amber: '#FFD60A', //     accent: dividers, "high effort" marks, required stars
  white: '#FFFFFF',

  onBlueMuted: '#FFFFFF', // small labels on red boxes
  muted: '#C9C3BD', //       secondary text on black
  quiet: '#6B6560', //       inactive tabs, hints on black
  line: '#3A3532', //        hairlines on black
  lineOnBlue: 'rgba(255,255,255,0.4)',
  edge: '#4A4440', //        outline for dark boxes
  uiBlue: '#FF3B30', //      selected states and links on black (bright red)
  error: '#FF3B30', //       error text on black
  tan: '#957964', //         design accent: tab underlines, step bars, highlighted words
  card: '#1A1A1A', //        stat cards and list rows on black
  green: '#22C55E', //       Long Toss marks
  cyan: '#00E1FF', //        Light Catch marks
  red: '#FF3B30', //         Recovery marks
  bullpen: '#3B82F6', //     Bullpen marks (blue)
  deload: '#FF5CC8', //      Deload marks
};

// next/font sets the CSS variables below in app/layout.js.
export const fonts = {
  // The fallback inside var() keeps the stack valid even if a variable is missing.
  display: "var(--font-display, 'Barlow Condensed'), 'Barlow Condensed', sans-serif", // big labels, buttons
  body: "var(--font-body, 'Barlow'), 'Barlow', system-ui, sans-serif",
  mono: "var(--font-mono, 'IBM Plex Mono'), 'IBM Plex Mono', monospace", //          dates, small labels
};

// ----- shared style pieces -----

export const label = {
  fontFamily: fonts.mono,
  fontWeight: 600,
  fontSize: '12px',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: colors.onBlueMuted,
};

export const box = {
  backgroundColor: colors.blue,
  borderRadius: '8px',
  padding: '22px 20px',
  color: colors.white,
};

export const display = (size) => ({
  fontFamily: fonts.display,
  fontWeight: 800,
  fontSize: size,
  lineHeight: 0.9,
  textTransform: 'uppercase',
  margin: 0,
  color: colors.white,
});

// Buttons. `dark` sits inside a blue box; `blue` sits on the black page.
const btnBase = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box',
  minHeight: '48px',
  padding: '14px 0',
  textAlign: 'center',
  textDecoration: 'none',
  fontFamily: fonts.display,
  fontWeight: 800,
  fontSize: '22px',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  borderRadius: '4px',
  cursor: 'pointer',
};
export const btnDark = (disabled) => ({
  ...btnBase,
  backgroundColor: colors.black,
  color: colors.white,
  border: 'none',
  opacity: disabled ? 0.4 : 1,
  cursor: disabled ? 'not-allowed' : 'pointer',
});
export const btnBlue = (disabled) => ({
  ...btnBase,
  backgroundColor: colors.blue,
  color: colors.white,
  border: `2px solid ${colors.white}`,
  opacity: disabled ? 0.4 : 1,
  cursor: disabled ? 'not-allowed' : 'pointer',
});
export const btnOutline = {
  ...btnBase,
  backgroundColor: 'transparent',
  color: colors.white,
  border: `2px solid ${colors.white}`,
};

export const input = {
  width: '100%',
  boxSizing: 'border-box',
  minHeight: '48px',
  padding: '12px 14px',
  backgroundColor: colors.white,
  color: colors.black,
  border: 'none',
  borderRadius: '4px',
  fontFamily: fonts.body,
  fontSize: '16px',
  outline: 'none',
};
