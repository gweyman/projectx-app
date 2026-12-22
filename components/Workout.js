import { colors, fonts } from '@/lib/theme';
import { moundLabel } from '@/lib/intake';

const num = { fontFamily: fonts.display, fontWeight: 800, fontSize: '58px', lineHeight: 1, color: colors.white };
const unit = { fontFamily: fonts.display, fontWeight: 700, fontSize: '28px', letterSpacing: '0.04em', textTransform: 'uppercase', color: colors.white };

// The numbers for a session, read like a workout: throws first, then
// distance / velocity as one pair. Values come straight from the stored
// session row; nothing is computed here.
export default function Workout({ session, moundFt = null }) {
  if (!session) return null;
  const count = session.target_throw_count ?? session.target_throw_count_min;
  const hasPair = session.target_distance != null || session.target_velocity != null;
  if (count == null && !hasPair) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: `1px solid ${colors.lineOnBlue}`, paddingTop: '18px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 8px' }}>
        {count != null && (
          <>
            <span style={num}>{count}</span>
            <span style={unit}>Throws</span>
          </>
        )}
        {count != null && session.target_distance != null && (
          <span style={{ fontFamily: fonts.mono, fontSize: '12px', letterSpacing: '0.08em', color: colors.onBlueMuted, padding: '0 2px' }}>at</span>
        )}
        {session.target_distance != null && (
          <>
            <span style={num}>{Number(session.target_distance)}</span>
            <span style={unit}>ft</span>
          </>
        )}
        {session.target_distance != null && session.target_velocity != null && (
          <span style={{ fontFamily: fonts.display, fontWeight: 600, fontSize: '40px', lineHeight: 1, color: colors.onBlueMuted, padding: '0 2px' }}>/</span>
        )}
        {session.target_velocity != null && (
          <>
            <span style={num}>{Number(session.target_velocity)}</span>
            <span style={unit}>mph</span>
          </>
        )}
      </div>
      {session.day_type === 'moderate_midslope' && (
        <p style={{ margin: '6px 0 0', fontSize: '15px', lineHeight: 1.5, color: colors.onBlueMuted }}>
          Your main throws today are from the mound{moundFt != null ? `, ${moundLabel(moundFt)}` : ''}. Warm up and play catch however you like first.
        </p>
      )}
    </div>
  );
}
