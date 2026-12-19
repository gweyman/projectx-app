'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabaseClient';
import { colors } from '@/lib/theme';
import Screen, { Title, bigButton, ErrorLine } from '@/components/Screen';

// Board: Email confirmed. The link in the confirmation email lands here.
export default function ConfirmedPage() {
  const [state, setState] = useState('working'); // working | ok | failed
  const [name, setName] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
        const { data } = await supabase.auth.getUser();
        if (!data?.user) throw new Error('This link has expired or was already used.');
        const { data: p } = await supabase.from('profiles').select('first_name').eq('id', data.user.id).maybeSingle();
        if (!active) return;
        setName(p?.first_name || '');
        setState('ok');
      } catch (e) {
        if (active) setState(e.message || 'failed');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (state === 'working') return <Screen><div style={{ marginTop: 55 }}>Confirming…</div></Screen>;
  if (state !== 'ok') {
    return (
      <Screen>
        <Title mt={55} size={56}>Link<br />expired</Title>
        <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>This link has expired or was already used. Log in, and if your email is not confirmed yet we will send you a new link.</div>
        <ErrorLine>{state !== 'failed' ? state : null}</ErrorLine>
        <div style={{ marginTop: 'auto' }}><Link href="/login" style={bigButton(false)}>Log in</Link></div>
      </Screen>
    );
  }
  return (
    <Screen>
      <Title mt={55} size={64}>Email<br />confirmed</Title>
      <div style={{ width: 89, height: 5, backgroundColor: colors.tan, marginTop: 13 }} />
      <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>
        You&apos;re all set{name ? `, ${name}` : ''}. Next up are a few quick questions so we can build your plan.
      </div>
      <div style={{ marginTop: 'auto' }}><Link href="/onboarding" style={bigButton(false)}>Set up my plan</Link></div>
    </Screen>
  );
}
