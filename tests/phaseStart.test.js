import { describe, it, expect } from 'vitest';
import { setup, current, slot, playDay, runPreSessionCheck, runSessionReport, U } from './helpers';
import { plannedForSlot } from '@/lib/planGenerator';
import { PHASES } from '@/lib/algorithm';

// A phase starts the moment the athlete reaches it (CEO, 2026-12-19): its first day lands on the
// first open slot, whatever place in the old week that is.
const DAYS = ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days'];

describe('a new phase starts on its own first day', () => {
  for (const d of DAYS) {
    it(`${d}: Output begins on its first day, and its weeks count from there`, async () => {
      const { tables: t, db } = await setup({ days_per_week: d, hybrid_graduated: true, long_toss_max_ft: 135, top_velocity_mph: 70 });
      for (let i = 0; i < 90 && t.profiles[0].phase !== PHASES.OUTPUT; i++) await playDay(t, db, { rpe: 8, sore: 2 });
      const p = t.profiles[0];
      expect(p.phase, d).toBe(PHASES.OUTPUT);
      expect(p.phase_start_slot).toBe(p.current_slot_number + 2);
      // every slot from the phase start follows the Output week, counted from its first day
      const rows = t.sessions.filter((r) => r.slot_number >= p.phase_start_slot && r.status === 'projected');
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) expect(r.day_type, `${d} slot ${r.slot_number}`).toBe(plannedForSlot(p, r.slot_number, PHASES.OUTPUT).day_type);
      const first = plannedForSlot(p, p.phase_start_slot, PHASES.OUTPUT);
      expect(first.day_type).not.toBe('off');
    });
  }

  it('a new athlete starts the Build-up phase at slot 1', async () => {
    const { tables: t } = await setup({ days_per_week: '4 days' });
    expect(t.profiles[0].phase_start_slot ?? 1).toBe(1);
    expect(slot(t, 1).hybrid_role).toBe('A');
  });
});

describe('the athlete is told about a phase only when they move into it', () => {
  it('one phase_transition on the report that opens Output, none in the weeks after', async () => {
    const { tables: t, db } = await setup({ days_per_week: '4 days', hybrid_graduated: true, long_toss_max_ft: 135, top_velocity_mph: 70 });
    const seen = [];
    let after = 0;
    for (let i = 0; i < 140 && after < 30; i++) {
      const s = current(t);
      if (s.day_type === 'off') { const r0 = await runSessionReport(db, U, { sessionId: s.id, acknowledgeRest: true }); if (r0.flags?.some((f) => f.type === 'phase_transition')) seen.push(s.slot_number); if (t.profiles[0].phase === PHASES.OUTPUT) after++; continue; }
      await runPreSessionCheck(db, U, s.id, 2);
      const s2 = current(t);
      if (s2.day_type === 'off') { const r1 = await runSessionReport(db, U, { sessionId: s2.id, acknowledgeRest: true }); if (r1.flags?.some((f) => f.type === 'phase_transition')) seen.push(s2.slot_number); continue; }
      const r = await runSessionReport(db, U, { sessionId: s2.id, soreness: 2, rpe: 8, fatigue: 3, painFlag: false, actualVelocity: s2.target_velocity, actualDistance: s2.target_distance, throwCount: s2.target_throw_count });
      if (r.flags?.some((f) => f.type === 'phase_transition')) seen.push(s2.slot_number);
      if (t.profiles[0].phase === PHASES.OUTPUT) after++;
    }
    expect(t.profiles[0].phase).toBe(PHASES.OUTPUT);
    expect(seen).toHaveLength(1);
  });
});
