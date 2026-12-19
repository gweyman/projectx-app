import Link from 'next/link';
import Screen, { Title, bigButton } from '@/components/Screen';

// Board: Account deleted. Public page.
export default function DeletedPage() {
  return (
    <Screen>
      <Title mt={55} size={64}>Account<br />deleted</Title>
      <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>Your data has been removed. Thanks for trying TRO.</div>
      <div style={{ marginTop: 'auto' }}><Link href="/" style={bigButton(false)}>Back to start</Link></div>
    </Screen>
  );
}
