import Link from 'next/link';
import { colors, fonts } from '@/lib/theme';

// Welcome screen (board: Welcome). Two buttons: create an account, or log in.
export default function HomePage() {
  const btn = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '55px', boxSizing: 'border-box', borderRadius: '4px', textDecoration: 'none', color: colors.white, fontFamily: fonts.display, fontWeight: 800, fontSize: '26px', letterSpacing: '0.08em' };
  return (
    <main style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '55px', padding: '0 21px', display: 'flex', alignItems: 'center', fontFamily: fonts.display, fontWeight: 800, fontSize: '34px', letterSpacing: '0.08em' }}>TRO</div>
      <div style={{ flex: 1, padding: '13px 21px 34px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginTop: '55px', width: '89px', height: '5px', backgroundColor: colors.tan }} />
        <h1 style={{ margin: '21px 0 0', fontFamily: fonts.display, fontWeight: 800, fontSize: '89px', lineHeight: 0.9 }}>TRAIN<br />YOUR<br />ARM.</h1>
        <p style={{ margin: '21px 0 0', fontSize: '18px', lineHeight: 1.5, color: '#DDDDDD' }}>A throwing program built around you. One day at a time, adjusted to how your arm feels.</p>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '13px' }}>
          <Link href="/login?mode=signup" style={{ ...btn, backgroundColor: colors.blue }}>CREATE ACCOUNT</Link>
          <Link href="/login" style={{ ...btn, border: `2px solid ${colors.white}`, backgroundColor: colors.black }}>LOG IN</Link>
        </div>
      </div>
    </main>
  );
}
