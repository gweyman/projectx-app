import Link from 'next/link';
import { colors, fonts, btnDark, btnOutline } from '@/lib/theme';

export default function HomePage() {
  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 20px', backgroundColor: colors.black, color: colors.white, boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '430px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '40px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h1 style={{ margin: 0, fontFamily: fonts.display, fontWeight: 800, fontSize: '120px', lineHeight: 0.85, letterSpacing: '0.04em' }}>TRO</h1>
          <p style={{ margin: 0, fontSize: '16px', color: colors.muted }}>Arm development, intelligently programmed.</p>
        </div>
        <div style={{ backgroundColor: colors.blue, borderRadius: '8px', padding: '22px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Link href="/login?mode=signup" style={btnDark(false)}>Get started</Link>
          <Link href="/login" style={btnOutline}>Log in</Link>
        </div>
      </div>
    </main>
  );
}
