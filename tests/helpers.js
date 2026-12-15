import { makeDb } from './fakeDb.js';
import { generateInitialPlan } from '@/lib/planGenerator';
import { runSessionReport } from '@/lib/sessionReport';
import { runPreSessionCheck } from '@/lib/preSession';

export const U = 'u1';

// A fresh 4-day athlete (still throwing, Build-up week 1) in an in-memory fake DB.
export async function setup(profile = {}) {
  const tables = {
    profiles: [{
      id: U, velocity: '85–89 mph', pulldown: null, phase: null, week_in_phase: null,
      current_slot_number: null, program_ready: false, days_per_week: '4 days',
      shutdown: 'Still throwing / not shut down', ...profile,
    }],
    sessions: [],
  };
  const db = makeDb(tables, U);
  await generateInitialPlan(db, U, tables.profiles[0]);
  return { tables, db };
}

export const current = (t) => t.sessions.find((x) => x.slot_number === t.profiles[0].current_slot_number);
export const slot = (t, n) => t.sessions.find((x) => x.slot_number === n);

// Play today's slot: arm check, then report (or acknowledge a rest slot).
export async function playDay(t, db, o = {}) {
  const s = current(t);
  if (s.day_type === 'off') {
    await runSessionReport(db, U, { sessionId: s.id, acknowledgeRest: true });
    return s;
  }
  await runPreSessionCheck(db, U, s.id, o.pre ?? 2);
  const s2 = current(t);
  if (s2.day_type === 'off') {
    await runSessionReport(db, U, { sessionId: s2.id, acknowledgeRest: true });
    return s2;
  }
  await runSessionReport(db, U, {
    sessionId: s2.id, soreness: o.sore ?? 2, rpe: o.rpe ?? 6, fatigue: 3, painFlag: !!o.pain,
    actualVelocity: s2.target_velocity, actualDistance: s2.target_distance, throwCount: s2.target_throw_count,
  });
  return s2;
}

export { runPreSessionCheck, runSessionReport };
