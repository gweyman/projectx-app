import { describe, it, expect } from 'vitest';
import { setup, current, runPreSessionCheck, runSessionReport, U } from './helpers';
import { SHUTDOWN_OPTIONS, NOT_SHUT_DOWN, DAYS_OPTIONS } from '@/lib/intake';

// Seeded RNG so failures are reproducible.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));

const KNOWN = new Set(['moderate', 'light_catch', 'long_toss', 'recovery', 'off', 'deload', 'game', 'bullpen', 'high_intent', 'high_intent_plus', 'high_intent_plus_plus', 'moderate_prep', 'moderate_midslope']);
const THROWING = ['moderate', 'light_catch', 'long_toss', 'recovery'];

function checkInvariants(t, label) {
  const rows = t.sessions;
  const slots = rows.map((s) => s.slot_number).sort((a, b) => a - b);
  expect(new Set(slots).size, `${label}: duplicate slot numbers`).toBe(slots.length);
  for (let i = 1; i < slots.length; i++) expect(slots[i], `${label}: gap in slots`).toBe(slots[i - 1] + 1);
  for (const s of rows) {
    expect(KNOWN.has(s.day_type), `${label}: unknown day type ${s.day_type}`).toBe(true);
    for (const k of ['target_distance', 'target_velocity', 'target_throw_count', 'target_throw_count_min', 'target_throw_count_max']) {
      if (s[k] != null) {
        expect(Number.isFinite(Number(s[k])), `${label}: ${k} not finite on slot ${s.slot_number}`).toBe(true);
        expect(Number(s[k]), `${label}: ${k} negative on slot ${s.slot_number}`).toBeGreaterThanOrEqual(0);
      }
    }
    if (s.target_throw_count_min != null && s.target_throw_count != null && s.target_throw_count_max != null) {
      expect(s.target_throw_count_min, `${label}: min>goal slot ${s.slot_number}`).toBeLessThanOrEqual(s.target_throw_count);
      expect(s.target_throw_count_max, `${label}: max<goal slot ${s.slot_number}`).toBeGreaterThanOrEqual(s.target_throw_count);
    }
  }
  const cur = current(t);
  expect(cur, `${label}: no current slot`).toBeTruthy();
  if (THROWING.includes(cur.day_type)) {
    expect(cur.target_distance, `${label}: today ${cur.day_type} has no distance`).not.toBeNull();
    expect(cur.target_throw_count ?? cur.target_throw_count_min, `${label}: today has no throw count`).not.toBeNull();
  }
}

describe('fuzz: random athletes, random sessions', () => {
  it('keeps every invariant over 60 athletes x 60 days', async () => {
    const seen = new Set();
    let completed = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = rng(seed);
      const profile = {
        days_per_week: pick(r, DAYS_OPTIONS),
        shutdown: pick(r, [NOT_SHUT_DOWN, NOT_SHUT_DOWN, ...SHUTDOWN_OPTIONS]),
        velocity: r() < 0.3 ? null : `${int(r, 55, 100)} mph`,
        pulldown: r() < 0.7 ? null : `${int(r, 60, 105)} mph`,
      };
      const label = `seed ${seed} ${JSON.stringify(profile)}`;
      const { tables: t, db } = await setup(profile);
      checkInvariants(t, label + ' (start)');
      for (let day = 0; day < 60; day++) {
        const s = current(t);
        if (s.day_type === 'off') {
          await runSessionReport(db, U, { sessionId: s.id, acknowledgeRest: true });
        } else {
          await runPreSessionCheck(db, U, s.id, r() < 0.75 ? int(r, 1, 3) : int(r, 1, 10));
          const s2 = current(t);
          if (s2.day_type === 'off') {
            await runSessionReport(db, U, { sessionId: s2.id, acknowledgeRest: true });
          } else {
            const f = (x) => (x == null ? undefined : Math.round(Number(x) * (0.85 + r() * 0.15) * 10) / 10);
            await runSessionReport(db, U, {
              sessionId: s2.id,
              soreness: r() < 0.8 ? int(r, 1, 3) : int(r, 1, 10),
              rpe: int(r, 1, 10),
              fatigue: int(r, 1, 10),
              painFlag: r() < 0.04,
              actualVelocity: f(s2.target_velocity),
              actualDistance: f(s2.target_distance),
              throwCount: Math.min((s2.target_throw_count ?? 20) + 5, Math.round((s2.target_throw_count ?? 20) * (0.6 + r() * 0.6))),
            });
          }
        }
        checkInvariants(t, `${label} day ${day}`);
      }
      for (const row of t.sessions) { seen.add(row.day_type); if (row.status === 'completed') completed++; }
    }
    // The run must actually have exercised the engine.
    expect(completed).toBeGreaterThan(1500);
    for (const d of ['moderate', 'light_catch', 'long_toss', 'recovery', 'deload', 'off']) expect([...seen], `never saw ${d}`).toContain(d);
  }, 120000);
});
