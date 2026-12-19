import { describe, it, expect } from 'vitest';
import { setup, current, playDay } from './helpers';
import { runMarkUnavailable as mu } from '@/lib/sessionReport';

function rng(seed) { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; }

describe('skip simulation', () => {
  for (const d of ['2 days', '3 days', '4 days', '5 days', '6 days', '7 days']) {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      it(`${d} seed ${seed}`, async () => {
        const r = rng(seed * 7 + d.length);
        const { tables: t, db } = await setup({ days_per_week: d });
        const problems = [];
        for (let i = 0; i < 70; i++) {
          const c = current(t);
          if (!c) break;
          const roll = r();
          if (c.day_type !== 'off' && c.day_type !== 'game' && roll < 0.3) await mu(db, 'u1', { sessionId: c.id });
          else await playDay(t, db, { rpe: roll > 0.8 ? 8 : 6, sore: roll > 0.9 ? 5 : 2 });
          const cur = t.profiles[0].current_slot_number;
          const rows = t.sessions.filter((x) => x.slot_number >= cur && x.status !== 'completed' && x.status !== 'skipped_unavailable').sort((a, b) => a.slot_number - b.slot_number);
          for (let k = 0; k + 1 < rows.length; k++) {
            const a = rows[k], b = rows[k + 1];
            if (b.slot_number !== a.slot_number + 1) continue;
            if (a.hybrid_role && b.hybrid_role && !(a.hybrid_role === 'A' && b.hybrid_role === 'A')) problems.push(`slot ${a.slot_number}/${b.slot_number} adjacent hybrids ${a.hybrid_role}${b.hybrid_role}`);
            if (a.hybrid_role === 'B' && b.hybrid_role) problems.push(`slot ${a.slot_number} B then hybrid`);
          }
          if (rows.length >= 7 && !rows.slice(0, 7).some((x) => x.day_type === 'off' || x.day_type === 'deload')) problems.push(`slot ${cur}: no off day in next 7 (${rows.slice(0, 7).map((x) => x.day_type[0] + (x.hybrid_role ?? '')).join(',')})`);
        }
        expect([...new Set(problems)]).toEqual([]);
      });
    }
  }
});
