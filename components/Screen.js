import { colors, fonts } from '@/lib/theme';

// Shared look for the account screens (Check email, Email confirmed, Forgot,
// Reset): TRO header, then one column of content that grows to fill the screen.
export const mono = { fontFamily: fonts.mono, fontWeight: 600, fontSize: '12px', letterSpacing: '0.08em', color: colors.white };

export default function Screen({ children }) {
  return (
    <main style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '55px', flex: '0 0 55px', padding: '0 21px', display: 'flex', alignItems: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', letterSpacing: '0.08em' }}>TRO</div>
      <div style={{ flex: 1, padding: '13px 21px 34px', display: 'flex', flexDirection: 'column', minHeight: 0 }}>{children}</div>
    </main>
  );
}

export function Title({ children, size = 56, mt = 34 }) {
  return <h1 style={{ margin: `${mt}px 0 0`, fontFamily: fonts.display, fontWeight: 800, fontSize: size, lineHeight: 0.95, textTransform: 'uppercase' }}>{children}</h1>;
}

export function Underlined({ label, value, onChange, type = 'text', focus = false, right, autoComplete, placeholder }) {
  return (
    <label style={{ display: 'block', marginTop: 21 }}>
      <div style={mono}>{label}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: focus ? `2px solid ${colors.blue}` : `1px solid ${colors.line}`, padding: '10px 0 9px' }}>
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: colors.white, fontFamily: fonts.body, fontSize: '20px', padding: 0 }}
        />
        {right}
      </div>
    </label>
  );
}

export const bigButton = (disabled) => ({
  display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '55px', boxSizing: 'border-box', border: 'none', borderRadius: '4px',
  backgroundColor: colors.blue, color: colors.white, textDecoration: 'none', fontFamily: fonts.display, fontWeight: 800, fontSize: '26px', letterSpacing: '0.08em',
  textTransform: 'uppercase', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1,
});

export function ErrorLine({ children }) {
  if (!children) return null;
  return <div role="alert" style={{ marginTop: 18, padding: '10px 14px', border: `1px solid ${colors.error}`, borderRadius: 4, fontSize: 14, lineHeight: 1.4, color: colors.error }}>{children}</div>;
}
