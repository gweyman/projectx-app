'use client';

import Screen, { Title, bigButton, mono } from '@/components/Screen';

// Board: Error, no connection. Next shows this when a page crashes while loading.
export default function ErrorPage({ reset }) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return (
    <Screen>
      <div style={{ ...mono, marginTop: 34 }}>{offline ? 'OFFLINE' : 'SOMETHING WENT WRONG'}</div>
      <Title mt={14} size={64}>{offline ? <>No<br />connection</> : <>Hit a<br />snag</>}</Title>
      <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 21 }}>
        {offline ? "We can't reach TRO right now. Check your Wi-Fi or mobile data, then try again." : "We couldn't load that. Try again, and if it keeps happening, tell us from Help."}
      </div>
      <div style={{ marginTop: 'auto' }}><button type="button" onClick={() => reset()} style={bigButton(false)}>Try again</button></div>
    </Screen>
  );
}
