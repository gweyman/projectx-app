'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { ARM_OPTIONS, POSITION_OPTIONS, LEVEL_OPTIONS, GOAL_OPTIONS, EQUIPMENT_OPTIONS, MOUND_OPTIONS } from '@/lib/intake';
import { checkProfileEdit } from '@/lib/profileEdit';
import { colors, label, box, display, btnDark, btnOutline, input } from '@/lib/theme';
import AppFrame from '@/components/AppFrame';

const field = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', fontWeight: 600, color: colors.onBlueMuted };

export default function EditProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    createClient()
      .from('profiles')
      .select('first_name, last_name, arm, position, level, goal, equipment, game_date, notes, mound_distance_ft')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data: p }) => {
        if (!active) return;
        const d = p ?? {};
        setForm({
          firstName: d.first_name ?? '', lastName: d.last_name ?? '', arm: d.arm ?? '', position: d.position ?? '',
          level: d.level ?? '', goal: d.goal ?? '', moundFt: d.mound_distance_ft != null ? String(Number(d.mound_distance_ft)) : '60.5', equipment: d.equipment ?? [],
          gameDate: /^\d{4}-\d{2}-\d{2}$/.test(d.game_date ?? '') ? d.game_date : '', notes: d.notes ?? '',
        });
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (authLoading || !form) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (v) => setForm((f) => ({ ...f, equipment: f.equipment.includes(v) ? f.equipment.filter((x) => x !== v) : [...f.equipment, v] }));

  async function save(e) {
    e.preventDefault();
    setError(null);
    const r = checkProfileEdit(form);
    if (r.error) return setError(r.error);
    setSaving(true);
    const { error: err } = await createClient().from('profiles').update(r.update).eq('id', user.id);
    if (err) {
      setSaving(false);
      return setError(`We couldn't save that: ${err.message}`);
    }
    router.push('/profile');
    router.refresh();
  }

  const select = (k, options) => (
    <select value={form[k]} onChange={(e) => set(k, e.target.value)} style={input}>
      <option value="">Choose…</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );

  return (
    <AppFrame>
      <h1 style={{ ...display('64px'), marginTop: '8px' }}>Edit profile</h1>
      <form onSubmit={save} style={{ ...box, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <label style={field}>First name<input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} style={input} autoComplete="given-name" /></label>
        <label style={field}>Last name<input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} style={input} autoComplete="family-name" /></label>
        <label style={field}>Throwing arm{select('arm', ARM_OPTIONS)}</label>
        <label style={field}>Position{select('position', POSITION_OPTIONS)}</label>
        <label style={field}>Level{select('level', LEVEL_OPTIONS)}</label>
        <label style={field}>Goal{select('goal', GOAL_OPTIONS)}</label>
        <label style={field}>Mound distance
          <select value={form.moundFt} onChange={(e) => set('moundFt', e.target.value)} style={input}>
            {MOUND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label style={field}>First game (optional)<input type="date" value={form.gameDate} onChange={(e) => set('gameDate', e.target.value)} style={input} /></label>
        <div style={field}>
          <span>Equipment you have</span>
          {EQUIPMENT_OPTIONS.map((o) => (
            <label key={o} style={{ display: 'flex', gap: '10px', alignItems: 'center', minHeight: '40px', fontWeight: 500, color: colors.white }}>
              <input type="checkbox" checked={form.equipment.includes(o)} onChange={() => toggle(o)} style={{ width: '20px', height: '20px' }} />
              {o}
            </label>
          ))}
        </div>
        <label style={field}>Anything else (optional)<textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} style={{ ...input, minHeight: '80px' }} /></label>
        {error && <div role="alert" style={{ fontSize: '14px', color: colors.amber }}>{error}</div>}
        <button type="submit" disabled={saving} style={{ ...btnDark(saving) }}>{saving ? 'Saving…' : 'Save changes'}</button>
        <Link href="/profile" style={{ ...btnOutline, textAlign: 'center', textDecoration: 'none' }}>Cancel</Link>
      </form>
      <div style={{ ...label, textAlign: 'center' }}>Throwing days and your numbers are changed on the Profile page.</div>
    </AppFrame>
  );
}
