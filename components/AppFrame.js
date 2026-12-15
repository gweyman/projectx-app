import { colors, fonts } from '@/lib/theme';
import TabBar from './TabBar';

// Page shell for the three tab screens: TRO header, content, bottom tabs.
export default function AppFrame({ phaseLabel, children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: colors.black, color: colors.white }}>
      <div style={{ flex: 1, padding: '22px 20px 32px' }}>
        <div style={{ maxWidth: '430px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: '28px', letterSpacing: '0.08em' }}>TRO</div>
            {phaseLabel && <div style={{ fontSize: '14px', fontWeight: 500, color: colors.muted }}>{phaseLabel}</div>}
          </div>
          {children}
        </div>
      </div>
      <TabBar />
    </div>
  );
}
