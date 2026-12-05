/* =====================================================================
   Shared storage for Meet People.
   - In the Claude artifact: the artifact's database (claude.use("db")), shared live
     between everyone the artifact is shared with, on any device.
   - On GitHub Pages (or any host) with window.DDF_CONFIG.supabaseUrl/Key set: a Supabase table
     (public.ddf_docs, see supabase/ddf_docs.sql), polled every few seconds.
   - Otherwise: this browser's localStorage.
   pack.js and staff.js read synchronously from an in-memory cache and write through put().
   ===================================================================== */
window.DDStore = (() => {
  const LSG = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const LSS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  // kind: map = object keyed by an id; list = array of objects with .id; single = one object
  const SPEC = {
    profiles: {col: 'people', kind: 'map', ls: 'ddf.pack.profiles'},
    links: {col: 'links', kind: 'map', ls: 'ddf.pack.links'},
    blocks: {col: 'blocks', kind: 'list', ls: 'ddf.pack.blocks'},
    reports: {col: 'reports', kind: 'list', ls: 'ddf.pack.reports'},
    meetups: {col: 'meetups', kind: 'list', ls: 'ddf.pack.meetups'},
    dogs: {col: 'staffdogs', kind: 'map', ls: 'ddf.staff.dogs'},
    settings: {col: 'config', kind: 'single', ls: 'ddf.staff.settings'},
    meta: {col: 'meta', kind: 'map', ls: 'ddf.pack.meta'},
  };
  const empty = k => SPEC[k].kind === 'list' ? [] : {};
  const docId = s => String(s).replace(/[^A-Za-z0-9_\-~:@+]/g, c => '_' + c.charCodeAt(0).toString(16));
  const clone = x => x == null ? x : JSON.parse(JSON.stringify(x));
  const stable = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => (o[key] = v[key], o), {}) : v);
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');

  let mode = 'starting';         // starting | db (artifact database) | supa (Supabase) | local
  const CFG = window.DDF_CONFIG || {};
  let db = null, canWrite = null, status = 'starting', slowTimer = null;
  const cache = {}, loaded = {}, chains = {}, listeners = new Set();
  Object.keys(SPEC).forEach(k => { cache[k] = new Map(); });
  const emit = why => listeners.forEach(f => { try { f(why); } catch (e) { console.error(e); } });

  function get(k) {
    const s = SPEC[k];
    if (mode !== 'db' && mode !== 'supa') return LSG(s.ls, empty(k));
    const m = cache[k];
    if (s.kind === 'list') return [...m.values()].map(clone);
    if (s.kind === 'single') return clone(m.get('main')) || {};
    const o = {};
    m.forEach(v => { const c = clone(v); const key = c._k; delete c._k; o[key] = c; });
    return o;
  }
  function put(k, v) {
    const s = SPEC[k];
    if (mode !== 'db' && mode !== 'supa') { LSS(s.ls, v); emit('local'); return; }
    const next = new Map();
    if (s.kind === 'list') v.forEach(x => { if (!x.id) x.id = rid(); next.set(docId(x.id), clone(x)); });
    else if (s.kind === 'single') next.set('main', clone(v));
    else Object.entries(v).forEach(([key, x]) => next.set(docId(key), Object.assign(clone(x), {_k: key})));
    const cur = cache[k];
    for (const [id, x] of next) if (!cur.has(id) || stable(cur.get(id)) !== stable(x)) write(`${s.col}/${id}`, x);
    for (const id of cur.keys()) if (!next.has(id)) write(`${s.col}/${id}`, null);
    cache[k] = next;
    emit('put');
  }
  // One write at a time per document.
  function write(path, data) {
    const go = () => mode === 'supa' ? supa.write(path, data) : data ? db.doc(path).set(data) : db.doc(path).delete();
    chains[path] = (chains[path] || Promise.resolve()).then(go)
      .catch(e => {
        if (e && e.code === 'unavailable') return new Promise(r => setTimeout(r, 500 + Math.random() * 1000)).then(go).catch(fail);
        fail(e);
      });
  }
  // Supabase REST: one table, (col, id) -> data. Polled; fine for a demo with a few hundred rows.
  const supa = {
    h(extra) { return Object.assign({apikey: CFG.supabaseKey, 'Content-Type': 'application/json'}, extra || {}); },
    async write(path, data) {
      const [col, id] = path.split('/');
      const r = data
        ? await fetch(`${CFG.supabaseUrl}/rest/v1/ddf_docs?on_conflict=col,id`, {method: 'POST', headers: this.h({Prefer: 'resolution=merge-duplicates,return=minimal'}), body: JSON.stringify({col, id, data, updated_at: new Date().toISOString()})})
        : await fetch(`${CFG.supabaseUrl}/rest/v1/ddf_docs?col=eq.${encodeURIComponent(col)}&id=eq.${encodeURIComponent(id)}`, {method: 'DELETE', headers: this.h()});
      if (!r.ok) throw {code: r.status >= 500 ? 'unavailable' : r.status === 401 || r.status === 403 ? 'invalid_argument' : 'error', message: await r.text()};
    },
    async pull() {
      const r = await fetch(`${CFG.supabaseUrl}/rest/v1/ddf_docs?select=col,id,data&limit=5000`, {headers: this.h()});
      if (!r.ok) throw new Error(r.status);
      const rows = await r.json(), by = {};
      Object.keys(SPEC).forEach(k => by[SPEC[k].col] = new Map());
      rows.forEach(x => by[x.col] && by[x.col].set(x.id, x.data));
      let changed = false;
      Object.entries(SPEC).forEach(([k, s]) => {
        const m = by[s.col];
        const same = m.size === cache[k].size && [...m].every(([id, d]) => cache[k].has(id) && stable(cache[k].get(id)) === stable(d));
        // Skip documents this page is still writing, so a slow poll doesn't undo a fresh change.
        if (!same) { for (const id of cache[k].keys()) if (pendingPath(`${s.col}/${id}`)) m.set(id, cache[k].get(id)); cache[k] = m; changed = true; }
        loaded[k] = true;
      });
      return changed;
    },
  };
  const inflight = new Map();
  const pendingPath = p => (inflight.get(p) || 0) > 0;
  const _write = write;
  write = (path, data) => { inflight.set(path, (inflight.get(path) || 0) + 1); _write(path, data); chains[path].finally(() => inflight.set(path, inflight.get(path) - 1)); };
  function fail(e) {
    console.warn('db write failed', e);
    if (e && e.code === 'invalid_argument') canWrite = false;
    status = e && e.code === 'quota_exceeded' ? 'full' : canWrite === false ? 'readonly' : 'error';
    emit('error');
  }

  async function start() {
    // Wait briefly for the artifact runtime; without it we are on a plain web page.
    for (let i = 0; i < 20 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 100));
    if (window.claude && window.claude.use) { try { db = await window.claude.use('db'); } catch (e) { db = null; } }
    if (!db && CFG.supabaseUrl && CFG.supabaseKey) {
      mode = 'supa'; status = 'loading'; emit('mode');
      const poll = async first => {
        try { const ch = await supa.pull(); if (status !== 'live' && status !== 'error') status = 'live'; if (ch || first) emit('remote'); }
        catch (e) { if (first) { mode = 'local'; status = 'local'; emit('mode'); return; } status = 'slow'; emit('status'); }
        setTimeout(() => poll(false), document.hidden ? 15000 : 2500);
      };
      await poll(true);
      return;
    }
    if (!db) { mode = 'local'; status = 'local'; emit('mode'); return; }
    mode = 'db'; status = 'loading'; emit('mode');
    try { const u = await window.claude.use('user'); if (u && u.can) canWrite = await u.can('data.write'); } catch (e) {}
    if (canWrite === false) status = 'readonly';
    slowTimer = setTimeout(() => { if (status === 'loading') { status = 'slow'; emit('status'); } }, 10000);
    Object.entries(SPEC).forEach(([k, s]) => {
      db.collection(s.col).onSnapshot(snap => {
        const m = new Map();
        snap.docs.forEach(d => m.set(d.id, d.data()));
        cache[k] = m;
        if (!snap.metadata.fromCache) loaded[k] = true;
        if (Object.keys(SPEC).every(x => loaded[x]) && (status === 'loading' || status === 'slow')) { status = canWrite === false ? 'readonly' : 'live'; clearTimeout(slowTimer); }
        emit('remote');
      }, e => { console.warn('db listen failed', e); status = 'error'; emit('error'); });
    });
  }
  const ready = start();

  return {
    get, put, ready, onChange: f => listeners.add(f),
    get mode() { return mode; }, get status() { return status; }, get canWrite() { return canWrite; },
    get loadedAll() { return (mode !== 'db' && mode !== 'supa') || Object.keys(SPEC).every(x => loaded[x]); },
    statusText() {
      return {starting: 'Connecting…', local: 'Demo data is stored in this browser only.', loading: 'Loading shared data…',
        slow: 'Shared data can\'t be reached yet. Changes may not reach other phones.', live: 'Live: profiles, connections and meetups are shared across phones.',
        readonly: 'You can look around, but you can\'t save. Ask the page owner to share it with you as a Contributor.',
        full: 'The shared database is full.', error: 'Couldn\'t save to shared data. Try again in a moment.'}[status] || '';
    },
  };
})();
