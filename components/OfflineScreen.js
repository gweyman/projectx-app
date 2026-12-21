'use client';

import { fonts, colors } from '@/lib/theme';
import Flow, { mono, bigTitle, redBtn } from '@/components/Flow';

// Board: Error, offline. Shown when the app cannot reach TRO at all.
export default function OfflineScreen({ onRetry }) {
  return (
    <Flow close={null}>
      <div style={mono}>OFFLINE</div>
      <h1 style={bigTitle(52)}>No<br /><span style={{ color: colors.tan }}>connection</span></h1>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, fontFamily: fonts.body }}>We can&apos;t reach TRO right now. Check your Wi-Fi or mobile data, then try again.</p>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" onClick={onRetry ?? (() => window.location.reload())} style={redBtn(false)}>Try again</button>
      </div>
    </Flow>
  );
}
