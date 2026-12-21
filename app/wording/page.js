'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import { WORDING_SCREENS } from '@/lib/wordingStrings';

// Wording preview: every line of text in the app, screen by screen. Tap a line to change it.
// Edits save to the wording_edits table, which only the owner can read or write.
const OWNER_EMAIL = 'gavinweyman@gmail.com';

const idOf = (screen, text) => `${screen}|${text}`;
const isLabel = (t) => t === t.toUpperCase() && /[A-Z]/.test(t) && t.length <= 44;
const isBody = (t) => t.length > 44 || /[.?!]$/.test(t);

function lineStyle(t) {
  if (isLabel(t)) return { fontFamily: fonts.mono, fontWeight: 600, fontSize: 12, letterSpacing: '0.08em', color: colors.muted };
  if (isBody(t)) return { fontFamily: fonts.body, fontSize: 16, lineHeight: 1.45, color: colors.white };
  return { fontFamily: fonts.display, fontWeight: 800, fontSize: 24, letterSpacing: '0.04em', textTransform: 'uppercase', color: colors.white };
}

const smallBtn = (primary) => ({
  height: 40, padding: '0 16px', borderRadius: 3, cursor: 'pointer',
  border: primary ? 'none' : `1px solid ${colors.edge}`,
  backgroundColor: primary ? colors.blue : 'transparent', color: colors.white,
  fontFamily: fonts.mono, fontWeight: 600, fontSize: 12, letterSpacing: '0.08em',
});

export default function WordingPage() {
  const { user, loading } = useRequireAuth();
  const [screenIdx, setScreenIdx] = useState(0);
  const [edits, setEdits] = useState({});
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState('');
  const [view, setView] = useState('screen');
  const [msg, setMsg] = useState('');
  const supabase = useMemo(() => createClient(), []);
  const allowed = user?.email?.toLowerCase() === OWNER_EMAIL;

  useEffect(() => {
    if (!allowed) return;
    supabase.from('wording_edits').select('*').then(({ data, error }) => {
      if (error) { setMsg(`Could not load your changes: ${error.message}`); return; }
      const m = {};
      (data || []).forEach((r) => { m[r.id] = r; });
      setEdits(m);
    });
  }, [allowed, supabase]);

  if (loading) return null;
  if (!allowed) {
    return (
      <main style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', padding: 21, boxSizing: 'border-box', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body }}>
        <p>This page is not available.</p>
        <Link href="/dashboard" style={{ color: colors.white }}>Back to home</Link>
      </main>
    );
  }

  const screen = WORDING_SCREENS[screenIdx];
  const count = (name) => Object.values(edits).filter((e) => e.screen === name).length;
  const total = Object.keys(edits).length;

  async function save(screenName, text, newText, action) {
    const id = idOf(screenName, text);
    const row = { id, screen: screenName, original: text, new_text: action === 'remove' ? null : newText, action, updated_at: new Date().toISOString() };
    setMsg('');
    const { error } = await supabase.from('wording_edits').upsert(row);
    if (error) { setMsg(`Not saved: ${error.message}`); return; }
    setEdits((e) => ({ ...e, [id]: row }));
    setOpenId(null);
  }

  async function revert(screenName, text) {
    const id = idOf(screenName, text);
    const { error } = await supabase.from('wording_edits').delete().eq('id', id);
    if (error) { setMsg(`Not changed: ${error.message}`); return; }
    setEdits((e) => { const n = { ...e }; delete n[id]; return n; });
    setOpenId(null);
  }

  function renderLine(sc, [text, where], i) {
    const id = idOf(sc.name, text);
    const edit = edits[id];
    const open = openId === id;
    const removed = edit?.action === 'remove';
    const shown = edit && !removed && edit.new_text ? edit.new_text : text;
    return (
      <div key={`${id}-${i}`} style={{ borderLeft: `3px solid ${edit ? colors.tan : 'transparent'}`, paddingLeft: edit ? 10 : 13 }}>
        <button type="button" onClick={() => { setOpenId(open ? null : id); setDraft(edit?.new_text ?? text); }}
          style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '6px 0', cursor: 'pointer', textDecoration: removed ? 'line-through' : 'none', opacity: removed ? 0.45 : 1, ...lineStyle(shown) }}>
          {shown}
        </button>
        {open && (
          <div style={{ margin: '4px 0 10px' }}>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.min(8, Math.max(2, Math.ceil(draft.length / 34)))}
              style={{ width: '100%', boxSizing: 'border-box', padding: 12, backgroundColor: colors.card, color: colors.white, border: `1px solid ${colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 16, resize: 'vertical' }} />
            {/\$\{/.test(text) && <div style={{ margin: '6px 0', fontFamily: fonts.mono, fontSize: 11, color: colors.muted }}>KEEP THE ${'{'}…{'}'} PARTS. THEY ARE FILLED IN BY THE APP.</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              <button type="button" style={smallBtn(true)} onClick={() => save(sc.name, text, draft.trim(), 'change')} disabled={!draft.trim() || draft.trim() === text}>SAVE CHANGE</button>
              <button type="button" style={smallBtn(false)} onClick={() => save(sc.name, text, null, 'remove')}>REMOVE LINE</button>
              {edit && <button type="button" style={smallBtn(false)} onClick={() => revert(sc.name, text)}>UNDO</button>}
              <button type="button" style={smallBtn(false)} onClick={() => setOpenId(null)}>CLOSE</button>
            </div>
            <div style={{ marginTop: 8, fontFamily: fonts.mono, fontSize: 10, color: colors.quiet }}>{where}</div>
          </div>
        )}
      </div>
    );
  }

  const changes = Object.values(edits).sort((a, b) => a.screen.localeCompare(b.screen));

  return (
    <main style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', padding: '16px 21px 60px', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 34, letterSpacing: '0.08em' }}>WORDING</div>
        <Link href="/dashboard" style={{ color: colors.muted, fontFamily: fonts.mono, fontSize: 12, textDecoration: 'none' }}>HOME ›</Link>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button type="button" style={{ ...smallBtn(view === 'screen'), flex: 1 }} onClick={() => setView('screen')}>SCREENS</button>
        <button type="button" style={{ ...smallBtn(view === 'changes'), flex: 1 }} onClick={() => setView('changes')}>MY CHANGES ({total})</button>
      </div>
      {msg && <p style={{ color: colors.error, fontSize: 14 }}>{msg}</p>}

      {view === 'screen' ? (
        <>
          <select value={screenIdx} onChange={(e) => { setScreenIdx(Number(e.target.value)); setOpenId(null); }}
            style={{ width: '100%', height: 48, padding: '0 12px', backgroundColor: colors.card, color: colors.white, border: `1px solid ${colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 16 }}>
            {WORDING_SCREENS.map((s, i) => <option key={s.name} value={i}>{s.name}{count(s.name) ? ` (${count(s.name)} changed)` : ''}</option>)}
          </select>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '10px 0 14px' }}>
            <button type="button" style={smallBtn(false)} disabled={screenIdx === 0} onClick={() => { setScreenIdx(screenIdx - 1); setOpenId(null); }}>‹ BACK</button>
            {screen.route ? <a href={screen.route} target="_blank" rel="noreferrer" style={{ color: colors.white, fontFamily: fonts.mono, fontSize: 12, letterSpacing: '0.08em' }}>OPEN THE REAL SCREEN ›</a> : <span style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.quiet }}>NO SCREEN OF ITS OWN</span>}
            <button type="button" style={smallBtn(false)} disabled={screenIdx === WORDING_SCREENS.length - 1} onClick={() => { setScreenIdx(screenIdx + 1); setOpenId(null); }}>NEXT ›</button>
          </div>
          <div style={{ border: `1px solid ${colors.edge}`, borderRadius: 14, padding: '18px 8px 18px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {screen.lines.map((l, i) => renderLine(screen, l, i))}
          </div>
          <p style={{ marginTop: 14, fontFamily: fonts.mono, fontSize: 11, lineHeight: 1.5, color: colors.quiet }}>
            LINES ARE IN THE ORDER THEY APPEAR. SMALL GRAY TEXT IS A LABEL, PLAIN TEXT IS A SENTENCE, BIG CAPS IS A HEADING OR BUTTON. TAP ANY LINE TO CHANGE IT.
          </p>
        </>
      ) : (
        <div>
          {changes.length === 0 && <p style={{ color: colors.muted }}>No changes yet.</p>}
          {changes.map((c) => (
            <div key={c.id} style={{ borderTop: `1px solid ${colors.line}`, padding: '12px 0' }}>
              <div style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.tan }}>{c.screen.toUpperCase()} · {c.action === 'remove' ? 'REMOVE' : 'CHANGE'}</div>
              <div style={{ color: colors.muted, fontSize: 14, textDecoration: 'line-through', margin: '4px 0' }}>{c.original}</div>
              {c.new_text && <div style={{ fontSize: 16 }}>{c.new_text}</div>}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
