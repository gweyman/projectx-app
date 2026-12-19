// Minimal in-memory Supabase query-builder fake (enough for sessionReport.js)
export function makeDb(tables, userId) {
  const q = (table) => {
    const st = { op: 'select', filters: [], order: null, limit: null, patch: null, row: null, wantRows: false };
    const run = () => {
      let rows = tables[table];
      const match = (r) => st.filters.every(([k, f, v]) => f === 'eq' ? r[k] === v : f === 'lt' ? r[k] < v : f === 'gte' ? r[k] >= v : f === 'gt' ? r[k] > v : f === 'lte' ? r[k] <= v : f === 'is' ? (r[k] ?? null) === v : f === 'in' ? v.includes(r[k]) : true);
      if (st.op === 'insert') { const arr = Array.isArray(st.row) ? st.row : [st.row]; arr.forEach((r) => rows.push({ id: 'id' + Math.random().toString(36).slice(2), ...r })); return { data: null, error: null }; }
      let hit = rows.filter(match);
      if (st.op === 'update') { hit.forEach((r) => Object.assign(r, st.patch)); return { data: st.wantRows ? hit.map((r) => ({ id: r.id })) : null, error: null }; }
      if (st.op === 'delete') { tables[table] = rows.filter((r) => !match(r)); return { data: null, error: null }; }
      if (st.order) hit = [...hit].sort((a, b) => (a[st.order[0]] - b[st.order[0]]) * (st.order[1] ? 1 : -1));
      if (st.limit) hit = hit.slice(0, st.limit);
      return { data: hit.map((r) => ({ ...r })), error: null };
    };
    const b = {
      select() { if (st.op === 'update') st.wantRows = true; return b; },
      update(p) { st.op = 'update'; st.patch = p; return b; },
      insert(r) { st.op = 'insert'; st.row = r; return b; },
      delete() { st.op = 'delete'; return b; },
      eq(k, v) { st.filters.push([k, 'eq', v]); return b; },
      lt(k, v) { st.filters.push([k, 'lt', v]); return b; },
      gte(k, v) { st.filters.push([k, 'gte', v]); return b; },
      gt(k, v) { st.filters.push([k, 'gt', v]); return b; },
      lte(k, v) { st.filters.push([k, 'lte', v]); return b; },
      is(k, v) { st.filters.push([k, 'is', v]); return b; },
      in(k, v) { st.filters.push([k, 'in', v]); return b; },
      order(k, o) { st.order = [k, o?.ascending !== false]; return b; },
      limit(n) { st.limit = n; return b; },
      maybeSingle() { const r = run(); return Promise.resolve({ data: r.data?.[0] ?? null, error: r.error }); },
      single() { const r = run(); return Promise.resolve({ data: r.data?.[0] ?? null, error: r.error }); },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    return b;
  };
  return { from: q };
}
