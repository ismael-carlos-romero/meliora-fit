// Runtime simulado de claude.use para pruebas locales: db con privacidad por usuario en data/users/<id>/.
(function(){
  const qs = new URLSearchParams(location.search);
  const uid = qs.get('uid') || 'u-ana';
  const admin = qs.get('admin') === '1';
  const KEY = 'mockdb';
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const save = s => localStorage.setItem(KEY, JSON.stringify(s));
  const listeners = new Set();
  const notify = () => listeners.forEach(f => f());
  window.addEventListener('storage', e => { if (e.key === KEY) notify(); });
  const priv = p => { const m = p.match(/^data\/users\/([^/]+)\//); return m && m[1] !== uid; };
  const err = code => Object.assign(new Error(code), { code });
  const snapDoc = (path, store) => { const v = priv(path) ? undefined : store[path]; return { id: path.split('/').pop(), exists: v !== undefined, data: () => v && JSON.parse(JSON.stringify(v)), metadata: { fromCache: false, hasPendingWrites: false } }; };
  const canWriteShared = admin;
  function docRef(path){
    return { path, id: path.split('/').pop(),
      get: async () => snapDoc(path, load()),
      set: async d => { if (priv(path)) throw err('invalid_argument'); if (!path.startsWith('data/users/') && !canWriteShared) throw err('invalid_argument'); const s = load(); s[path] = JSON.parse(JSON.stringify(d)); save(s); window.__writes = (window.__writes||0)+1; setTimeout(notify); },
      update: async d => { if (priv(path)) throw err('invalid_argument'); const s = load(); if (!s[path]) throw err('invalid_argument'); const merge = (a,b) => { for (const k in b) { if (b[k] && typeof b[k]==='object' && !Array.isArray(b[k]) && a[k] && typeof a[k]==='object') merge(a[k], b[k]); else a[k]=b[k]; } }; merge(s[path], JSON.parse(JSON.stringify(d))); save(s); setTimeout(notify); },
      delete: async () => { if (priv(path)) throw err('invalid_argument'); const s = load(); delete s[path]; save(s); setTimeout(notify); },
      onSnapshot(next){ const f = () => next(snapDoc(path, load())); listeners.add(f); setTimeout(f, 5); return () => listeners.delete(f); },
      collection: p => colRef(path + '/' + p) };
  }
  function colRef(path){
    const q = () => { const s = load(); const docs = Object.keys(s).filter(k => k.startsWith(path + '/') && k.split('/').length === path.split('/').length + 1 && !priv(k)).sort().map(k => snapDoc(k, s)); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false } }; };
    return { path, doc: id => docRef(path + '/' + (id || Math.random().toString(36).slice(2))), get: async () => q(), onSnapshot(next){ const f = () => next(q()); listeners.add(f); setTimeout(f, 5); return () => listeners.delete(f); }, where(){ return this; }, orderBy(){ return this; }, limit(){ return this; } };
  }
  const db = { doc: docRef, collection: colRef };
  const user = { id: async () => uid, me: async () => ({ id: uid, name: uid === 'u-ana' ? 'Ana' : 'Beto', email: uid + '@example.com' }), canEdit: async () => admin, isOwner: async () => admin, can: async () => admin };
  const mcp = { callTool: async (server, tool, input) => { const api = await (await fetch('/test/fixture-api.json')).json(); if (input.fields && input.fields.length === 1) return { payload: { content: { sheets: api.content.sheets.map(s => ({ properties: s.properties })) } } }; return { payload: api }; } };
  const assets = admin ? { upload: async f => ({ id: 'img-' + f.name, url: '/_blob/img-' + f.name }) } : null;
  window.claude = { use: async n => ({ db, user, mcp, assets })[n] ?? null };
})();
