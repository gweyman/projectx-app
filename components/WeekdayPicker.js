'use client';

import { colors, fonts } from '@/lib/theme';
import { WEEKDAY_NAMES, WEEKDAY_FULL, namesToIndexes, indexesToNames } from '@/lib/weekdays';

// Seven day buttons. `value` is a list of short names, e.g. ['Mon', 'Thu'].
export default function WeekdayPicker({ value, onChange }) {
  const chosen = namesToIndexes(value);
  function toggle(i) {
    const next = chosen.includes(i) ? chosen.filter((d) => d !== i) : [...chosen, i];
    onChange(indexesToNames(next));
  }
  return (
    <div role="group" aria-label="Days you can throw" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px' }}>
      {WEEKDAY_NAMES.map((name, i) => {
        const on = chosen.includes(i);
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            aria-label={WEEKDAY_FULL[i]}
            onClick={() => toggle(i)}
            style={{
              padding: '12px 0',
              borderRadius: '8px',
              border: `1px solid ${on ? colors.uiBlue : '#2a2a2a'}`,
              backgroundColor: on ? colors.blue : '#141414',
              color: on ? colors.white : colors.muted,
              fontFamily: fonts.body,
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
