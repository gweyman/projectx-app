'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { createClient } from '@/lib/supabaseClient';
import { colors, fonts } from '@/lib/theme';
import { WORDING_SCREENS } from '@/lib/wordingStrings';

// Wording editor. "Real screen" opens the actual app in a phone frame: tap any line of text
// to change it, and the new wording shows in place. "List" shows every line in order, and
// "My changes" lists what you have changed. Edits save to wording_edits (owner only).
const OWNER_EMAIL = 'gavinweyman@gmail.com';

const idOf = (screen, text) => `${screen}|${text}`;
const norm = (s) => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
const lineRegex = (text) => new RegExp(`^${norm(text).split(/\$\{[^}]*\}/).map(esc).join('.*')}$`);
const hasHole = (t) => /\$\{/.test(t);

const ALL_LINES = WORDING_SCREENS.flatMap((sc) => sc.lines.map(([t]) => ({ screen: sc.name, text: t, re: lineRegex(t) })));

const isLabel = (t) => t === t.toUpperCase() && /[A-Z]/.test(t) && t.length <= 44;
const isBody = (t) => t.length > 44 || /[.?!]$/.test(t);
function lineStyle(t) {
  if (isLabel(t)) return { fontFamily: fonts.mono, fontWeight: 600, fontSize: 12, letterSpacing: '0.08em', color: colors.muted };
  if (isBody(t)) return { fontFamily: fonts.body, fontSize: 16, lineHeight: 1.45, color: colors.white };
  return { fontFamily: fonts.display, fontWeight: 800, fontSize: 24, letterSpacing: '0.04em', textTransform: 'uppercase', color: colors.white };
}

const smallBtn = (primary, off) => ({
  height: 40, padding: '0 14px', borderRadius: 3, cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.45 : 1,
  border: primary ? 'none' : `1px solid ${colors.edge}`,
  backgroundColor: primary ? colors.blue : 'transparent', color: colors.white,
  fontFamily: fonts.mono, fontWeight: 600, fontSize: 12, letterSpacing: '0.08em',
});

const screenForPath = (path) => {
  const p = path.length > 1 ? path.replace(/\/$/, '') : path;
  return WORDING_SCREENS.findIndex((s) => s.route === p);
};

export default function WordingPage() {
  const { user, loading } = useRequireAuth();
  const [screenIdx, setScreenIdx] = useState(0);
  const [edits, setEdits] = useState({});
  const [picked, setPicked] = useState(null); // { screen, text }
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const [view, setView] = useState('real');
  const [mode, setMode] = useState('edit');
  const [src, setSrc] = useState('/dashboard');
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
  const pickedEdit = picked ? edits[idOf(picked.screen, picked.text)] : null;

  function pick(screenName, text) {
    const e = edits[idOf(screenName, text)];
    setPicked({ screen: screenName, text });
    setDraft(e?.new_text ?? text);
    setNote(e?.note ?? '');
  }

  async function save(screenName, text, newText, action) {
    const id = idOf(screenName, text);
    const row = { id, screen: screenName, original: text, new_text: action === 'remove' ? null : newText, action, updated_at: new Date().toISOString() };
    setMsg('');
    const { error } = await supabase.from('wording_edits').upsert(row);
    if (error) { setMsg(`Not saved: ${error.message}`); return; }
    setEdits((e) => ({ ...e, [id]: row }));
    setPicked(null);
  }

  async function ask(screenName, text) {
    const id = idOf(screenName, text);
    const row = { id, screen: screenName, original: text, new_text: null, action: 'discuss', note: note.trim() || null, suggestions: null, updated_at: new Date().toISOString() };
    setMsg('');
    const { error } = await supabase.from('wording_edits').upsert(row);
    if (error) { setMsg(`Not sent: ${error.message}`); return; }
    setEdits((e) => ({ ...e, [id]: row }));
    setPicked(null);
  }

  async function revert(screenName, text) {
    const id = idOf(screenName, text);
    const { error } = await supabase.from('wording_edits').delete().eq('id', id);
    if (error) { setMsg(`Not changed: ${error.message}`); return; }
    setEdits((e) => { const n = { ...e }; delete n[id]; return n; });
    setPicked(null);
  }

  function EditBox() {
    if (!picked) return null;
    const { screen: sn, text } = picked;
    const where = WORDING_SCREENS.find((s) => s.name === sn)?.lines.find((l) => l[0] === text)?.[1] || 'NOT IN MY LIST YET. I WILL FIND IT IN THE CODE.';
    return (
      <div style={{ margin: '12px 0', padding: 12, border: `1px solid ${colors.tan}`, borderRadius: 6, backgroundColor: colors.card }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.tan, marginBottom: 6 }}>CHANGING ON {sn.toUpperCase()}</div>
        <div style={{ fontSize: 13, color: colors.muted, marginBottom: 8 }}>Now: {text}</div>
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={Math.min(8, Math.max(2, Math.ceil(draft.length / 34)))}
          style={{ width: '100%', boxSizing: 'border-box', padding: 12, backgroundColor: colors.black, color: colors.white, border: `1px solid ${colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 16, resize: 'vertical' }} />
        {hasHole(text) && <div style={{ margin: '6px 0', fontFamily: fonts.mono, fontSize: 11, color: colors.muted }}>KEEP THE {'${…}'} PARTS. THE APP FILLS THEM IN.</div>}
        {pickedEdit?.action === 'discuss' && (
          <div style={{ margin: '10px 0' }}>
            <div style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.tan, marginBottom: 6 }}>{pickedEdit.suggestions?.length ? 'CLAUDE SUGGESTS. TAP ONE TO USE IT.' : 'SENT TO CLAUDE. SUGGESTIONS WILL SHOW HERE.'}</div>
            {(pickedEdit.suggestions || []).map((sg) => (
              <button key={sg} type="button" onClick={() => setDraft(sg)} style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 6, padding: 10, backgroundColor: 'transparent', color: colors.white, border: `1px solid ${draft === sg ? colors.blue : colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 15, cursor: 'pointer' }}>{sg}</button>
            ))}
          </div>
        )}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tell Claude what it should say (optional)"
          style={{ width: '100%', boxSizing: 'border-box', height: 42, margin: '10px 0 0', padding: '0 12px', backgroundColor: colors.black, color: colors.white, border: `1px solid ${colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 15 }} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <button type="button" style={smallBtn(false)} onClick={() => ask(sn, text)}>ASK CLAUDE</button>
          <button type="button" style={smallBtn(true, !draft.trim() || draft.trim() === text)} disabled={!draft.trim() || draft.trim() === text} onClick={() => save(sn, text, draft.trim(), 'change')}>SAVE CHANGE</button>
          <button type="button" style={smallBtn(false)} onClick={() => save(sn, text, null, 'remove')}>REMOVE LINE</button>
          {pickedEdit && <button type="button" style={smallBtn(false)} onClick={() => revert(sn, text)}>UNDO</button>}
          <button type="button" style={smallBtn(false)} onClick={() => setPicked(null)}>CLOSE</button>
        </div>
        <div style={{ marginTop: 8, fontFamily: fonts.mono, fontSize: 10, color: colors.quiet }}>{where}</div>
      </div>
    );
  }

  function renderLine(sc, [text], i) {
    const id = idOf(sc.name, text);
    const edit = edits[id];
    const removed = edit?.action === 'remove';
    const shown = edit && !removed && edit.new_text ? edit.new_text : text;
    return (
      <div key={`${id}-${i}`} style={{ borderLeft: `3px solid ${edit ? colors.tan : 'transparent'}`, paddingLeft: edit ? 10 : 13 }}>
        <button type="button" onClick={() => pick(sc.name, text)}
          style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '6px 0', cursor: 'pointer', textDecoration: removed ? 'line-through' : 'none', opacity: removed ? 0.45 : 1, ...lineStyle(shown) }}>
          {shown}
        </button>
      </div>
    );
  }

  const changes = Object.values(edits).sort((a, b) => a.screen.localeCompare(b.screen));
  const routed = WORDING_SCREENS.filter((s) => s.route);

  return (
    <main style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', boxSizing: 'border-box', padding: '16px 21px 60px', backgroundColor: colors.black, color: colors.white, fontFamily: fonts.body }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 34, letterSpacing: '0.08em' }}>WORDING</div>
        <Link href="/dashboard" style={{ color: colors.muted, fontFamily: fonts.mono, fontSize: 12, textDecoration: 'none' }}>HOME ›</Link>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button type="button" style={{ ...smallBtn(view === 'real'), flex: 1 }} onClick={() => setView('real')}>REAL SCREEN</button>
        <button type="button" style={{ ...smallBtn(view === 'list'), flex: 1 }} onClick={() => setView('list')}>LIST</button>
        <button type="button" style={{ ...smallBtn(view === 'changes'), flex: 1 }} onClick={() => setView('changes')}>CHANGES ({total})</button>
      </div>
      {msg && <p style={{ color: colors.error, fontSize: 14 }}>{msg}</p>}

      {view === 'real' && (
        <>
          <select value={routed.findIndex((s) => s.name === screen.name) >= 0 ? screen.route : ''} onChange={(e) => { setSrc(e.target.value); setPicked(null); }}
            style={{ width: '100%', height: 48, padding: '0 12px', backgroundColor: colors.card, color: colors.white, border: `1px solid ${colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 16 }}>
            {routed.map((s) => <option key={s.route} value={s.route}>{s.name}{count(s.name) ? ` (${count(s.name)} changed)` : ''}</option>)}
          </select>
          <div style={{ display: 'flex', gap: 8, margin: '10px 0' }}>
            <button type="button" style={{ ...smallBtn(mode === 'edit'), flex: 1 }} onClick={() => setMode('edit')}>TAP TO EDIT TEXT</button>
            <button type="button" style={{ ...smallBtn(mode === 'use'), flex: 1 }} onClick={() => setMode('use')}>USE THE SCREEN</button>
          </div>
          <RealFrame src={src} mode={mode} edits={edits} screen={screen}
            onRoute={(path) => { const i = screenForPath(path); if (i >= 0) setScreenIdx(i); }}
            onPick={(sn, text) => pick(sn, text)} />
          {EditBox()}
          <p style={{ marginTop: 12, fontFamily: fonts.mono, fontSize: 11, lineHeight: 1.5, color: colors.quiet }}>
            TAP TO EDIT TEXT: TAP ANY WORDS IN THE SCREEN TO CHANGE THEM. BUTTONS DO NOT RUN IN THIS MODE. USE THE SCREEN: TAP AND SCROLL LIKE THE REAL APP TO GET TO OTHER STATES, THEN SWITCH BACK. LINES THAT ONLY APPEAR SOMETIMES (ERRORS, POP-UPS) ARE IN THE LIST VIEW.
          </p>
        </>
      )}

      {view === 'list' && (
        <>
          <select value={screenIdx} onChange={(e) => { setScreenIdx(Number(e.target.value)); setPicked(null); }}
            style={{ width: '100%', height: 48, padding: '0 12px', backgroundColor: colors.card, color: colors.white, border: `1px solid ${colors.edge}`, borderRadius: 3, fontFamily: fonts.body, fontSize: 16 }}>
            {WORDING_SCREENS.map((s, i) => <option key={s.name} value={i}>{s.name}{count(s.name) ? ` (${count(s.name)} changed)` : ''}</option>)}
          </select>
          <div style={{ display: 'flex', justifyContent: 'space-between', margin: '10px 0 14px' }}>
            <button type="button" style={smallBtn(false, screenIdx === 0)} disabled={screenIdx === 0} onClick={() => { setScreenIdx(screenIdx - 1); setPicked(null); }}>‹ BACK</button>
            <button type="button" style={smallBtn(false, screenIdx === WORDING_SCREENS.length - 1)} disabled={screenIdx === WORDING_SCREENS.length - 1} onClick={() => { setScreenIdx(screenIdx + 1); setPicked(null); }}>NEXT ›</button>
          </div>
          {EditBox()}
          <div style={{ border: `1px solid ${colors.edge}`, borderRadius: 14, padding: '18px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {screen.lines.map((l, i) => renderLine(screen, l, i))}
          </div>
        </>
      )}

      {view === 'changes' && (
        <div>
          {changes.length === 0 && <p style={{ color: colors.muted }}>No changes yet.</p>}
          {changes.map((c) => (
            <div key={c.id} style={{ borderTop: `1px solid ${colors.line}`, padding: '12px 0' }}>
              <div style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.tan }}>{c.screen.toUpperCase()} · {c.action === 'remove' ? 'REMOVE' : c.action === 'discuss' ? (c.suggestions?.length ? 'CLAUDE HAS SUGGESTIONS' : 'ASKED CLAUDE') : 'CHANGE'}</div>
              <div style={{ color: colors.muted, fontSize: 14, textDecoration: 'line-through', margin: '4px 0' }}>{c.original}</div>
              {c.new_text && <div style={{ fontSize: 16 }}>{c.new_text}</div>}
              {c.note && <div style={{ color: colors.muted, fontSize: 14, marginTop: 4 }}>Your note: {c.note}</div>}
              {(c.suggestions || []).map((sg) => <div key={sg} style={{ fontSize: 15, marginTop: 4 }}>• {sg}</div>)}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

// The real app in a phone-sized frame. It is the same site, so this page can read its text,
// outline the lines that can be changed, show your new wording in place, and catch taps.
function RealFrame({ src, mode, edits, screen, onRoute, onPick }) {
  const ref = useRef(null);
  const live = useRef({});
  live.current = { mode, edits, screen, onRoute, onPick };

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return undefined;
    let obs = null;
    let timer = null;
    let hovered = null;
    let doc = null;
    let poll = null;

    const matchIn = (t, prefer) => {
      const hits = ALL_LINES.filter((l) => l.re.test(t));
      return hits.find((l) => l.screen === prefer) || hits[0] || null;
    };
    const firstText = (el) => {
      const w = doc.createTreeWalker(el, 4);
      while (w.nextNode()) { if (norm(w.currentNode.nodeValue).length >= 2) return w.currentNode; }
      return null;
    };
    // The words under the finger or pointer: a known line if it matches, else the words as they are.
    function resolve(ev) {
      let node = null;
      try {
        if (doc.caretRangeFromPoint) { const r = doc.caretRangeFromPoint(ev.clientX, ev.clientY); node = r && r.startContainer; }
        else if (doc.caretPositionFromPoint) { const p = doc.caretPositionFromPoint(ev.clientX, ev.clientY); node = p && p.offsetNode; }
      } catch (e) { node = null; }
      if (!node || node.nodeType !== 3) node = ev.target && ev.target.nodeType === 1 ? firstText(ev.target) : null;
      if (!node || !node.parentElement) return null;
      const box = node.parentElement.getBoundingClientRect();
      if (ev.clientX < box.left - 4 || ev.clientX > box.right + 4 || ev.clientY < box.top - 4 || ev.clientY > box.bottom + 4) return null;
      const raw = norm(node.__orig !== undefined ? node.__orig : node.nodeValue);
      if (raw.length < 2) return null;
      const prefer = live.current.screen.name;
      let hit = matchIn(raw, prefer);
      if (hit) return { el: node.parentElement, screen: hit.screen, text: hit.text };
      for (let e = node.parentElement, d = 0; e && d < 4 && e !== doc.body; e = e.parentElement, d += 1) {
        const t = norm(e.textContent);
        if (t.length > 400) break;
        hit = matchIn(t, prefer);
        if (hit) return { el: e, screen: hit.screen, text: hit.text };
      }
      if (/^[\d\s.:,\-\u2013\u2014\u00b7/%]+$/.test(raw)) return null;
      return { el: node.parentElement, screen: prefer, text: raw };
    }

    function applyEdits() {
      if (!doc || !doc.body) return;
      const byOrig = {};
      Object.values(live.current.edits).forEach((e) => { if (!hasHole(e.original)) byOrig[norm(e.original)] = e; });
      const walker = doc.createTreeWalker(doc.body, 4);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((n) => {
        const parent = n.parentElement;
        if (!parent || ['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION'].includes(parent.tagName)) return;
        const orig = n.__orig !== undefined ? n.__orig : n.nodeValue;
        const e = byOrig[norm(orig)];
        if (e) {
          if (n.__orig === undefined) n.__orig = n.nodeValue;
          if (e.action === 'remove') { parent.style.opacity = '0.35'; parent.style.textDecoration = 'line-through'; parent.__removed = true; n.nodeValue = n.__orig; } else if (e.new_text && n.nodeValue !== e.new_text) { n.nodeValue = e.new_text; }
        } else if (n.__orig !== undefined) {
          n.nodeValue = n.__orig; delete n.__orig;
          if (parent.__removed) { parent.style.opacity = ''; parent.style.textDecoration = ''; parent.__removed = false; }
        }
      });
    }

    function schedule() { clearTimeout(timer); timer = setTimeout(applyEdits, 120); }

    function onClick(ev) {
      if (live.current.mode !== 'edit') return;
      ev.preventDefault();
      ev.stopPropagation();
      const hit = resolve(ev);
      if (hit) live.current.onPick(hit.screen, hit.text);
    }
    function onOver(ev) {
      if (live.current.mode !== 'edit') return;
      const hit = resolve(ev);
      if (hovered && hovered !== (hit && hit.el)) { hovered.style.outline = ''; hovered = null; }
      if (hit) { hovered = hit.el; hit.el.style.outline = '2px dashed #FFD60A'; }
    }

    function attach() {
      try {
        doc = frame.contentDocument;
        if (!doc || !doc.body) return;
        live.current.onRoute(frame.contentWindow.location.pathname);
        doc.addEventListener('click', onClick, true);
        doc.addEventListener('mouseover', onOver, true);
        obs = new MutationObserver(schedule);
        obs.observe(doc.body, { childList: true, subtree: true, characterData: true });
        applyEdits();
        let lastPath = frame.contentWindow.location.pathname;
        poll = setInterval(() => {
          try {
            const p = frame.contentWindow.location.pathname;
            if (p !== lastPath) { lastPath = p; live.current.onRoute(p); }
          } catch (e) { /* ignore */ }
        }, 600);
      } catch (e) { /* frame not readable */ }
    }

    frame.addEventListener('load', attach);
    if (frame.contentDocument && frame.contentDocument.readyState === 'complete') attach();
    return () => {
      frame.removeEventListener('load', attach);
      clearTimeout(timer);
      clearInterval(poll);
      if (obs) obs.disconnect();
      if (doc) { doc.removeEventListener('click', onClick, true); doc.removeEventListener('mouseover', onOver, true); }
    };
  }, [src]);

  useEffect(() => {
    const frame = ref.current;
    try {
      const doc = frame && frame.contentDocument;
      if (!doc || !doc.body) return;
      const walker = doc.createTreeWalker(doc.body, 4);
      const byOrig = {};
      Object.values(edits).forEach((e) => { if (!hasHole(e.original)) byOrig[norm(e.original)] = e; });
      while (walker.nextNode()) {
        const n = walker.currentNode;
        const orig = n.__orig !== undefined ? n.__orig : n.nodeValue;
        const e = byOrig[norm(orig)];
        if (e && e.action !== 'remove' && e.new_text) { if (n.__orig === undefined) n.__orig = n.nodeValue; n.nodeValue = e.new_text; }
        else if (n.__orig !== undefined && !e) { n.nodeValue = n.__orig; delete n.__orig; if (n.parentElement && n.parentElement.__removed) { n.parentElement.style.opacity = ''; n.parentElement.style.textDecoration = ''; n.parentElement.__removed = false; } }
        else if (e && e.action === 'remove' && n.parentElement) { if (n.__orig === undefined) n.__orig = n.nodeValue; n.parentElement.style.opacity = '0.35'; n.parentElement.style.textDecoration = 'line-through'; n.parentElement.__removed = true; }
      }
    } catch (e) { /* frame not readable */ }
  }, [edits]);

  return (
    <div style={{ border: `1px solid ${colors.edge}`, borderRadius: 22, padding: 8, backgroundColor: '#0b0b0b' }}>
      <iframe ref={ref} src={src} title="Real app screen" style={{ display: 'block', width: '100%', height: 720, border: 'none', borderRadius: 16, backgroundColor: colors.black }} />
    </div>
  );
}
