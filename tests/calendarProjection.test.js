import { describe, it, expect } from 'vitest';
import { projectDays, lastPreviewDate, CALENDAR_DAYS } from '../lib/calendarProjection';
import { plannedForSlot } from '../lib/planGenerator';

const base = { phase: 'buildup', days_per_week: '3 days', phase_start_slot: 1, hybrid_graduated: false, shutdown: 'Still throwing / not shut down' };

describe('calendar preview', () => {
  it('fills the days after the last planned row from the weekly pattern', () => {
    const out = projectDays(base, 7, '2026-12-28', '2027-01-10');
    expect(Object.keys(out)[0]).toBe('2026-12-29');
    expect(out['2026-12-29'].slot).toBe(8);
    expect(out['2026-12-29'].day_type).toBe(plannedForSlot(base, 8, 'buildup').day_type);
    expect(Object.keys(out)).toHaveLength(13);
  });
  it('keeps at least one off day a week', () => {
    const out = projectDays(base, 7, '2026-12-28', '2027-01-24');
    const types = Object.values(out).map((d) => d.day_type);
    for (let w = 0; w < 4; w++) expect(types.slice(w * 7, w * 7 + 7).includes('off')).toBe(true);
  });
  it('shows re-entry catch days and then Hybrid A for a long shutdown', () => {
    const p = { ...base, shutdown: '5\u20138 weeks', reentry_until_slot: 14, phase_start_slot: 15 };
    const out = projectDays(p, 7, '2026-12-28', '2027-01-24');
    expect(out['2026-12-29'].day_type).toBe('light_catch');
    expect(out['2026-12-30'].day_type).toBe('off');
    const slot15 = Object.values(out).find((d) => d.slot === 15);
    expect(slot15.hybrid).toBe('A');
  });
  it('ends four weeks from today and returns nothing without a plan', () => {
    expect(lastPreviewDate('2026-12-21')).toBe('2027-01-17');
    expect(CALENDAR_DAYS).toBe(28);
    expect(projectDays(null, 7, '2026-12-28', '2027-01-10')).toEqual({});
  });
});
