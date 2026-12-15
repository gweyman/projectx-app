// ============================================================
// TRO DESIGN THEME: the one place to change colors and fonts.
// Every page imports from here, so editing a value below restyles
// the whole app. (CEO decisions 2026-12-15: black background, blue
// boxes, amber as the third color. Draft: expect adjustments.)
// ============================================================

export const colors = {
  black: '#000000', //     page background
  blue: '#0B3D91', //      big boxes and primary fills
  amber: '#FFB000', //     third color: accents, "high effort" marks, required stars
  white: '#FFFFFF',

  onBlueMuted: '#DBE6F8', // small labels on blue boxes
  muted: '#C4CDE0', //       secondary text on black
  quiet: '#9A9A9A', //       inactive tabs, hints on black
  line: '#262626', //        hairlines on black
  lineOnBlue: 'rgba(255,255,255,0.25)',
  edge: '#5F7FBA', //        outline for dark boxes sitting inside blue boxes
  uiBlue: '#5F8FE0', //      readable blue for text and selected states on black
  error: '#FF8A80', //       error text on black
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
