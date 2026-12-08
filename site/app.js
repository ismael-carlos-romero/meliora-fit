/* Meliora Fit · aplicación. Datos: catálogo compartido en catalog/*, datos personales en data/users/<id>/ (privados por usuario). */
{
'use strict';
const I = window.MelioraImporter, M = window.MelioraMuscles, HY = window.MelioraHybrid || { exercises: {}, templates: [] };
/* Catálogo base incluido (Biblioteca, Plantillas por objetivo, Planilla de Entrenamiento, YOGA). La base de datos lo pisa campo a campo. */
const SEED = window.MelioraSeed || { exercises: {}, templates: [] };
const filled = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)));
const BASE = (() => { const b = {}; for (const id of new Set([...Object.keys(SEED.exercises), ...Object.keys(HY.exercises)])) { const s = SEED.exercises[id], h = HY.exercises[id]; b[id] = s && h ? Object.assign({}, s, filled(h)) : s || h; } return b; })();
const SHEET_ID = '1sMYXmSGY8WVKQ_Fa5z4DWCGBnjYWy_YKouFMZrLoc5o';
const SHEETS_SERVER = 'Google Sheets';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const nowIso = () => new Date().toISOString();
const PH = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#24282c"/><g fill="#ff5a1f"><rect x="14" y="38" width="8" height="20" rx="3"/><rect x="22" y="32" width="9" height="32" rx="3"/><rect x="31" y="45" width="34" height="6" rx="3"/><rect x="65" y="32" width="9" height="32" rx="3"/><rect x="74" y="38" width="8" height="20" rx="3"/></g></svg>');
const GOALS = { hipertrofia: 'Ganar masa muscular (hipertrofia)', grasa: 'Descenso de grasa corporal', fuerza: 'Fuerza', resistencia: 'Resistencia en circuito', acondicionamiento: 'Acondicionamiento general', movilidad: 'Movilidad, yoga y recuperación' };
const GOAL_HINT = { hipertrofia: 'Series por bloques con carga y repeticiones medias a altas.', grasa: 'Acondicionamiento full body y circuitos con poco descanso.', fuerza: 'Pocas repeticiones con carga alta y pausas amplias.', resistencia: 'Circuitos AMRAP y trabajo continuo.', acondicionamiento: 'Un poco de todo para moverte mejor.', movilidad: 'Posturas, movilidad articular y descanso activo.' };
const tplGoal = t => t.fixedGoal ? t.fixedGoal : t.format === 'amrap' ? (I.goalTypeOf(t.name) === 'acondicionamiento' ? (t.goalType || 'resistencia') : I.goalTypeOf(t.name)) : I.goalTypeOf(t.objective || t.name);
const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return iso; } };
const fmtTime = iso => { try { return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
const fmtDur = sec => { sec = Math.max(0, Math.round(sec || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
const isDesk = () => matchMedia('(min-width:1000px)').matches;

const ACT_EXTRA = {};
const S = {
  db: null, user: null, uid: null, me: null, canEdit: false, readOnly: false,
  catalog: { exercises: {}, templates: [], report: null, importedAt: null }, overrides: {}, adminDocExists: false,
  profile: null, routines: [], sessions: [], activePtr: null, loadedUser: false, catLoaded: false,
  view: 'inicio', draft: null, dirty: false, target: null, filters: { q: '', musc: '', zone: '', pat: '', eq: '' }, libLimit: 40,
  mapSel: null, run: null, step: 0, hist: { mode: 'list', id: null, cmp: '' }, adm: { parsed: null, q: '', f: 'pend', msg: '' }
};

/* ---------- Catálogo ---------- */
function exById(id, fallback) {
  const cat = S.catalog.exercises[id], hy = BASE[id]; const ov = S.overrides[id];
  const base = hy && cat ? Object.assign({}, hy, filled(cat)) : cat || hy;
  if (!base && !ov) return { id, name: fallback || 'Ejercicio', muscles: [], secondary: [], equipment: [], tags: [], pending: true, missing: true };
  const e = Object.assign({ id, muscles: [], secondary: [], equipment: [], tags: [] }, base || { name: fallback }, ov || {});
  e.pending = !(e.muscles && e.muscles.length);
  return e;
}
const allEx = () => Object.keys(Object.assign({}, BASE, S.catalog.exercises, S.overrides)).map(id => exById(id)).filter(e => !e.missing && e.name);
const imgOf = e => e && e.image ? '/_blob/' + encodeURIComponent(e.image) : e && e.img ? e.img : PH;
const allTpls = () => { const db = S.catalog.templates || []; const ids = new Set(db.map(t => t.id)); return HY.templates.concat(SEED.templates.filter(t => !ids.has(t.id)), db); };
const videoHtml = e => /^https:\/\//i.test((e && e.video) || '') ? `<a class="vlink" href="${esc(e.video)}" target="_blank" rel="noopener">Ver video</a>` : '<span class="vpend">Video pendiente</span>';
const eqText = e => (e.equipment || []).join(' / ') || 'Sin equipo registrado';

/* ---------- Base de datos ---------- */
const userCol = () => S.db.collection('data/users/' + S.uid);
const chains = {};
function write(ref, data, mode) {
  const k = ref.path;
  const p = (chains[k] || Promise.resolve()).then(() => mode === 'update' ? ref.update(data) : mode === 'delete' ? ref.delete() : ref.set(data));
  chains[k] = p.catch(() => { });
  return p.catch(err => { writeErr(err); throw err; });
}
function writeErr(err) {
  const c = err && err.code;
  if (c === 'invalid_argument') { S.readOnly = true; toast('No se pudo guardar. Tu acceso es de solo lectura: pedí acceso de Colaborador.', 6000); }
  else if (c === 'quota_exceeded') toast('La base de datos llegó a su límite. Borrá sesiones antiguas o avisá al administrador.', 6000);
  else toast('No se pudo guardar ahora. Reintentá en unos segundos.', 4000);
}

let toastT;
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

function ask(title, text, ok = 'Confirmar', cancel = 'Cancelar') {
  return new Promise(res => {
    openSheet(`<div class="shead"><h3>${esc(title)}</h3></div><p>${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-x="no">${esc(cancel)}</button><button class="btn go" data-x="yes">${esc(ok)}</button></div>`);
    $('#sheet').onclick = e => { const b = e.target.closest('[data-x]'); if (!b && e.target !== $('#sheet')) return; closeSheet(); res(b && b.dataset.x === 'yes'); };
  });
}
function openSheet(html) { const s = $('#sheet'); s.innerHTML = `<div class="in" role="dialog" aria-modal="true">${html}</div>`; s.hidden = false; s.onclick = e => { if (e.target === s) closeSheet(); }; const f = s.querySelector('input,button,select'); f && f.focus(); }
function closeSheet() { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; s.onclick = null; }

/* ---------- Arranque ---------- */
async function boot() {
  const cl = window.claude;
  if (!cl || !cl.use) return renderNoDb();
  const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]);
  S.db = db; S.user = user;
  if (!db || !user) return renderNoDb();
  try { S.uid = await user.id(); } catch (e) { S.uid = null; }
  if (!S.uid) return renderNoDb();
  try { S.me = await user.me(); } catch (e) { }
  try { S.canEdit = !!(await user.canEdit()); } catch (e) { }
  $('#tab-admin').hidden = !S.canEdit;
  subscribe();
  window.addEventListener('hashchange', route);
  route();
  setInterval(tick, 250);
}
function renderNoDb() {
  $('#main').innerHTML = `<section class="hero"><div class="band"><h1>Meliora Fit</h1><p>Para crear tu cuenta y guardar tus rutinas, abrí esta página con tu sesión de Claude iniciada. Tu correo de Claude es tu cuenta en Meliora Fit.</p></div></section>`;
}
function subscribe() {
  const slow = setTimeout(() => { if (!S.loadedUser) { const m = $('#main .loading'); if (m) m.innerHTML = '<p>No se pudo conectar con la base de datos todavía. Revisá tu conexión; la página sigue intentando.</p>'; } }, 10000);
  const err = e => { if (e && e.code === 'revoked') toast('Se perdió la conexión con la base de datos.', 5000); };
  S.db.doc('catalog/sheet').onSnapshot(s => { const d = s.data() || {}; S.catalog.exercises = d.exercises || {}; S.catalog.report = d.report || null; S.catalog.importedAt = d.importedAt || null; S.catLoaded = true; onData('catalog'); }, err);
  S.db.doc('catalog/templates').onSnapshot(s => { S.catalog.templates = (s.data() || {}).templates || []; onData('catalog'); }, err);
  S.db.doc('catalog/admin').onSnapshot(s => { S.adminDocExists = s.exists; S.overrides = (s.data() || {}).overrides || {}; onData('catalog'); }, err);
  userCol().onSnapshot(snap => {
    const docs = snap.docs.map(d => Object.assign({ _id: d.id }, d.data()));
    S.profile = docs.find(d => d._id === 'profile') || null;
    S.routines = docs.filter(d => d.kind === 'routine').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    S.sessions = docs.filter(d => d.kind === 'session');
    S.activePtr = docs.find(d => d._id === 'active') || null;
    S.agenda = docs.find(d => d._id === 'agenda') || null; S.clocks = docs.find(d => d._id === 'clocks') || S.clocks || null;
    if (!snap.metadata.fromCache) { S.loadedUser = true; clearTimeout(slow); }
    onData('user');
  }, err);
}
function onData(kind) {
  const who = $('#who'); who.textContent = (S.profile && S.profile.name) || (S.me && S.me.name) || '';
  if (S.view === 'armar' && S.draft) { if (kind === 'catalog') { renderLib(); renderBlocks(); renderMap(); } return; }
  if (S.view === 'entrenar' && S.run) return;
  if (S.view === 'admin' && kind === 'user') return;
  if (S.view === 'reloj' && $('#clk')) return;
  render();
}
function route() {
  const h = (location.hash || '#inicio').slice(1);
  S.view = ['inicio', 'biblioteca', 'armar', 'entrenar', 'historial', 'admin', 'agenda', 'reloj', 'metodos'].includes(h) ? h : 'inicio';
  if (S.view === 'admin' && !S.canEdit) S.view = 'inicio';
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === S.view));
  closeSheet();
  render();
  window.scrollTo(0, 0);
}
function render() {
  const main = $('#main');
  if (!S.loadedUser) { main.innerHTML = '<section class="band loading"><p>Cargando tus datos…</p></section>'; return; }
  if (!S.profile) return viewOnboarding(main);
  ({ inicio: viewHome, biblioteca: viewLibrary, armar: viewBuilder, entrenar: viewTrain, historial: viewHistory, admin: viewAdmin, agenda: viewAgenda, reloj: viewClock, metodos: viewMethods }[S.view] || viewHome)(main);
}

/* ---------- Registro (perfil) ---------- */
const EXPLAIN = `En cada rutina, Meliora Fit elige de 2 a 4 indicadores que podés repetir igual: por ejemplo, la carga que movés para las mismas repeticiones, las vueltas que completás en el mismo tiempo o una medición de movilidad tomada siempre de la misma forma. Tu primera sesión completa es el punto de partida. Cada sesión terminada suma una vez a la barra de 0/12 y, al llegar a la 12, comparamos el inicio con tu último registro. No prometemos kilos ni porcentajes: te mostramos lo que vos registraste.`;
function viewOnboarding(main) {
  const acct = (S.me && (S.me.email || S.me.name)) || 'tu cuenta de Claude';
  main.innerHTML = `<section class="hero"><div class="band"><h1>Creá tu cuenta en Meliora Fit</h1><p>Entrás con tu correo de Claude (${esc(acct)}). Tus rutinas, sesiones y métricas quedan guardadas solo para vos y las ves desde cualquier dispositivo.</p></div></section>
  <section class="band" style="max-width:720px">
    ${S.readOnly ? '<p class="notice">Tu acceso a esta página es de solo lectura. Pedile a quien la comparte que te invite como Colaborador para poder guardar tus datos.</p>' : ''}
    <form id="onb" class="card" style="display:grid;gap:12px">
      <fieldset class="goals"><legend><h3 style="margin:0">1. ¿Cuál es tu objetivo principal?</h3><span class="small mute">Te recomendamos rutinas según lo que elijas. Lo podés cambiar cuando quieras.</span></legend>
      ${Object.entries(GOALS).map(([k, v], i) => `<label class="goal"><input type="radio" name="goal" value="${k}" ${i === 0 ? 'checked' : ''}><span><b>${esc(v)}</b><span class="small mute">${esc(GOAL_HINT[k])}</span></span></label>`).join('')}</fieldset>
      <label><h3 style="margin:0 0 4px">2. ¿Cómo querés que te llamemos?</h3><input id="onb-name" required maxlength="40" autocomplete="nickname" value="${esc((S.me && S.me.name) || '')}"></label>
      <div><h3>Qué va a medir Meliora Fit</h3><p>${esc(EXPLAIN)}</p><p class="small mute">Meliora Fit no mide tu porcentaje de grasa ni tu masa muscular: sigue lo que podés repetir y registrar en cada entrenamiento.</p></div>
      <button class="btn go" type="submit">Crear mi cuenta</button>
    </form></section>`;
  $('#onb').onsubmit = async e => {
    e.preventDefault();
    const name = $('#onb-name').value.trim() || 'Atleta';
    try { await write(userCol().doc('profile'), { kind: 'profile', name, goal: ($('#onb input[name=goal]:checked') || {}).value || 'acondicionamiento', createdAt: nowIso() }); toast('¡Cuenta creada!'); }
    catch (err) { render(); }
  };
}

/* ---------- Inicio ---------- */
const closed = new Set();
function activeSession() { if (!S.activePtr || closed.has(S.activePtr.sessionId)) return null; return S.sessions.find(s => s._id === S.activePtr.sessionId && s.status === 'active') || null; }
function viewHome(main) {
  const act = activeSession();
  const tpls = allTpls(); const goal = S.profile.goal || 'acondicionamiento';
  const rec = tpls.filter(t => tplGoal(t) === goal), rest = tpls.filter(t => tplGoal(t) !== goal);
  const tk = todayKey(); const today = agendaItems().filter(it => it.date === tk).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const doneToday = (doneByDay()[tk] || []);
  main.innerHTML = `<section class="hero"><div class="band">
    <h1>Hola, ${esc(S.profile.name)}</h1>
    <p>Armá tu rutina, entrená con el celular en la mano y seguí tu avance sesión a sesión.</p>
    <label style="color:#c9cdd1;max-width:420px;margin-bottom:12px">Tu objetivo<select id="goalsel" style="background:#24282c;color:var(--chalk);border-color:#3a3f44">${Object.entries(GOALS).map(([k, v]) => `<option value="${k}" ${goal === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
    <div class="row"><button class="btn go" data-act="new-draft">Armar desde cero</button><a class="btn ghost" style="color:var(--chalk);border-color:#3a3f44" href="#agenda">Agenda</a><a class="btn ghost" style="color:var(--chalk);border-color:#3a3f44" href="#reloj">Relojes</a></div>
  </div></section>
  <section class="band">
    ${act ? `<div class="notice row"><div class="grow"><b>Tenés una sesión sin terminar:</b> ${esc(act.routineName)}, iniciada ${esc(fmtDate(act.startedAt))} a las ${esc(fmtTime(act.startedAt))}.</div><button class="btn go" data-act="resume">Retomar sesión</button><button class="btn" data-act="discard">Descartar</button></div>` : ''}
    <div class="section-h"><h2>Hoy</h2><a class="small" href="#agenda">Ver agenda</a></div>
    ${today.length ? `<div class="cards">${today.map(it => `<article class="card"><b>${esc(it.time || 'Hoy')} · ${esc(itemTitle(it))}</b>${it.note ? `<p class="small mute">${esc(it.note)}</p>` : ''}<div class="row" style="margin-top:8px">${itemBtns(it, doneToday, '')}</div></article>`).join('')}</div>` : '<p class="empty">No hay nada planificado para hoy. Podés organizar tu semana en la <a href="#agenda">agenda</a>.</p>'}
    ${goal === 'grasa' ? `<div class="section-h"><h2>Tu sistema para descenso de grasa</h2><a class="small" href="#metodos">Ver todo</a></div>
    <div class="card flhome"><p>Métodos de tu planilla para usar <b>durante</b> el entrenamiento (circuitos, block training, intermitente, ciclo partido) y intervalados <b>post entrenamiento</b> (Gibala, Wingate, Tabata y más), con un plan de 6 meses que podés cargar en la agenda.</p>
      <div class="chips" style="margin:8px 0">${FL.POST.slice(0, 5).map(m => `<button class="btn sm" data-act="fl-clock" data-id="${m.id}">${esc(m.name)} ${esc(m.detail)}</button>`).join('')}</div>
      <a class="btn go" href="#metodos">Métodos y plan de 6 meses</a></div>` : ''}
    <div class="section-h"><h2>Mis rutinas</h2><button class="btn sm" data-act="new-draft">Nueva rutina</button></div>
    ${S.routines.length ? `<div class="cards">${S.routines.map(routineCard).join('')}</div>` : '<p class="empty">Todavía no guardaste rutinas. Empezá desde cero o duplicá una plantilla por objetivo.</p>'}
    <div class="section-h"><h2>Recomendadas para ${esc(GOALS[goal].split(' (')[0].toLowerCase())}</h2><span class="small mute">Duplicá una y ajustala a tu gusto</span></div>
    ${!tpls.length ? `<p class="empty">El catálogo todavía no se importó desde la planilla.${S.canEdit ? ' <a href="#admin">Importalo desde Catálogo</a>.' : ''}</p>` : rec.length ? `<div class="cards">${rec.map(tplCard).join('')}</div>` : '<p class="empty">La planilla todavía no tiene plantillas para este objetivo. Podés armar una desde cero o usar otra de abajo.</p>'}
    ${rest.length ? `<div class="section-h"><h2>Otras plantillas</h2></div><div class="cards">${rest.map(tplCard).join('')}</div>` : ''}
  </section>`;
  const g = $('#goalsel'); if (g) g.onchange = async e => { const p = Object.assign({}, S.profile, { goal: e.target.value }); delete p._id; try { await write(userCol().doc('profile'), p); S.profile.goal = e.target.value; render(); toast('Objetivo actualizado'); } catch (err) { } };
}
function routineCard(r) {
  const done = sessionsFor(r).length; const last = S.sessions.filter(s => s.routineId === r.id && s.status === 'done').sort((a, b) => (b.endedAt || '').localeCompare(a.endedAt || ''))[0];
  return `<article class="card"><h3>${esc(r.name)}</h3><div class="chips"><span class="chip sig">${esc(GOALS[r.goalType] || 'General')}</span><span class="chip">Versión ${r.version || 1}</span><span class="chip">${r.blocks.length} bloques</span></div>
    <div class="prog" style="margin:10px 0 4px"><span>${Math.min(done, 12)}/12</span><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="12" aria-valuenow="${Math.min(done, 12)}"><i style="width:${Math.min(done, 12) / 12 * 100}%"></i></div></div>
    <p class="small mute">${last ? 'Última sesión: ' + esc(fmtDate(last.endedAt)) : 'Sin sesiones todavía'}</p>
    <div class="row"><button class="btn go" data-act="start" data-id="${esc(r.id)}">Comenzar sesión</button><button class="btn" data-act="edit" data-id="${esc(r.id)}">Abrir</button></div></article>`;
}
function tplCard(t) {
  const n = t.blocks.reduce((a, b) => a + b.items.length, 0);
  return `<article class="card"><h3>${esc(t.name)}</h3><div class="chips"><span class="chip sig">${esc(GOALS[tplGoal(t)].split(' (')[0])}</span><span class="chip">${t.format === 'amrap' ? 'Circuito AMRAP' : t.format === 'hibrido' ? 'Híbrido tipo CrossFit' : 'Series por bloques'}</span>${t.level ? `<span class="chip">${esc(t.level)}</span>` : ''}<span class="chip">${t.blocks.length} bloques · ${n} ejercicios</span></div>
  ${t.equipment && t.equipment.length ? `<p class="small mute" style="margin-top:8px">Equipo: ${esc(t.equipment.join(', '))}</p>` : ''}
  <p class="small mute">Origen: ${esc(t.source && t.source.tab)}${t.source && t.source.rows ? `, filas ${esc(t.source.rows.join('–'))}` : ''}</p>${t.objective && t.builtin ? `<p class="small">${esc(t.objective)}</p>` : ''}
  <button class="btn" data-act="use-tpl" data-id="${esc(t.id)}">Usar esta plantilla</button></article>`;
}

/* ---------- Armador ---------- */
const newBlock = (type, n) => ({ id: 'b' + gid(), name: 'Bloque ' + n, type, timeLimitMin: type === 'amrap' ? 8 : null, targetRounds: type === 'amrap' ? 4 : null, restAfterSec: 0, items: [] });
function newItem(exId) {
  const e = exById(exId);
  const timeish = /isometr|hold|postura|estiramiento|yoga|elongaci|foam|respiraci|plancha|wall sit/i.test([e.name, e.pattern, (e.tags || []).join(' ')].join(' '));
  return { id: 'i' + gid(), exId, exName: e.name, sets: 3, mode: timeish ? 'time' : 'reps', reps: timeish ? null : 10, time: timeish ? 30 : null, load: null, rest: 60, note: '' };
}
function draftFromTpl(t) {
  return { id: null, kind: 'routine', name: t.name, goalType: tplGoal(t), objective: t.objective || t.name, fromTemplate: t.id, metric: tplGoal(t) === 'movilidad' ? { label: '', unit: 'cm' } : null,
    blocks: t.blocks.map(b => Object.assign(clone(b), { id: 'b' + gid(), items: b.items.map(it => Object.assign(clone(it), { id: 'i' + gid(), load: it.load ?? null, note: it.note || it.criterio || '' })) })) };
}
const emptyDraft = () => ({ id: null, kind: 'routine', name: 'Mi rutina', goalType: (S.profile && S.profile.goal) || 'acondicionamiento', metric: null, blocks: [newBlock('series', 1)] });
function setDraft(d) { S.draft = d; S.dirty = !d.id; S.target = d.blocks[0] && d.blocks[0].id; S.mapSel = null; if (location.hash !== '#armar') location.hash = '#armar'; else render(); }

function viewBuilder(main) {
  if (!S.draft) {
    main.innerHTML = `<section class="band"><h1>Sesiones personalizadas</h1><p>Armá tu sesión por bloques (entrada en calor, core, fuerza…), sumá ejercicios desde la <a href="#biblioteca">Biblioteca</a> y movelos entre bloques. También podés duplicar una plantilla o abrir una de tus rutinas.</p>
    <div class="row" style="margin-bottom:18px"><button class="btn go" data-act="new-draft">Empezar desde cero</button></div>
    ${S.routines.length ? `<h2>Mis rutinas</h2><div class="cards">${S.routines.map(routineCard).join('')}</div>` : ''}
    <h2 style="margin-top:22px">Plantillas por objetivo</h2>${allTpls().length ? `<div class="cards">${allTpls().map(tplCard).join('')}</div>` : '<p class="empty">Todavía no hay plantillas importadas.</p>'}</section>`;
    return;
  }
  const d = S.draft; const r = d.id && S.routines.find(x => x.id === d.id);
  main.innerHTML = `<section class="band">
    <div class="bhead"><label>Nombre de la rutina<input id="rname" maxlength="80" value="${esc(d.name)}"></label>
    <label>Objetivo<select id="rgoal">${Object.entries(GOALS).map(([k, v]) => `<option value="${k}" ${d.goalType === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <div id="metricrow"></div>
    <p class="small mute" style="margin-top:8px">${r ? `Versión ${r.version || 1}. Si cambiás ejercicios, formato o tiempos de un bloque después de entrenar, se guarda como versión nueva y el historial anterior se conserva.` : d.fromTemplate ? 'Copia de una plantilla: los cambios son solo tuyos.' : 'Rutina nueva.'}</p>
    <div class="bgrid"><aside class="lib card" id="lib" aria-label="Biblioteca de ejercicios"></aside><div><div id="blocks"></div>
      <div class="card addblk"><h3>Agregar bloque</h3><div class="filters"><label class="full">Nombre<input id="nb-name" list="nb-list" placeholder="Ej.: Fuerza" value="${esc(BLOCK_NAMES[Math.min(d.blocks.length, BLOCK_NAMES.length - 1)])}"><datalist id="nb-list">${BLOCK_NAMES.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label></div>
        <div class="chips" style="margin:6px 0">${BLOCK_NAMES.map(n => `<button class="btn sm" data-act="nb-pick" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>
        <div class="row"><button class="btn" data-act="add-block" data-type="series">+ Bloque de series</button><button class="btn" data-act="add-block" data-type="amrap">+ Bloque AMRAP</button>${d.blocks.every(b => !b.items.length) ? '<button class="btn ghost" data-act="blk-plan">Usar estructura de 8 bloques</button>' : ''}</div></div></div>
      <aside class="mapcol" id="mapcol" aria-label="Mapa muscular"></aside></div>
    <div class="savebar"><span class="small mute grow" id="dirty"></span>${d.id ? '<button class="btn ghost" data-act="del-routine">Eliminar</button>' : ''}<button class="btn dark" data-act="save">Guardar</button><button class="btn go" data-act="save-start">Comenzar sesión</button></div>
  </section>`;
  $('#rname').oninput = e => { d.name = e.target.value; markDirty(); };
  $('#rgoal').onchange = e => { d.goalType = e.target.value; if (d.goalType === 'movilidad' && !d.metric) d.metric = { label: '', unit: 'cm' }; renderMetric(); renderMap(); markDirty(); };
  renderMetric(); renderLib(); renderBlocks(); renderMap(); markDirty(S.dirty);
}
function renderMetric() {
  const d = S.draft; const box = $('#metricrow'); if (!box) return;
  if (d.goalType !== 'movilidad' && !(d.metric && d.metric.label)) { box.innerHTML = ''; return; }
  const m = d.metric || (d.metric = { label: '', unit: 'cm' });
  box.innerHTML = `<div class="bhead" style="margin-top:10px"><label>Medición repetible para seguir tu movilidad<input id="mlabel" placeholder="Ej.: distancia de los dedos al piso en flexión de pie" value="${esc(m.label)}"></label><label>Unidad<input id="munit" maxlength="12" value="${esc(m.unit)}"></label></div>`;
  $('#mlabel').oninput = e => { m.label = e.target.value; markDirty(); };
  $('#munit').oninput = e => { m.unit = e.target.value; markDirty(); };
}
function markDirty(v = true) { S.dirty = v; const el = $('#dirty'); if (el) el.textContent = v ? 'Cambios sin guardar' : 'Guardado'; }

/* Sección Biblioteca: todos los ejercicios con filtros, ficha y «Agregar a mi sesión». */
const originLabel = e => (e.tags || []).includes('Yoga') ? 'Yoga' : e.img ? 'Plenitud Física' : e.origin === 'biblioteca' ? 'Biblioteca' : 'Planilla';
function viewLibrary(main) {
  main.innerHTML = `<section class="band"><h1>Biblioteca de ejercicios</h1><p class="mute">Buscá por nombre, músculo, zona, patrón o equipamiento. Tocá «Agregar a mi sesión» y seguí armando en <a href="#armar">Sesiones</a>.</p>
    ${S.draft ? `<div class="notice row"><div class="grow small">Agregando a <b>${esc(S.draft.name)}</b> · bloque <b>${esc((S.draft.blocks.find(b => b.id === S.target) || S.draft.blocks[0] || {}).name || '')}</b></div><a class="btn sm" href="#armar">Ver sesión</a></div>` : ''}
    <div id="libv"></div></section>`;
  renderLib();
}
function libViewHtml() {
  const o = libOptions(); const f = S.filters; const list = filterEx(); const d = S.draft;
  const sel = (id, label, opts, v) => `<label>${label}<select data-filter="${id}"><option value="">Todos</option>${opts.map(x => `<option ${I.norm(x) === I.norm(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  return `<div class="filters libvf"><label class="full">Buscar<input type="search" data-filter="q" placeholder="Nombre, músculo, patrón…" value="${esc(f.q)}"></label>
  ${sel('musc', 'Músculo', o.mus, f.musc)}${sel('zone', 'Zona corporal', o.zon, f.zone)}${sel('pat', 'Patrón', o.pat, f.pat)}${sel('eq', 'Equipamiento', o.eq, f.eq)}
  ${d && d.blocks.length ? `<label class="full">Agregar al bloque<select data-target>${d.blocks.map((b, i) => `<option value="${esc(b.id)}" ${b.id === S.target ? 'selected' : ''}>${i + 1}. ${esc(b.name)}</option>`).join('')}</select></label>` : ''}</div>
  <p class="libcount">${list.length} ejercicios${list.length ? '' : '. Probá con otro filtro.'}</p>
  <div class="libgrid">${list.slice(0, S.libLimit).map(e => `<article class="card lcard"><img src="${imgOf(e)}" alt="" loading="lazy"><div>
    <h3>${esc(e.name)}</h3><div class="chips"><span class="chip">${esc(originLabel(e))}</span>${e.zone ? `<span class="chip sig">${esc(cap(e.zone))}</span>` : ''}</div>
    <dl class="kv small">${e.pattern ? `<dt>Patrón</dt><dd>${esc(e.pattern)}</dd>` : ''}<dt>Músculos</dt><dd>${e.pending ? '<span class="chip warn">Clasificación pendiente</span>' : esc((e.muscles || []).join(', '))}</dd>${(e.secondary || []).length ? `<dt>Secundarias</dt><dd>${esc(e.secondary.join(', '))}</dd>` : ''}<dt>Equipo</dt><dd>${esc(eqText(e))}</dd></dl>
    <div class="acts">${videoHtml(e)}<button class="btn sm go" data-act="lib-add" data-ex="${esc(e.id)}">Agregar a mi sesión</button></div></div></article>`).join('')}</div>
  ${list.length > S.libLimit ? `<button class="btn" style="width:100%;margin-top:10px" data-act="more-lib">Mostrar más (${list.length - S.libLimit})</button>` : ''}`;
}
/* Nombres de bloque sugeridos (estructura de Plenitud Física). */
const BLOCK_NAMES = ['Entrada en calor', 'Movilidad articular', 'Yoga y flexibilidad', 'Gimnasia deportiva', 'Core', 'Fuerza', 'Potencia', 'Resistencia muscular', 'AMRAP metabólico', 'Cardio', 'Vuelta a la calma'];
const BLOCK_PLAN = [['Entrada en calor', 'series'], ['Gimnasia deportiva', 'amrap', 5], ['Core', 'amrap', 5], ['Fuerza', 'series'], ['Potencia', 'series'], ['Resistencia muscular', 'amrap', 20], ['Cardio', 'series'], ['Vuelta a la calma', 'series']];

/* Biblioteca con búsqueda y filtros */
function libOptions() {
  const mus = new Set(), zon = new Set(), pat = new Set(), eq = new Set();
  for (const e of allEx()) { M.splitTerms(e.muscles).forEach(x => mus.add(cap(x))); if (e.zone) zon.add(cap(e.zone)); (e.secondary || []).forEach(x => zon.add(cap(x))); if (e.pattern) pat.add(cap(e.pattern)); (e.equipment || []).forEach(x => eq.add(cap(x))); }
  const so = s => [...s].sort((a, b) => a.localeCompare(b, 'es'));
  return { mus: so(mus), zon: so(zon), pat: so(pat), eq: so(eq) };
}
const cap = s => { s = String(s).trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
function filterEx() {
  const f = S.filters; const q = I.norm(f.q);
  const has = (arr, v) => (arr || []).some(x => I.norm(x) === I.norm(v));
  return allEx().filter(e => {
    if (q && !I.norm([e.name, (e.muscles || []).join(' '), e.pattern, e.zone, (e.secondary || []).join(' '), (e.tags || []).join(' '), (e.equipment || []).join(' ')].join(' ')).includes(q)) return false;
    if (f.musc && !M.splitTerms(e.muscles).some(x => I.norm(x) === I.norm(f.musc))) return false;
    if (f.zone && !(I.norm(e.zone) === I.norm(f.zone) || has(e.secondary, f.zone))) return false;
    if (f.pat && I.norm(e.pattern) !== I.norm(f.pat)) return false;
    if (f.eq && !has(e.equipment, f.eq)) return false;
    return true;
  }).sort((a, b) => (a.origin === 'biblioteca' ? 0 : 1) - (b.origin === 'biblioteca' ? 0 : 1) || a.name.localeCompare(b.name, 'es'));
}
function libHtml(inSheet) {
  const o = libOptions(); const f = S.filters; const list = filterEx(); const d = S.draft;
  const sel = (id, label, opts, v) => `<label>${label}<select data-filter="${id}"><option value="">Todos</option>${opts.map(x => `<option ${I.norm(x) === I.norm(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
  const tgt = d.blocks.find(b => b.id === S.target) || d.blocks[0];
  return `${inSheet ? '' : '<h3>Biblioteca</h3>'}
  <div class="filters"><label class="full">Buscar<input type="search" data-filter="q" placeholder="Nombre, músculo, patrón…" value="${esc(f.q)}"></label>
  ${sel('musc', 'Músculo', o.mus, f.musc)}${sel('zone', 'Zona corporal', o.zon, f.zone)}${sel('pat', 'Patrón', o.pat, f.pat)}${sel('eq', 'Equipamiento', o.eq, f.eq)}
  <label class="full">Agregar a<select data-target>${d.blocks.map((b, i) => `<option value="${esc(b.id)}" ${tgt && b.id === tgt.id ? 'selected' : ''}>${i + 1}. ${esc(b.name)}</option>`).join('')}</select></label></div>
  <p class="libcount">${list.length} ejercicios${list.length ? '' : '. Probá con otro filtro.'}${!isDesk() ? '' : ' · Arrastralos a un bloque o usá «Agregar».'}</p>
  <div class="exlist">${list.slice(0, S.libLimit).map(e => `<article class="ex" draggable="true" data-ex="${esc(e.id)}">
    <img src="${imgOf(e)}" alt="" loading="lazy"><div><h4>${esc(e.name)}</h4>
    <div class="meta">${esc(eqText(e))}<br>${e.pending ? '<span class="chip warn">Clasificación pendiente</span>' : esc((e.muscles || []).join(', '))}</div>
    <div class="acts">${videoHtml(e)}<button class="btn sm go" data-act="add-ex" data-ex="${esc(e.id)}">Agregar</button></div></div></article>`).join('')}</div>
  ${list.length > S.libLimit ? `<button class="btn" style="width:100%;margin-top:10px" data-act="more-lib">Mostrar más (${list.length - S.libLimit})</button>` : ''}`;
}
function renderLib() {
  const lv = $('#libv'); if (lv) lv.innerHTML = libViewHtml();
  const box = $('#lib'); if (box && S.draft) box.innerHTML = libHtml(false);
  const sh = $('#sheet .libsheet'); if (sh) sh.innerHTML = libHtml(true);
}
function openLibSheet(blockId) {
  S.target = blockId;
  if (isDesk()) { renderLib(); const q = $('#lib [data-filter=q]'); q && q.focus(); toast('Elegí un ejercicio en la biblioteca de la izquierda'); return; }
  const b = S.draft.blocks.find(x => x.id === blockId);
  openSheet(`<div class="shead"><h3>Agregar a ${esc(b ? b.name : 'bloque')}</h3><button class="btn sm" data-act="close-sheet">Listo</button></div><div class="libsheet">${libHtml(true)}</div>`);
}

/* Bloques */
function fieldsHtml(b, it) {
  const e = exById(it.exId, it.exName); const lo = I.loadable(e.equipment) || it.load != null;
  const n = (f, label, v, step = '1') => `<label>${label}<input type="number" inputmode="decimal" min="0" step="${step}" data-f="${f}" value="${v ?? ''}"></label>`;
  let h = '';
  if (b.type === 'series') h += n('sets', 'Series', it.sets);
  h += `<label>Medir<select data-f="mode"><option value="reps" ${it.mode !== 'time' ? 'selected' : ''}>Reps</option><option value="time" ${it.mode === 'time' ? 'selected' : ''}>Tiempo</option></select></label>`;
  h += it.mode === 'time' ? n('time', 'Tiempo (s)', it.time) : n('reps', 'Reps' + (it.unit ? ' (' + esc(it.unit) + ')' : ''), it.reps);
  if (lo) h += n('load', 'Carga (kg)', it.load, '0.5');
  if (b.type === 'series') h += n('rest', 'Descanso (s)', it.rest);
  h += `<label style="grid-column:1/-1">Notas<input data-f="note" maxlength="200" value="${esc(it.note || '')}"></label>`;
  return h;
}
function renderBlocks() {
  const box = $('#blocks'); if (!box) return; const d = S.draft;
  box.innerHTML = d.blocks.map((b, bi) => `<section class="block ${b.type}" data-block="${esc(b.id)}" aria-label="Bloque ${bi + 1}">
    <div class="bh"><span class="bnum">${bi + 1}</span><input aria-label="Nombre del bloque" data-bf="name" value="${esc(b.name)}">
      <div class="row" style="gap:4px"><button class="btn sm icon" data-act="blk-up" aria-label="Subir bloque" ${bi ? '' : 'disabled'}>↑</button><button class="btn sm icon" data-act="blk-down" aria-label="Bajar bloque" ${bi < d.blocks.length - 1 ? '' : 'disabled'}>↓</button><button class="btn sm icon" data-act="blk-del" aria-label="Quitar bloque">✕</button></div></div>
    ${b.clock ? `<p class="small mute" style="margin:0 0 6px">Este bloque trae un reloj: ${esc(b.clock.name || 'intervalos')}. <button class="btn sm ghost" data-act="blk-clock" data-b="${esc(b.id)}">Ver</button></p>` : ''}<div class="bcfg"><div class="seg" role="group" aria-label="Formato"><button data-act="blk-type" data-type="series" class="${b.type === 'series' ? 'on' : ''}" aria-pressed="${b.type === 'series'}">Series</button><button data-act="blk-type" data-type="amrap" class="${b.type === 'amrap' ? 'on' : ''}" aria-pressed="${b.type === 'amrap'}">AMRAP</button></div>
      ${b.type === 'amrap' ? `<label>Tiempo límite (min)<input type="number" min="1" inputmode="numeric" data-bf="timeLimitMin" value="${b.timeLimitMin ?? ''}"></label><label>Vueltas objetivo<input type="number" min="1" inputmode="numeric" data-bf="targetRounds" value="${b.targetRounds ?? ''}"></label>` : ''}
      <label>Pausa al terminar (min)<input type="number" min="0" step="0.5" inputmode="decimal" data-bf="restAfterMin" value="${b.restAfterSec ? b.restAfterSec / 60 : ''}"></label></div>
    <div class="items" data-drop="${esc(b.id)}">${b.items.length ? b.items.map((it, ii) => {
      const e = exById(it.exId, it.exName);
      return `<article class="item" draggable="true" data-item="${esc(it.id)}"><div class="itop"><img src="${imgOf(e)}" alt=""><div><h4>${esc(e.name)}</h4><div class="small">${videoHtml(e)} <span class="mute">· ${esc(eqText(e))}</span></div></div><span class="chip">${ii + 1}</span></div>
      <div class="fields">${fieldsHtml(b, it)}</div>
      <div class="iacts"><button class="btn sm icon" data-act="it-up" aria-label="Subir ${esc(e.name)}" ${ii ? '' : 'disabled'}>↑</button><button class="btn sm icon" data-act="it-down" aria-label="Bajar ${esc(e.name)}" ${ii < b.items.length - 1 ? '' : 'disabled'}>↓</button>
      ${d.blocks.length > 1 ? `<select data-move aria-label="Mover a otro bloque" style="width:auto;min-height:36px;padding:4px 8px"><option value="">Mover a…</option>${d.blocks.filter(x => x.id !== b.id).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>` : ''}
      <button class="btn sm" data-act="it-del">Quitar</button></div></article>`;
    }).join('') : '<p class="drop-hint">Arrastrá ejercicios acá o tocá «Agregar ejercicio».</p>'}</div>
    <div style="padding:0 10px 10px"><button class="btn" style="width:100%" data-act="open-lib">+ Agregar ejercicio</button></div></section>`).join('') || '<p class="empty">La rutina no tiene bloques. Agregá uno.</p>';
}
function findItem(d, itemId) { for (const b of d.blocks) { const i = b.items.findIndex(x => x.id === itemId); if (i >= 0) return { b, i, it: b.items[i] }; } return null; }
const renderBuilderTail = () => { S.dirty = true; render(); };
function structural() { renderBlocks(); renderMap(); markDirty(); if ($('#lib') && !isDesk()) { } else renderLib(); }
function addEx(exId, blockId, index) {
  const d = S.draft; const b = d.blocks.find(x => x.id === (blockId || S.target)) || d.blocks[0];
  if (!b) return;
  const it = newItem(exId); if (index == null) b.items.push(it); else b.items.splice(index, 0, it);
  S.target = b.id; structural(); toast(`${it.exName} → ${b.name}`, 1800);
}
function moveItem(itemId, toBlockId, index) {
  const d = S.draft; const f = findItem(d, itemId); if (!f) return;
  const to = d.blocks.find(x => x.id === toBlockId); if (!to) return;
  f.b.items.splice(f.i, 1);
  if (index == null || index > to.items.length) index = to.items.length;
  if (f.b === to && index > f.i) index--;
  to.items.splice(Math.max(0, index), 0, f.it); structural();
}

/* Mapa muscular en vivo */
function mapEntries(blocks) { return blocks.flatMap(b => b.items.map(it => { const e = exById(it.exId, it.exName); return { ref: it.id, name: e.name, muscles: e.muscles, secondary: e.secondary, zone: e.zone, pending: e.pending }; })); }
function mapHtml(blocks, idp) {
  const ents = mapEntries(blocks); const sm = M.summarize(ents);
  const nameOf = ref => (ents.find(x => x.ref === ref) || {}).name || '';
  const sel = S.mapSel;
  let selRegions = null, selInfo = '';
  if (sel) {
    let refsP = new Set(), refsS = new Set(), label = '';
    if (sel.t === 'region') {
      label = M.REGIONS[sel.r].label; selRegions = [sel.r];
      sm.terms.filter(t => t.regions.includes(sel.r)).forEach(t => t.refs.forEach(r => (t.kind === 'p' ? refsP : refsS).add(r)));
    } else {
      const t = sm.terms.find(x => x.kind + '|' + x.label === sel.k) || sm.other.find(x => 'o|' + x.label === sel.k);
      if (t) { label = t.label; selRegions = t.regions || null; t.refs.forEach(r => (t.kind === 's' ? refsS : refsP).add(r)); }
    }
    [...refsP].forEach(r => refsS.delete(r));
    const names = [...[...refsP].map(r => esc(nameOf(r)) + ' <span class="mute">(principal)</span>'), ...[...refsS].map(r => esc(nameOf(r)) + ' <span class="mute">(secundaria)</span>')];
    selInfo = `<div class="selbox" aria-live="polite"><b>${esc(label)}</b>: ${names.length ? names.join(', ') : 'ningún ejercicio de esta sesión la trabaja.'} <button class="btn sm ghost" data-act="map-clear">Cerrar</button></div>`;
  }
  const li = (t, kind) => `<li><button class="${sel && sel.k === kind + '|' + t.label ? 'on' : ''}" data-act="map-term" data-k="${esc(kind + '|' + t.label)}"><span><span class="dot" style="background:${kind === 'p' ? 'var(--mp)' : kind === 's' ? 'var(--ms)' : 'var(--mute)'}"></span>${esc(t.label)}</span><span class="mute">${t.refs.size}</span></button></li>`;
  const P = sm.terms.filter(t => t.kind === 'p').sort((a, b) => b.refs.size - a.refs.size), Sx = sm.terms.filter(t => t.kind === 's').sort((a, b) => b.refs.size - a.refs.size);
  return `<h3>Mapa muscular</h3>
  <div class="map"><figure>${M.svg('front', sm.level, selRegions, idp)}<figcaption>Frente</figcaption></figure><figure>${M.svg('back', sm.level, selRegions, idp)}<figcaption>Espalda</figcaption></figure></div>
  <div class="legend"><span><i style="background:var(--mp)"></i>Músculo principal</span><span><i style="background:var(--ms)"></i>Zona secundaria</span><span><i style="background:repeating-linear-gradient(45deg,var(--ms) 0 2px,transparent 2px 4px)"></i>Zona amplia</span></div>
  ${selInfo}
  ${ents.length ? '' : '<p class="empty">Agregá ejercicios y el mapa se enciende al instante.</p>'}
  ${P.length ? `<h4>Músculos principales</h4><ul class="mlist">${P.map(t => li(t, 'p')).join('')}</ul>` : ''}
  ${Sx.length ? `<h4>Zonas secundarias</h4><ul class="mlist">${Sx.map(t => li(t, 's')).join('')}</ul>` : ''}
  ${sm.other.length ? `<h4>Otras capacidades</h4><ul class="mlist">${sm.other.map(t => li(t, 'o')).join('')}</ul>` : ''}
  ${sm.pending.length ? `<h4>Pendiente de revisión</h4><p class="small mute">Sin clasificación muscular en la planilla: ${esc([...new Set(sm.pending.map(p => p.name))].join(', '))}. Se completa desde Catálogo.</p>` : ''}`;
}
function renderMap() {
  const box = $('#mapcol'); if (!box || !S.draft) return;
  const r = S.draft.id && S.routines.find(x => x.id === S.draft.id);
  box.innerHTML = mapHtml(S.draft.blocks, 'bm') + planHtml(r && !S.dirty ? r : S.draft, !!r);
}

/* ---------- 12 sesiones ---------- */
const sigBlock = b => b.type + '|' + (b.type === 'amrap' ? b.timeLimitMin : '') + '|' + b.items.map(i => i.exId + ':' + (i.mode || 'reps')).sort().join(',');
const signature = r => r.blocks.map(sigBlock).join('#');
function sessionsFor(r) { return S.sessions.filter(s => s.routineId === r.id && (s.routineVersion || 1) === (r.version || 1) && s.status === 'done' && s.valid).sort((a, b) => (a.endedAt || '').localeCompare(b.endedAt || '')); }
function indicators(r) {
  const out = [];
  for (const b of r.blocks) {
    if (b.type === 'amrap') { if (b.items.length) out.push({ kind: 'amrap', key: 'b:' + b.id, block: b, label: `Vueltas completas en ${b.timeLimitMin || '?'} min · ${b.name}`, unit: 'vueltas', goal: `Completar más vueltas en ${b.timeLimitMin || 'el mismo'} min con los mismos ejercicios.` }); continue; }
    for (const it of b.items) {
      const e = exById(it.exId, it.exName);
      if (it.mode === 'time') out.push({ kind: 'time', key: 't:' + it.id, item: it, label: `Tiempo sostenido · ${e.name}`, unit: 's', goal: `Sostener ${e.name} más tiempo en las mismas condiciones.` });
      else if (I.loadable(e.equipment) || it.load != null) out.push({ kind: 'load', key: 'l:' + it.id, item: it, label: `Carga para ${it.reps || '?'} reps · ${e.name}`, unit: 'kg', goal: `Mover más carga en ${e.name} con las mismas ${it.reps || ''} repeticiones.` });
      else out.push({ kind: 'reps', key: 'r:' + it.id, item: it, label: `Repeticiones totales · ${e.name}`, unit: 'reps', goal: `Hacer más repeticiones de ${e.name} con la misma carga y las mismas series.` });
    }
  }
  if (r.metric && r.metric.label) out.push({ kind: 'metric', key: 'm', label: r.metric.label, unit: r.metric.unit || '', goal: `Mejorar «${r.metric.label}», medida siempre de la misma forma.` });
  const order = { fuerza: ['load', 'reps', 'amrap', 'time', 'metric'], hipertrofia: ['load', 'reps', 'time', 'amrap', 'metric'], resistencia: ['amrap', 'reps', 'load', 'time', 'metric'], grasa: ['amrap', 'reps', 'load', 'time', 'metric'], acondicionamiento: ['amrap', 'load', 'reps', 'time', 'metric'], movilidad: ['metric', 'time', 'amrap', 'reps', 'load'] }[r.goalType] || ['amrap', 'load', 'reps', 'time', 'metric'];
  out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return out.slice(0, 4);
}
function snapItem(snap, id) { for (const b of snap.blocks) for (const it of b.items) if (it.id === id) return { b, it }; return null; }
function valueOf(ind, s) {
  const snap = s.snapshot || { blocks: [] };
  if (ind.kind === 'metric') { const v = num(s.metricValue); return v == null ? { miss: `la medición «${ind.label}»` } : { v }; }
  if (ind.kind === 'amrap') {
    const b = snap.blocks.find(x => x.id === ind.block.id);
    if (!b || sigBlock(b) !== sigBlock(ind.block)) return { miss: `un bloque ${ind.block.name} con el mismo tiempo y ejercicios` };
    const v = num(s.blockResults && s.blockResults[b.id] && s.blockResults[b.id].rounds); return v == null ? { miss: `las vueltas de ${b.name}` } : { v };
  }
  const f = snapItem(snap, ind.item.id);
  if (!f || f.it.exId !== ind.item.exId) return { miss: `el ejercicio ${ind.item.exName}` };
  const res = s.results && s.results[f.it.id];
  if (!res || res.status === 'skipped') return { miss: `el registro de ${f.it.exName}` };
  const sets = (res.sets || []).filter(x => x.done);
  if (ind.kind === 'time') { const vs = sets.map(x => num(x.time)).filter(v => v != null); return vs.length ? { v: Math.max(...vs) } : { miss: `el tiempo de ${f.it.exName}` }; }
  if (ind.kind === 'load') {
    if ((f.it.reps || null) !== (ind.item.reps || null)) return { miss: `${ind.item.reps} repeticiones planificadas en ${f.it.exName}` };
    const vs = sets.filter(x => num(x.reps) >= (num(f.it.reps) || 0)).map(x => num(x.load)).filter(v => v != null);
    return vs.length ? { v: Math.max(...vs) } : { miss: `la carga de ${f.it.exName} a ${f.it.reps} reps` };
  }
  const vs = sets.map(x => num(x.reps)).filter(v => v != null); return vs.length ? { v: vs.reduce((a, b) => a + b, 0) } : { miss: `las repeticiones de ${f.it.exName}` };
}
const fmtV = (v, u) => `${Math.round(v * 10) / 10} ${u}`;
function planHtml(r, saved) {
  const inds = indicators(r);
  const ses = saved ? sessionsFor(r) : []; const n = Math.min(ses.length, 12);
  const older = saved ? S.sessions.filter(s => s.routineId === r.id && (s.routineVersion || 1) !== (r.version || 1) && s.status === 'done').length : 0;
  const body = inds.map(ind => {
    let h = `<div class="ind"><b>${esc(ind.label)}</b>`;
    if (!n) h += `<span class="mute small">Objetivo posible: ${esc(ind.goal)}</span>`;
    else {
      const a = valueOf(ind, ses[0]); const last = ses[n - 1]; const z = valueOf(ind, last);
      if (n < 12) {
        h += `<span class="mute small">Objetivo posible: ${esc(ind.goal)}</span><div class="small">Punto de partida (sesión 1): ${a.v != null ? `<span class="val">${esc(fmtV(a.v, ind.unit))}</span>` : `<span class="miss">falta registrar ${esc(a.miss)}</span>`}${n > 1 ? ` · Sesión ${n}: ${z.v != null ? `<span class="val">${esc(fmtV(z.v, ind.unit))}</span>` : `<span class="miss">falta ${esc(z.miss)}</span>`}` : ''}</div>`;
      } else {
        const t = valueOf(ind, ses[11]);
        if (a.v != null && t.v != null) { const df = Math.round((t.v - a.v) * 10) / 10; h += `<div>Cambio observado: <span class="val">${esc(fmtV(a.v, ind.unit))} → ${esc(fmtV(t.v, ind.unit))}</span> <span class="small">(${df > 0 ? '+' : ''}${esc(df)} ${esc(ind.unit)})</span></div>`; }
        else h += `<div class="miss">No se puede comparar: falta ${esc(a.v == null ? a.miss + ' en la sesión 1' : t.miss + ' en la sesión 12')}.</div>`;
      }
    }
    return h + '</div>';
  }).join('');
  return `<div class="plan"><h3>Qué podés mejorar en 12 sesiones</h3>
    <div class="prog"><span>${n}/12</span><div class="bar"><i style="width:${n / 12 * 100}%"></i></div></div>
    <p class="mute small">${saved ? (n >= 12 ? 'Ciclo completo: así cambió cada indicador entre tu primera sesión y la 12.' : n ? 'Cada sesión terminada suma una vez. Tu primera sesión es la referencia.' : esc(EXPLAIN)) : 'Guardá la rutina para empezar a contar. ' + esc(EXPLAIN)}</p>
    ${older ? `<p class="small mute">Versión ${r.version}: el contador volvió a empezar porque la rutina cambió. ${older === 1 ? 'La sesión' : `Las ${older} sesiones`} de versiones anteriores ${older === 1 ? 'sigue' : 'siguen'} en tu historial.</p>` : ''}
    ${inds.length ? body : '<p class="small mute">Agregá ejercicios para ver qué se va a medir.</p>'}
    ${r.goalType === 'movilidad' && !(r.metric && r.metric.label) ? '<p class="miss">Definí arriba una medición repetible (por ejemplo, distancia de los dedos al piso) para seguir tu movilidad.</p>' : ''}</div>`;
}

async function saveDraft() {
  const d = S.draft; if (S.readOnly) { toast('Tu acceso es de solo lectura.'); return null; }
  if (!d.blocks.some(b => b.items.length)) { toast('Agregá al menos un ejercicio antes de guardar.'); return null; }
  const prev = d.id && S.routines.find(x => x.id === d.id);
  const sig = signature(d); const now = nowIso();
  const r = clone(d); r.kind = 'routine'; r.updatedAt = now; r.signature = sig;
  if (!prev) { r.id = 'r_' + gid(); r.createdAt = now; r.version = 1; r.versions = [{ v: 1, at: now }]; }
  else {
    r.version = prev.version || 1; r.versions = prev.versions || [{ v: 1, at: prev.createdAt }];
    const trained = S.sessions.some(s => s.routineId === prev.id && (s.routineVersion || 1) === r.version && s.status === 'done');
    if (prev.signature && prev.signature !== sig && trained) { r.version++; r.versions = r.versions.concat([{ v: r.version, at: now }]); toast(`Cambio sustancial: guardado como versión ${r.version}. Tu historial anterior se conserva.`, 4500); }
  }
  delete r._id;
  try { await write(userCol().doc(r.id), r); } catch (e) { return null; }
  S.draft = clone(r); markDirty(false); if (!prev || r.version === (prev && prev.version)) toast('Rutina guardada');
  S.routines = [r].concat(S.routines.filter(x => x.id !== r.id)); renderMap();
  return r;
}

/* ---------- Ejecución ---------- */
function stepsOf(snap) { const st = []; snap.blocks.forEach(b => { if (b.type === 'amrap') st.push({ t: 'amrap', b }); else b.items.forEach(it => st.push({ t: 'item', b, it })); }); st.push({ t: 'end' }); return st; }
async function startSession(r, repeatOf) {
  const act = activeSession();
  if (act) { const go = await ask('Ya tenés una sesión en curso', `Primero terminá o descartá «${act.routineName}».`, 'Retomarla'); if (go) resume(act); return; }
  if (S.readOnly) { toast('Tu acceso es de solo lectura.'); return; }
  const id = 's_' + gid(); const now = nowIso();
  const snap = { name: r.name, goalType: r.goalType, version: r.version || 1, blocks: clone(r.blocks), metric: r.metric || null };
  const results = {};
  snap.blocks.forEach(b => b.items.forEach(it => { const n = b.type === 'series' ? Math.max(1, it.sets || 1) : 0; results[it.id] = { status: 'pending', note: '', sets: Array.from({ length: n }, () => ({ reps: it.mode === 'time' ? null : it.reps ?? null, load: it.load ?? null, time: it.mode === 'time' ? it.time ?? null : null, done: false })) }; }));
  const blockResults = {}; snap.blocks.filter(b => b.type === 'amrap').forEach(b => { blockResults[b.id] = { rounds: 0, extraReps: null, note: '' }; });
  const s = { kind: 'session', routineId: r.id, routineName: r.name, routineVersion: r.version || 1, goalType: r.goalType, snapshot: snap, startedAt: now, status: 'active', results, blockResults, step: 0, notes: '', metricValue: null, repeatOf: repeatOf || null };
  try { await write(userCol().doc(id), s); await write(userCol().doc('active'), { kind: 'active', sessionId: id, at: now }); } catch (e) { return; }
  S.run = Object.assign({ _id: id }, s); S.step = 0; timers = {};
  if (location.hash !== '#entrenar') location.hash = '#entrenar'; else render();
}
function resume(s) { S.run = clone(s); S.step = s.step || 0; timers = {}; if (location.hash !== '#entrenar') location.hash = '#entrenar'; else render(); }
let saveT = null;
function saveRun(now) {
  clearTimeout(saveT);
  const go = () => { if (!S.run) return; const d = clone(S.run); const id = d._id; delete d._id; d.step = S.step; return write(userCol().doc(id), d).catch(() => { }); };
  if (now) return go();
  saveT = setTimeout(go, 700);
}
let timers = {}; let rest = null;
function tick() {
  clockTick();
  const el = $('#elapsed'); if (el && S.run) el.textContent = fmtDur((Date.now() - Date.parse(S.run.startedAt)) / 1000);
  for (const [bid, t] of Object.entries(timers)) { if (t.running) { t.left = Math.max(0, t.end - Date.now()); const sl = Math.ceil(t.left / 1000); if (sl > 0) secTick('work', t, sl); if (sl <= 3 && sl > 0 && t.lastBeep !== sl) { t.lastBeep = sl; cue('count'); } if (!t.left) { t.running = false; toast('¡Tiempo! Registrá tus vueltas.', 4000); const bl = S.run && S.run.snapshot.blocks.find(x => x.id === bid); if (bl && bl.restAfterSec) { cue('done', 'Tiempo. Pausa'); setTimeout(() => startRest(bl.restAfterSec, 'pause', true), 1200); } else cue('done', 'Tiempo'); keepAwake(anyTimerRunning()); } const c = $('#amclock-' + bid); if (c) c.textContent = fmtDur(t.left / 1000); } }
  if (rest) { const left = Math.max(0, rest.end - Date.now()); const rb = $('#restbar b'); if (rb) rb.textContent = fmtDur(left / 1000); const sl = Math.ceil(left / 1000); if (sl > 0) secTick('rest', rest, sl); if (sl <= 3 && sl > 0 && rest.lastBeep !== sl) { rest.lastBeep = sl; cue('count'); } if (!left) { const k = rest.kind; rest = null; const r = $('#restbar'); r && r.remove(); cue('work', 'A entrenar'); toast(k === 'pause' ? 'Pausa terminada: seguí con el próximo bloque' : 'Descanso terminado'); keepAwake(anyTimerRunning()); } }
}
function viewTrain(main) {
  if (!S.run) {
    const act = activeSession(); if (act) { resume(act); return; }
    main.innerHTML = `<section class="band"><h1>Entrenar</h1><p>Elegí una rutina y tocá «Comenzar sesión». Tu avance se guarda a cada paso, así que podés cerrar y retomar.</p>
      ${S.routines.length ? `<div class="cards">${S.routines.map(routineCard).join('')}</div>` : '<p class="empty">Todavía no tenés rutinas guardadas. <a href="#armar">Armá una</a>.</p>'}</section>`;
    return;
  }
  const run = S.run; const st = stepsOf(run.snapshot); S.step = Math.min(S.step, st.length - 1); const cur = st[S.step];
  const stClass = s => s.t === 'end' ? '' : s.t === 'amrap' ? ((run.blockResults[s.b.id] || {}).rounds > 0 ? 'done' : '') : ({ done: 'done', skipped: 'skip' }[(run.results[s.it.id] || {}).status] || '');
  main.innerHTML = `<div class="runhead"><div><b>${esc(run.routineName)}</b><div class="small" style="opacity:.8">Paso ${S.step + 1} de ${st.length}</div></div><div class="clock" id="elapsed" aria-label="Tiempo transcurrido">${fmtDur((Date.now() - Date.parse(run.startedAt)) / 1000)}</div><div class="row" style="gap:6px"><button class="btn sm" data-act="open-clock">Reloj</button><button class="btn sm" data-act="run-exit">Salir</button></div></div>
  <nav class="steps" aria-label="Pasos de la sesión">${st.map((s, i) => `<button class="${i === S.step ? 'cur' : stClass(s)}" data-act="goto" data-i="${i}" aria-label="Ir al paso ${i + 1}"></button>`).join('')}</nav>
  <section class="band run stage" id="stage">${cur.t === 'item' ? stepItem(cur) : cur.t === 'amrap' ? stepAmrap(cur) : stepEnd(st)}</section>`;
}
function navHtml(st) { return `<div class="row" style="margin-top:14px"><button class="btn grow" data-act="prev" ${S.step ? '' : 'disabled'}>Anterior</button><button class="btn go grow" data-act="next">Siguiente</button></div>`; }
function planLine(b, it) {
  const dose = it.mode === 'time' ? `${it.time ?? '?'} s` : `${it.reps ?? '?'} ${it.unit || 'reps'}`;
  return (b.type === 'series' ? `${it.sets || 1} × ` : '') + dose + (it.load != null ? ` · ${it.load} kg` : '') + (b.type === 'series' && it.rest ? ` · descanso ${it.rest} s` : '');
}
function stepItem({ b, it }) {
  const e = exById(it.exId, it.exName); const res = S.run.results[it.id] || (S.run.results[it.id] = { status: 'pending', note: '', sets: [] });
  const lo = I.loadable(e.equipment) || it.load != null;
  const rows = res.sets.map((s, k) => `<div class="setrow ${s.done ? 'ok' : ''}"><b>S${k + 1}</b>
    ${it.mode === 'time' ? `<label>Tiempo (s)<input type="number" inputmode="numeric" min="0" data-set="${k}" data-sf="time" value="${s.time ?? ''}"></label>` : `<label>Reps<input type="number" inputmode="numeric" min="0" data-set="${k}" data-sf="reps" value="${s.reps ?? ''}"></label>`}
    ${lo ? `<label>Carga (kg)<input type="number" inputmode="decimal" min="0" step="0.5" data-set="${k}" data-sf="load" value="${s.load ?? ''}"></label>` : ''}
    <button class="chk" data-act="set-ok" data-k="${k}" aria-pressed="${s.done}" aria-label="Serie ${k + 1} hecha">✓</button></div>`).join('');
  return `<img class="big" src="${imgOf(e)}" alt="${esc(e.name)}"><p class="small mute" style="margin:8px 0 0">${esc(b.name)}</p><h2>${esc(e.name)}</h2>
    <div class="row small">${videoHtml(e)}<span class="mute">${esc(eqText(e))}</span></div>
    <p class="plan-line">Planificado: ${esc(planLine(b, it))}</p>${it.note ? `<p class="small mute">${esc(it.note)}</p>` : ''}${b.clock ? `<button class="btn sm" data-act="blk-clock" data-b="${esc(b.id)}">Reloj del bloque · ${esc(b.clock.name || 'intervalos')}</button>` : ''}
    <div class="sets">${rows}</div><button class="btn sm" style="margin-top:8px" data-act="add-set">+ Serie</button>
    <div class="status"><button class="btn ${res.status === 'done' ? 'on go' : ''}" data-act="it-status" data-s="done">Completado</button><button class="btn ${res.status === 'skipped' ? 'on' : ''}" data-act="it-status" data-s="skipped">Omitir</button></div>
    <label>Observaciones<textarea data-rnote>${esc(res.note || '')}</textarea></label>${navHtml()}`;
}
function stepAmrap({ b }) {
  const br = S.run.blockResults[b.id] || (S.run.blockResults[b.id] = { rounds: 0, extraReps: null, note: '' });
  const t = timers[b.id] || (timers[b.id] = { left: (b.timeLimitMin || 0) * 60000, running: false, end: 0 });
  return `<p class="small mute" style="margin:0">${esc(b.name)}</p><h2>AMRAP ${esc(b.timeLimitMin)} min</h2><p>Hacé todas las vueltas que puedas. Objetivo: <b>${esc(b.targetRounds ?? '—')} vueltas</b>.</p>${b.clock ? `<button class="btn sm" data-act="blk-clock" data-b="${esc(b.id)}">Reloj del bloque · ${esc(b.clock.name || 'intervalos')}</button>` : ''}
    <div class="timer" id="amclock-${esc(b.id)}">${fmtDur(t.left / 1000)}</div>
    <div class="row" style="justify-content:center"><button class="btn go" data-act="am-timer">${t.running ? 'Pausar' : 'Iniciar'}</button><button class="btn" data-act="am-reset">Reiniciar</button></div>
    <div class="rounds" style="margin:16px 0"><button class="btn" data-act="round" data-d="-1" aria-label="Restar vuelta">−</button><div><div class="n" aria-live="polite">${br.rounds || 0}</div><div class="small mute">vueltas completas</div></div><button class="btn go" data-act="round" data-d="1" aria-label="Sumar vuelta">+</button></div>
    <label>Repeticiones de la vuelta incompleta<input type="number" min="0" inputmode="numeric" data-bres="extraReps" value="${br.extraReps ?? ''}"></label>
    <h3 style="margin-top:16px">Ejercicios del circuito</h3>
    ${b.items.map(it => { const e = exById(it.exId, it.exName); const r = S.run.results[it.id] || {}; return `<div class="amitem"><img src="${imgOf(e)}" alt=""><div><b>${esc(e.name)}</b><div class="small">${esc(planLine(b, it))} · ${videoHtml(e)}</div></div>
      <div class="row" style="gap:4px"><button class="btn sm ${r.status === 'done' ? 'go' : ''}" data-act="am-it" data-id="${esc(it.id)}" data-s="done" aria-pressed="${r.status === 'done'}">Hecho</button><button class="btn sm ${r.status === 'skipped' ? 'dark' : ''}" data-act="am-it" data-id="${esc(it.id)}" data-s="skipped" aria-pressed="${r.status === 'skipped'}">Omitir</button></div></div>`; }).join('')}
    <label>Observaciones del bloque<textarea data-bres="note">${esc(br.note || '')}</textarea></label>
    ${b.restAfterSec ? `<p class="small mute">Al terminar: pausa de ${esc(b.restAfterSec / 60)} min (arranca sola con aviso cuando se acaba el AMRAP). <button class="btn sm" data-act="start-pause" data-s="${esc(b.restAfterSec)}">Iniciar pausa ahora</button></p>` : ''}${navHtml()}`;
}
function runCounts(run) { let done = 0, skip = 0, tot = 0; run.snapshot.blocks.forEach(b => b.items.forEach(it => { tot++; const s = (run.results[it.id] || {}).status; if (s === 'done') done++; else if (s === 'skipped') skip++; })); return { done, skip, tot }; }
function stepEnd() {
  const run = S.run; const c = runCounts(run); const m = run.snapshot.metric;
  return `<h2>Terminar sesión</h2><p>${c.done} de ${c.tot} ejercicios completados${c.skip ? `, ${c.skip} omitidos` : ''}. Duración: ${fmtDur((Date.now() - Date.parse(run.startedAt)) / 1000)}.</p>
    ${m && m.label ? `<label>${esc(m.label)} (${esc(m.unit || '')})<input type="number" inputmode="decimal" step="0.1" data-metric value="${run.metricValue ?? ''}"></label><p class="small mute">Tomala siempre de la misma forma para que sea comparable.</p>` : ''}
    <label>Observaciones generales<textarea data-runnote>${esc(run.notes || '')}</textarea></label>
    <div class="row" style="margin-top:14px"><button class="btn grow" data-act="prev">Anterior</button><button class="btn go grow" data-act="finish">Finalizar y guardar</button></div>`;
}
async function finishRun() {
  const run = S.run; const end = nowIso();
  const c = runCounts(run); const anyRounds = Object.values(run.blockResults || {}).some(b => (b.rounds || 0) > 0 || (b.extraReps || 0) > 0);
  run.status = 'done'; run.endedAt = end; run.durationSec = Math.round((Date.parse(end) - Date.parse(run.startedAt)) / 1000);
  run.valid = c.done > 0 || anyRounds || num(run.metricValue) != null;
  try { await saveRun(true); await write(userCol().doc('active'), null, 'delete'); } catch (e) { return; }
  const id = run._id; closed.add(id); S.sessions = S.sessions.filter(x => x._id !== id).concat([Object.assign(clone(run), { _id: id })]); S.run = null; timers = {}; rest = null;
  const r = S.routines.find(x => x.id === run.routineId);
  const n = r ? sessionsFor(r).length + (run.valid && (run.routineVersion === (r.version || 1)) && !S.sessions.some(s => s._id === id && s.status === 'done') ? 1 : 0) : 0;
  toast(run.valid ? (r ? `Sesión guardada · ${Math.min(n, 12)}/12 de ${r.name}` : 'Sesión guardada') : 'Sesión guardada sin registros: no suma al 0/12.', 4500);
  S.hist = { mode: 'detail', id, cmp: '' }; S.view = 'historial'; location.hash = '#historial';
}

/* ---------- Historial ---------- */
function viewHistory(main) {
  const done = S.sessions.filter(s => s.status === 'done').sort((a, b) => (b.endedAt || '').localeCompare(a.endedAt || ''));
  if (S.hist.mode === 'detail') { const s = done.find(x => x._id === S.hist.id); if (s) return historyDetail(main, s); S.hist.mode = 'list'; }
  if (S.hist.mode === 'compare') return historyCompare(main, done);
  const prog = S.routines.map(r => `<div class="card"><b>${esc(r.name)}</b> <span class="small mute">versión ${r.version || 1}</span><div class="prog"><span>${Math.min(sessionsFor(r).length, 12)}/12</span><div class="bar"><i style="width:${Math.min(sessionsFor(r).length, 12) / 12 * 100}%"></i></div></div><button class="btn sm" data-act="edit" data-id="${esc(r.id)}">Ver qué podés mejorar</button></div>`).join('');
  main.innerHTML = `<section class="band"><div class="section-h"><h1>Historial</h1>${done.length ? '<button class="btn" data-act="hist-cmp">Comparar ejercicios</button>' : ''}</div>
    ${prog ? `<h2>Avance hacia las 12 sesiones</h2><div class="cards">${prog}</div>` : ''}
    <h2 style="margin-top:20px">Sesiones</h2>
    ${done.length ? `<div class="hist">${done.map(s => { const c = runCounts(s); return `<article class="card hcard"><div><b>${esc(s.routineName)}</b> <span class="small mute">v${s.routineVersion || 1}</span><div class="small mute">${esc(fmtDate(s.endedAt))} · ${esc(fmtDur(s.durationSec))} · ${c.done}/${c.tot} ejercicios${s.valid ? '' : ' · no suma al 0/12'}</div></div><button class="btn sm" data-act="hist-open" data-id="${esc(s._id)}">Ver</button></article>`; }).join('')}</div>` : '<p class="empty">Cuando termines tu primera sesión aparece acá, con la rutina tal como la hiciste.</p>'}</section>`;
}
function resultText(b, it, res) {
  if (!res) return '—';
  if (res.status === 'skipped') return 'Omitido';
  if (b.type === 'amrap') return res.status === 'done' ? 'Hecho' : '—';
  const sets = (res.sets || []).filter(x => x.done);
  if (!sets.length) return res.status === 'done' ? 'Completado' : '—';
  return sets.map(x => it.mode === 'time' ? `${x.time ?? '?'} s` : `${x.reps ?? '?'}${x.load != null ? '×' + x.load + ' kg' : ''}`).join(', ');
}
function historyDetail(main, s) {
  main.innerHTML = `<section class="band"><button class="btn sm" data-act="hist-back">← Historial</button>
    <h1 style="margin-top:12px">${esc(s.routineName)}</h1><p class="mute">${esc(fmtDate(s.endedAt))}, ${esc(fmtTime(s.startedAt))} · ${esc(fmtDur(s.durationSec))} · versión ${s.routineVersion || 1}</p>
    <p class="small mute">Copia de la rutina tal como se ejecutó. Si editás la rutina, esta sesión no cambia.</p>
    ${s.snapshot.blocks.map(b => `<div class="card" style="margin-bottom:12px"><h3>${esc(b.name)} ${b.type === 'amrap' ? `<span class="chip sig">AMRAP ${esc(b.timeLimitMin)} min</span>` : ''}</h3>
      ${b.type === 'amrap' ? `<p><b>${esc((s.blockResults[b.id] || {}).rounds ?? 0)} vueltas</b>${(s.blockResults[b.id] || {}).extraReps ? ` + ${esc(s.blockResults[b.id].extraReps)} reps` : ''} · objetivo ${esc(b.targetRounds ?? '—')}${(s.blockResults[b.id] || {}).note ? ` · ${esc(s.blockResults[b.id].note)}` : ''}</p>` : ''}
      <div class="scroll"><table class="stack"><thead><tr><th>Ejercicio</th><th>Planificado</th><th>Realizado</th><th>Notas</th></tr></thead><tbody>
      ${b.items.map(it => { const r = s.results[it.id]; return `<tr><td>${esc(exById(it.exId, it.exName).name)}</td><td>${esc(planLine(b, it))}</td><td>${esc(resultText(b, it, r))}</td><td>${esc((r && r.note) || '')}</td></tr>`; }).join('')}</tbody></table></div></div>`).join('')}
    ${s.snapshot.metric && s.snapshot.metric.label ? `<p>${esc(s.snapshot.metric.label)}: <b>${esc(s.metricValue ?? '—')} ${esc(s.snapshot.metric.unit || '')}</b></p>` : ''}
    ${s.notes ? `<p><b>Observaciones:</b> ${esc(s.notes)}</p>` : ''}
    <div class="row"><button class="btn go" data-act="repeat" data-id="${esc(s._id)}">Repetir esta sesión</button><button class="btn" data-act="hist-cmp">Comparar ejercicios</button></div></section>`;
}
function historyCompare(main, done) {
  const opts = new Map();
  done.forEach(s => s.snapshot.blocks.forEach(b => { if (b.type === 'amrap') opts.set('B|' + b.name + '|' + b.timeLimitMin, `Bloque · ${b.name} (AMRAP ${b.timeLimitMin} min)`); b.items.forEach(it => opts.set('E|' + it.exId, exById(it.exId, it.exName).name)); }));
  const k = S.hist.cmp || [...opts.keys()][0] || '';
  const rows = [];
  done.slice().reverse().forEach(s => s.snapshot.blocks.forEach(b => {
    if (k.startsWith('B|') && b.type === 'amrap' && 'B|' + b.name + '|' + b.timeLimitMin === k) rows.push({ s, cond: `AMRAP ${b.timeLimitMin} min · ${b.items.map(i => exById(i.exId, i.exName).name).join(' + ')}`, res: `${(s.blockResults[b.id] || {}).rounds ?? 0} vueltas` + ((s.blockResults[b.id] || {}).extraReps ? ` + ${s.blockResults[b.id].extraReps} reps` : '') });
    if (k.startsWith('E|')) b.items.filter(it => 'E|' + it.exId === k).forEach(it => rows.push({ s, cond: b.type === 'amrap' ? `Dentro de AMRAP ${b.timeLimitMin} min · ${it.mode === 'time' ? it.time + ' s' : it.reps + ' reps'}` : planLine(b, it).replace(/ · descanso.*/, ''), res: b.type === 'amrap' ? `${(s.blockResults[b.id] || {}).rounds ?? 0} vueltas del bloque` : resultText(b, it, s.results[it.id]) }));
  }));
  const groups = new Map(); rows.forEach(r => { if (!groups.has(r.cond)) groups.set(r.cond, []); groups.get(r.cond).push(r); });
  main.innerHTML = `<section class="band"><button class="btn sm" data-act="hist-back">← Historial</button><h1 style="margin-top:12px">Comparar</h1>
    <p class="mute">Solo se comparan sesiones con las mismas condiciones planificadas (mismas repeticiones, tiempo límite y ejercicios).</p>
    <label>Ejercicio o bloque<select id="cmpsel">${[...opts].map(([v, l]) => `<option value="${esc(v)}" ${v === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    ${[...groups].map(([cond, rs]) => `<div class="card" style="margin-top:12px"><h3>Condición: ${esc(cond)}</h3><div class="scroll"><table><thead><tr><th>Fecha</th><th>Rutina</th><th>Resultado</th></tr></thead><tbody>${rs.map(r => `<tr><td>${esc(fmtDate(r.s.endedAt))}</td><td>${esc(r.s.routineName)} v${r.s.routineVersion || 1}</td><td>${esc(r.res)}</td></tr>`).join('')}</tbody></table></div>${rs.length < 2 ? '<p class="small mute">Todavía hay una sola sesión en esta condición.</p>' : ''}</div>`).join('') || '<p class="empty">Sin registros para comparar.</p>'}</section>`;
  $('#cmpsel').onchange = e => { S.hist.cmp = e.target.value; render(); };
}

/* ---------- Catálogo (administración) ---------- */
function viewAdmin(main) {
  const rep = S.catalog.report; const a = S.adm;
  const list = allEx().filter(e => a.f === 'all' || (a.f === 'pend' && e.pending) || (a.f === 'novideo' && !/^https:/i.test(e.video || '')) || (a.f === 'noimg' && !e.image))
    .filter(e => !a.q || I.norm(e.name).includes(I.norm(a.q))).sort((x, y) => x.name.localeCompare(y.name, 'es'));
  main.innerHTML = `<section class="band"><h1>Catálogo compartido</h1><p class="mute">Solo administradores. El catálogo lo ven todas las cuentas; las rutinas y sesiones de cada persona son privadas.</p>
  <div class="admin-grid">
    <div class="card"><h3>Importar desde Google Sheets</h3><p class="small">Lee «1-RUTINAS FITNESS ISMA 2022-2023» en modo lectura: Biblioteca de ejercicios, Plantillas por objetivo, Planilla de Entrenamiento, YOGA y pestañas P.F.D. Las pestañas personales de Isma y Pao no se leen.</p>
      <label>ID de la planilla<input id="sid" value="${esc(SHEET_ID)}"></label>
      <div class="row" style="margin-top:10px"><button class="btn go" data-act="imp-sheet">Leer la planilla</button></div>
      <h3 style="margin-top:16px">Sin acceso al Sheet</h3><p class="small">Subí una exportación XLSX del libro completo, o archivos CSV con el nombre de cada pestaña (por ejemplo «Biblioteca de ejercicios.csv»).</p>
      <input type="file" id="impfile" accept=".xlsx,.csv" multiple aria-label="Archivo XLSX o CSV">
      <p class="small" id="impmsg" aria-live="polite">${esc(a.msg)}</p>
      ${a.parsed ? importPreview(a.parsed) : ''}</div>
    <div class="card"><h3>Estado</h3><p class="mute">Catálogo base incluido en la app: ${Object.keys(SEED.exercises).length} ejercicios y ${SEED.templates.length} plantillas de la planilla (sin registros personales). Una importación nueva lo complementa.</p>${rep && rep.exercises ? `<dl class="kv"><dt>Última importación</dt><dd>${esc(fmtDate(S.catalog.importedAt))} ${esc(fmtTime(S.catalog.importedAt))}</dd><dt>Ejercicios</dt><dd>${esc(rep.exercises)}</dd><dt>Plantillas</dt><dd>${esc(rep.templates)}</dd><dt>Pendientes de revisión</dt><dd>${allEx().filter(e => e.pending).length}</dd><dt>Con enlace de video</dt><dd>${allEx().filter(e => /^https:/i.test(e.video || '')).length}</dd><dt>Con imagen</dt><dd>${allEx().filter(e => e.image).length}</dd><dt>Pestañas leídas</dt><dd>${esc((rep.tabs || []).join(', '))}</dd></dl>` : '<p class="empty">La base de datos no tiene una importación propia: se usa el catálogo base.</p>'}
      <p class="small mute" style="margin-top:10px">La planilla no tiene imágenes incrustadas en las celdas: cada ejercicio usa la imagen de marcador hasta que subas una. Los enlaces de video e hipervínculos sí se recuperan.</p></div>
  </div>
  <div class="section-h"><h2>Ejercicios</h2><div class="row"><select id="af" style="width:auto"><option value="pend" ${a.f === 'pend' ? 'selected' : ''}>Pendientes de revisión</option><option value="novideo" ${a.f === 'novideo' ? 'selected' : ''}>Sin video</option><option value="noimg" ${a.f === 'noimg' ? 'selected' : ''}>Sin imagen</option><option value="all" ${a.f === 'all' ? 'selected' : ''}>Todos</option></select><input id="aq" type="search" placeholder="Buscar" style="width:auto" value="${esc(a.q)}"></div></div>
  <p class="small mute">${list.length} ejercicios</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Ejercicio</th><th>Zona</th><th>Músculos</th><th>Medios</th><th>Origen</th><th></th></tr></thead><tbody>
  ${list.slice(0, 200).map(e => `<tr><td>${esc(e.name)}${e.pending ? ' <span class="chip warn">Pendiente</span>' : ''}</td><td>${esc(e.zone || '—')}${e.zoneInferred ? ' <span class="small mute">(inferida)</span>' : ''}</td><td>${esc((e.muscles || []).join(', ') || '—')}</td><td>${/^https:/i.test(e.video || '') ? 'Video' : 'Video pendiente'} · ${e.image ? 'Imagen' : 'Marcador'}</td><td class="small">${esc((e.sources || []).slice(0, 2).map(s => `${s.tab}${s.row ? ' fila ' + s.row : ''}${s.col ? ' col ' + s.col : ''}`).join('; '))}${(e.sources || []).length > 2 ? ` y ${(e.sources.length - 2)} más` : ''}</td><td><button class="btn sm" data-act="adm-edit" data-id="${esc(e.id)}">Editar</button></td></tr>`).join('')}</tbody></table></div></section>`;
  $('#af').onchange = e => { a.f = e.target.value; render(); };
  $('#aq').oninput = e => { a.q = e.target.value; clearTimeout(viewAdmin.t); viewAdmin.t = setTimeout(() => { render(); const q = $('#aq'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 300); };
  $('#impfile').onchange = e => importFiles([...e.target.files]);
}
function importPreview(p) {
  const prev = S.catalog.exercises || {}; const keys = Object.keys(p.exercises);
  const nNew = keys.filter(k => !prev[k]).length; const size = JSON.stringify(p.exercises).length;
  return `<div class="notice" style="margin-top:10px"><b>Vista previa</b><dl class="kv"><dt>Pestañas</dt><dd>${esc(p.report.tabs.join(', '))}</dd><dt>Ejercicios</dt><dd>${keys.length} (${nNew} nuevos, ${keys.length - nNew} actualizados, sin duplicados)</dd><dt>Plantillas</dt><dd>${p.templates.length}</dd><dt>Pendientes de revisión</dt><dd>${p.report.pending}</dd><dt>Con video</dt><dd>${p.report.withVideo}</dd></dl>
  ${p.report.notes.length ? `<p class="small">${esc(p.report.notes.join(' '))}</p>` : ''}${size > 240000 ? '<p class="miss">El catálogo supera el tamaño de un documento.</p>' : ''}
  ${keys.length ? `<p class="small">Lo que completaste desde administración (imágenes, videos, músculos) se conserva.</p><button class="btn go" data-act="imp-save">Guardar en la base de datos</button>` : '<p class="miss">Este archivo no trae la pestaña «Biblioteca de ejercicios», así que no se puede guardar: reemplazaría el catálogo por uno vacío. Usá la planilla completa (botón «Leer la planilla») o su exportación XLSX.</p>'}</div>`;
}
async function importSheet() {
  const msg = t => { S.adm.msg = t; const m = $('#impmsg'); if (m) m.textContent = t; };
  const sid = ($('#sid') && $('#sid').value.trim()) || SHEET_ID;
  const mcp = await window.claude.use('mcp');
  if (!mcp) { msg('El conector de Google Sheets no está disponible en esta vista. Usá una exportación XLSX o CSV.'); return; }
  try {
    msg('Leyendo las pestañas de la planilla…');
    const call = async (input) => { const r = await mcp.callTool(SHEETS_SERVER, 'get_spreadsheet', input); return r && r.payload !== undefined ? r.payload : r; };
    const meta = I.gridsFromSheetsApi(await call({ spreadsheetId: sid, fields: ['sheets.properties.title'] }));
    const want = meta.map(g => g.title).filter(t => /^(biblioteca de ejercicios|plantillas por objetivo|planilla de entrenamiento|yoga)$/i.test(I.clean(t)) || /^p\.\s*f\.\s*d\./i.test(I.clean(t)));
    if (!want.length) { msg('No encontré las pestañas esperadas en esa planilla.'); return; }
    msg('Leyendo ' + want.length + ' pestañas con sus hipervínculos…');
    const payload = await call({ spreadsheetId: sid, includeGridData: true, ranges: want.map(t => `'${t.replace(/'/g, "''")}'!A1:R420`), fields: ['sheets.properties.title', 'sheets.data.startRow', 'sheets.data.startColumn', 'sheets.data.rowData.values.formattedValue', 'sheets.data.rowData.values.hyperlink', 'sheets.data.rowData.values.textFormatRuns.format.link'] });
    const grids = I.gridsFromSheetsApi(payload);
    S.adm.parsed = I.parse(grids); S.adm.parsed.source = { kind: 'sheet', spreadsheetId: sid };
    msg('Lectura lista. Revisá la vista previa y guardá.'); render();
  } catch (e) { msg('No se pudo leer la planilla' + (e && e.code ? ` (${e.code})` : '') + '. Si no tenés el conector, subí un XLSX o CSV.'); }
}
async function importFiles(files) {
  const msg = t => { S.adm.msg = t; const m = $('#impmsg'); if (m) m.textContent = t; };
  try {
    let grids = [];
    for (const f of files) {
      if (/\.csv$/i.test(f.name)) grids.push(I.gridFromCsv(f.name.replace(/\.csv$/i, '').replace(/^.*?-\s*(?=Biblioteca|Plantillas|Planilla|YOGA|P\.F\.D)/i, ''), await f.text()));
      else {
        msg('Cargando lector de XLSX…');
        if (!window.XLSX) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
        const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array', cellStyles: false });
        grids = grids.concat(I.gridsFromWorkbook(window.XLSX, wb));
      }
    }
    S.adm.parsed = I.parse(grids); S.adm.parsed.source = { kind: 'file', names: files.map(f => f.name) };
    msg('Archivo leído. Revisá la vista previa y guardá.'); render();
  } catch (e) { msg('No se pudo leer el archivo.'); }
}
async function importSave() {
  const p = S.adm.parsed; if (!p) return;
  if (!Object.keys(p.exercises || {}).length) { toast('No se guardó: el archivo no trae ejercicios.'); return; }
  try {
    await write(S.db.doc('catalog/sheet'), { exercises: p.exercises, report: p.report, importedAt: nowIso(), source: p.source || null });
    await write(S.db.doc('catalog/templates'), { templates: p.templates, importedAt: nowIso() });
    S.adm.parsed = null; S.adm.msg = 'Catálogo guardado: ' + p.report.exercises + ' ejercicios y ' + p.report.templates + ' plantillas.'; toast('Catálogo importado'); render();
  } catch (e) { }
}
async function adminEdit(id) {
  const e = exById(id); const assets = await window.claude.use('assets');
  openSheet(`<div class="shead"><h3>${esc(e.name)}</h3><button class="btn sm" data-x="close">Cerrar</button></div>
    <p class="small mute">Origen: ${esc((e.sources || []).map(s => `${s.tab}${s.row ? ' fila ' + s.row : ''}${s.col ? ' col ' + s.col : ''}`).join('; '))}</p>
    <form id="admf" style="display:grid;gap:10px">
    <div class="row"><img src="${imgOf(e)}" alt="" class="thumb" id="admimg"><div class="grow">${assets ? `<label>Imagen (JPG, PNG o WebP)<input type="file" id="admfile" accept="image/png,image/jpeg,image/webp,image/gif"></label>${e.image ? '<button type="button" class="btn sm" id="admrm">Quitar imagen</button>' : ''}` : '<p class="small mute">Subir imágenes requiere permiso de Editor.</p>'}</div></div>
    <label>Enlace de video (https)<input id="a-video" type="url" value="${esc(e.video || '')}" placeholder="https://youtu.be/…"></label>
    <label>Zona principal<input id="a-zone" value="${esc(e.zone || '')}"></label>
    <label>Zonas secundarias (separadas por coma)<input id="a-sec" value="${esc((e.secondary || []).join(', '))}"></label>
    <label>Músculos principales (separados por coma)<input id="a-mus" value="${esc((e.muscles || []).join(', '))}"></label>
    <label>Patrón de movimiento<input id="a-pat" value="${esc(e.pattern || '')}"></label>
    <label>Equipamiento (separado por coma)<input id="a-eq" value="${esc((e.equipment || []).join(', '))}"></label>
    <button class="btn go" type="submit">Guardar cambios</button></form>`);
  let image = e.image || '';
  $('#sheet').onclick = ev => { if (ev.target === $('#sheet') || ev.target.closest('[data-x=close]')) closeSheet(); };
  const fi = $('#admfile'); if (fi) fi.onchange = async () => { const f = fi.files[0]; if (!f) return; try { toast('Subiendo imagen…'); const r = await assets.upload(f); image = r.id; $('#admimg').src = '/_blob/' + encodeURIComponent(r.id); toast('Imagen lista: guardá los cambios'); } catch (err) { toast('No se pudo subir la imagen.'); } };
  const rm = $('#admrm'); if (rm) rm.onclick = () => { image = ''; $('#admimg').src = PH; };
  $('#admf').onsubmit = async ev => {
    ev.preventDefault();
    const sp = v => v.split(',').map(x => x.trim()).filter(Boolean);
    const vid = $('#a-video').value.trim();
    if (vid && !/^https:\/\//i.test(vid)) { toast('El enlace de video debe empezar con https://'); return; }
    const ov = { image, video: vid, zone: $('#a-zone').value.trim(), secondary: sp($('#a-sec').value), muscles: sp($('#a-mus').value), pattern: $('#a-pat').value.trim(), equipment: sp($('#a-eq').value), reviewedAt: nowIso() };
    try { if (S.adminDocExists) await write(S.db.doc('catalog/admin'), { overrides: { [id]: ov } }, 'update'); else { await write(S.db.doc('catalog/admin'), { overrides: Object.assign({}, S.overrides, { [id]: ov }) }); S.adminDocExists = true; } closeSheet(); toast('Ejercicio actualizado'); }
    catch (err) { }
  };
}


/* ---------- Relojes: cronómetro, temporizador e intervalos ---------- */
const PRESETS = [
  { id: 'tabata', name: 'Tabata', work: 20, rest: 10, rounds: 8 },
  { id: 'hiit30', name: 'HIIT 30/30', work: 30, rest: 30, rounds: 10 },
  { id: 'hiit40', name: 'HIIT 40/20', work: 40, rest: 20, rounds: 8 },
  { id: 'emom', name: 'EMOM 1 min', work: 60, rest: 0, rounds: 10 }
];
const CLK = {
  mode: 'interval',
  sw: { run: false, start: 0, acc: 0, laps: [] },
  tm: { set: 60, left: 60000, run: false, end: 0 },
  iv: { name: 'Tabata', work: 20, rest: 10, rounds: 8, prep: 10, seq: null, sets: 1, setRest: 0, steps: [], idx: -1, run: false, phase: 'idle', round: 0, left: 0, end: 0, lastBeep: -1 }
};
let audio = null;
function beep(freq = 880, ms = 160, quiet) {
  try { if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = freq; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(0.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000); o.start(); o.stop(audio.currentTime + ms / 1000); } catch (e) { }
  if (!quiet) try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { }
}
/* Señales de etapa: tono + vibración + voz, distintas para trabajo, descanso y pausa. */
const SND = Object.assign({ beep: true, voice: true, tick: true }, (() => { try { return JSON.parse(localStorage.getItem('meliora.sound') || '{}'); } catch (e) { return {}; } })());
const saveSnd = () => { try { localStorage.setItem('meliora.sound', JSON.stringify(SND)); } catch (e) { } };
const CUES = {
  prep: { tones: [[660, 120, 0]], vib: [120], say: 'Preparate' },
  work: { tones: [[988, 110, 0], [988, 110, 170], [1319, 260, 340]], vib: [200, 80, 200, 80, 300], say: 'Trabajo' },
  rest: { tones: [[523, 520, 0]], vib: [600], say: 'Descanso' },
  pause: { tones: [[784, 220, 0], [523, 420, 260], [784, 220, 820], [523, 420, 1080]], vib: [300, 150, 300, 150, 300], say: 'Pausa' },
  count: { tones: [[740, 90, 0]], vib: [60] },
  done: { tones: [[784, 160, 0], [988, 160, 180], [1319, 420, 360]], vib: [200, 100, 200, 100, 600], say: 'Terminado' }
};
/* Tic de cada segundo: agudo en trabajo, grave en descanso o pausa. */
function secTick(kind, holder, secLeft) {
  if (holder.lastTick === secLeft) return; holder.lastTick = secLeft;
  if (secLeft <= 3 && secLeft > 0 && kind !== 'neutral') return; // los últimos 3 s suenan con la cuenta regresiva
  window.__melioraTicks = (window.__melioraTicks || 0) + 1;
  if (!SND.beep || !SND.tick) return;
  beep(kind === 'work' ? 1250 : kind === 'rest' ? 620 : 900, 28, true);
}
let voiceES = null;
function pickVoice() { try { const v = speechSynthesis.getVoices(); voiceES = v.find(x => /es[-_](AR|419|US|MX)/i.test(x.lang)) || v.find(x => /^es/i.test(x.lang)) || null; } catch (e) { } }
try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch (e) { }
function speak(text) {
  if (!SND.voice || !text) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = voiceES ? voiceES.lang : 'es-AR'; if (voiceES) u.voice = voiceES; u.rate = 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { }
}
function cue(kind, say) {
  const c = CUES[kind]; if (!c) return;
  (window.__melioraCues = window.__melioraCues || []).push(kind + (say ? ':' + say : ''));
  if (SND.beep) c.tones.forEach(([f, ms, at]) => setTimeout(() => beep(f, ms, true), at));
  try { navigator.vibrate && navigator.vibrate(c.vib); } catch (e) { }
  if (kind !== 'count') speak(say === undefined ? c.say : say);
}
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { }
}
function anyTimerRunning() { return CLK.iv.run || CLK.tm.run || CLK.sw.run || !!rest || Object.values(timers).some(t => t.running); }
function wakeAudio() { try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { } }
const userPresets = () => ((S.clocks && S.clocks.presets) || []);
const fmtClock = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const fmtSw = ms => { const t = Math.max(0, ms); const m = Math.floor(t / 60000), s = Math.floor(t % 60000 / 1000), c = Math.floor(t % 1000 / 10); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`; };
const PHASE = { idle: 'Listo', prep: 'Preparate', work: 'Trabajo', rest: 'Descanso', done: '¡Terminado!' };
const FL = window.MelioraFatLoss;
function buildSteps(iv) {
  const base = iv.seq && iv.seq.length ? iv.seq : [{ l: 'Trabajo', s: iv.work, k: 'work' }, { l: 'Descanso', s: iv.rest, k: 'rest' }];
  const out = []; const sets = Math.max(1, iv.sets || 1);
  for (let st = 1; st <= sets; st++) {
    for (let r = 1; r <= iv.rounds; r++) base.forEach(x => { if (x.s > 0) out.push({ l: x.l, s: x.s, k: x.k, round: r, set: st }); });
    if (!(iv.seq && iv.seq.length)) while (out.length && out[out.length - 1].k === 'rest') out.pop();
    if (st < sets && iv.setRest > 0) out.push({ l: 'Pausa entre bloques', s: iv.setRest, k: 'rest', round: iv.rounds, set: st });
  }
  return out;
}
function ivTotal(iv) { return buildSteps(iv).reduce((a, x) => a + x.s, 0); }
function ivDescribe(iv) {
  const body = iv.seq && iv.seq.length ? `${iv.seq.map(x => `${x.s} s ${x.l.toLowerCase()}`).join(' / ')} × ${iv.rounds}` : `${iv.rounds} rondas de ${iv.work} s trabajo / ${iv.rest} s descanso`;
  return `${iv.name}: ${body}${iv.sets > 1 ? ` · ${iv.sets} bloques${iv.setRest ? ` con ${fmtDur(iv.setRest)} de pausa` : ''}` : ''} · total ${fmtDur(ivTotal(iv))}`;
}
const ivClocks = () => PRESETS.concat(userPresets(), FL.POST.map(p => Object.assign({ id: 'fl:' + p.id }, p.clock)), FL.DURING.flatMap(g => g.items).filter(m => m.clock).map(m => Object.assign({ id: 'fl:' + m.id }, m.clock)));
function loadIv(p) { Object.assign(CLK.iv, { name: p.name, work: p.work || (p.seq ? p.seq[0].s : 20), rest: p.rest || 0, rounds: p.rounds || 1, seq: p.seq ? p.seq.map(x => Object.assign({}, x)) : null, sets: p.sets || 1, setRest: p.setRest || 0, run: false, phase: 'idle', round: 0, idx: -1 }); }
const presetLabel = p => p.seq || String(p.id).startsWith("fl:") ? p.name : `${p.name} · ${p.work}/${p.rest} ×${p.rounds}`;
function clockHtml(inSheet) {
  const m = CLK.mode; const iv = CLK.iv;
  let disp = '', sub = '', ctr = '', cfg = '';
  if (m === 'stop') {
    const sw = CLK.sw; const t = sw.acc + (sw.run ? Date.now() - sw.start : 0);
    disp = fmtSw(t); sub = sw.laps.length ? `${sw.laps.length} vueltas marcadas` : 'Cronómetro';
    ctr = `<button class="btn go" data-act="sw-go">${sw.run ? 'Pausar' : t ? 'Seguir' : 'Iniciar'}</button><button class="btn" data-act="sw-lap" ${sw.run ? '' : 'disabled'}>Vuelta</button><button class="btn" data-act="sw-reset">Reiniciar</button>`;
    cfg = sw.laps.length ? `<ol class="laps">${sw.laps.map((l, i) => `<li><span>Vuelta ${i + 1}</span><span>${fmtSw(l - (sw.laps[i - 1] || 0))}</span><span class="mute">${fmtSw(l)}</span></li>`).reverse().join('')}</ol>` : '';
  } else if (m === 'timer') {
    const tm = CLK.tm; disp = fmtClock(tm.run ? tm.end - Date.now() : tm.left); sub = 'Temporizador';
    ctr = `<button class="btn go" data-act="tm-go">${tm.run ? 'Pausar' : 'Iniciar'}</button><button class="btn" data-act="tm-reset">Reiniciar</button>`;
    cfg = `<div class="row" style="justify-content:center">${[30, 60, 90, 120, 180, 300].map(s => `<button class="btn sm" data-act="tm-set" data-s="${s}">${s < 60 ? s + ' s' : s / 60 + ' min'}</button>`).join('')}</div>
      <div class="filters" style="margin-top:10px"><label>Minutos<input type="number" min="0" max="180" inputmode="numeric" data-clk="tm-min" value="${Math.floor(tm.set / 60)}"></label><label>Segundos<input type="number" min="0" max="59" inputmode="numeric" data-clk="tm-sec" value="${tm.set % 60}"></label></div>`;
  } else {
    const left = iv.run ? iv.end - Date.now() : iv.left;
    const first = buildSteps(iv)[0]; const cur = iv.steps[iv.idx];
    disp = iv.phase === 'idle' ? fmtClock((first ? first.s : 0) * 1000) : iv.phase === 'done' ? '00:00' : fmtClock(left);
    sub = iv.phase === 'idle' ? ivDescribe(iv) : iv.phase === 'prep' || iv.phase === 'done' || !cur ? PHASE[iv.phase] : `${cur.l} · ronda ${cur.round} de ${iv.rounds}${iv.sets > 1 ? ` · bloque ${cur.set} de ${iv.sets}` : ''}`;
    ctr = `<button class="btn go" data-act="iv-go">${iv.run ? 'Pausar' : iv.phase === 'idle' || iv.phase === 'done' ? 'Iniciar' : 'Seguir'}</button><button class="btn" data-act="iv-reset">Reiniciar</button>`;
    const pre = PRESETS.concat(userPresets());
    const chip = p => `<button class="btn sm ${iv.name === p.name ? 'dark' : ''}" data-act="iv-preset" data-id="${esc(p.id)}">${esc(presetLabel(p))}</button>`;
    cfg = `<div class="chips" style="justify-content:center;margin:6px 0 8px">${pre.map(chip).join('')}</div>
      <details class="flpre" ${iv.name && ivClocks().some(p => p.id.startsWith('fl:') && p.name === iv.name) ? 'open' : ''}><summary>HIIT post entrenamiento · descenso de grasa</summary><div class="chips" style="justify-content:center;margin:8px 0">${ivClocks().filter(p => p.id.startsWith('fl:')).map(chip).join('')}</div></details>
      ${iv.seq ? `<p class="small mute" style="text-align:center">Secuencia de cada ronda: ${esc(iv.seq.map(x => `${x.l} ${x.s} s`).join(' → '))}. Si cambiás trabajo o descanso pasa a ser un reloj simple.</p>` : ''}
      <div class="filters" style="grid-template-columns:repeat(auto-fit,minmax(90px,1fr))"><label>Trabajo (s)<input type="number" min="1" inputmode="numeric" data-clk="work" value="${iv.work}"></label><label>Descanso (s)<input type="number" min="0" inputmode="numeric" data-clk="rest" value="${iv.rest}"></label><label>Rondas<input type="number" min="1" inputmode="numeric" data-clk="rounds" value="${iv.rounds}"></label><label>Bloques<input type="number" min="1" inputmode="numeric" data-clk="sets" value="${iv.sets || 1}"></label><label>Pausa entre bloques (s)<input type="number" min="0" inputmode="numeric" data-clk="setRest" value="${iv.setRest || 0}"></label><label>Preparación (s)<input type="number" min="0" inputmode="numeric" data-clk="prep" value="${iv.prep}"></label></div>
      <div class="row" style="margin-top:10px"><input data-clk="pname" placeholder="Nombre para guardar (ej.: Mi HIIT 45/15)" maxlength="30" class="grow" style="width:auto"><button class="btn sm" data-act="iv-save">Guardar reloj</button></div>
      ${userPresets().length ? `<p class="small mute" style="margin-top:6px">Tus relojes: ${userPresets().map(p => `${esc(p.name)} <button class="btn sm ghost" data-act="iv-del" data-id="${esc(p.id)}" aria-label="Borrar ${esc(p.name)}">✕</button>`).join(' ')}</p>` : ''}`;
  }
  const curSt = iv.steps[iv.idx]; const phaseCls = m === 'interval' ? 'ph-' + (iv.phase === 'rest' && curSt && /pausa/i.test(curSt.l) ? 'pause' : iv.phase) : '';
  return `<div class="clock-ui ${phaseCls}" id="clk">
    <div class="seg" role="tablist" aria-label="Tipo de reloj" style="display:flex;margin:0 auto 12px;max-width:440px">${[['stop', 'Cronómetro'], ['timer', 'Temporizador'], ['interval', 'Intervalos']].map(([k, l]) => `<button role="tab" aria-selected="${m === k}" class="grow ${m === k ? 'on' : ''}" data-act="clk-mode" data-m="${k}">${l}</button>`).join('')}</div>
    <div class="clkface"><div class="clkdisp" id="clk-disp" aria-live="off">${disp}</div><div class="clksub" id="clk-sub">${esc(sub)}</div>${m === 'interval' && iv.phase !== 'idle' ? `<div class="bar" style="margin-top:10px"><i id="clk-bar" style="width:0%"></i></div>` : ''}</div>
    <div class="row" style="justify-content:center;margin:14px 0">${ctr}</div>
    <div class="row sndrow" style="justify-content:center;margin:-4px 0 12px"><button class="btn sm ${SND.beep ? 'dark' : ''}" data-act="snd" data-k="beep" aria-pressed="${SND.beep}">${SND.beep ? '🔊' : '🔈'} Sonidos</button><button class="btn sm ${SND.voice ? 'dark' : ''}" data-act="snd" data-k="voice" aria-pressed="${SND.voice}">🗣 Voz</button><button class="btn sm ${SND.tick ? 'dark' : ''}" data-act="snd" data-k="tick" aria-pressed="${SND.tick}">⏱ Tic cada segundo</button><button class="btn sm ghost" data-act="snd-test">Probar sonidos</button></div>${cfg}</div>`;
}
function renderClock() { const box = $('#clockbox'); if (box) box.innerHTML = clockHtml(); const sh = $('#sheet .clocksheet'); if (sh) sh.innerHTML = clockHtml(true); }
function viewClock(main) {
  main.innerHTML = `<section class="band" style="max-width:760px"><h1>Relojes</h1><p class="mute">Cronómetro, temporizador e intervalos con presets como Tabata (20 s de trabajo por 10 de descanso) o HIIT 30/30. Suena un pitido en cada cambio cuando el dispositivo lo permite. Los intervalados para descenso de grasa (Gibala, Wingate, Bangsbo…) están en <a href="#metodos">Métodos</a>.</p><div id="clockbox"></div></section>`;
  renderClock();
}
function ivStartPhase(phase, now) {
  const iv = CLK.iv; iv.phase = phase;
  const dur = phase === 'prep' ? iv.prep : 0;
  iv.end = now + dur * 1000; iv.left = dur * 1000; iv.lastBeep = -1; iv.lastTick = Math.ceil(dur);
  if (phase === 'prep') cue('prep');
  if (phase === 'done') { iv.idx = iv.steps.length; cue('done'); }
}
function ivGoStep(i, now) {
  const iv = CLK.iv; const st = iv.steps[i];
  if (!st) { ivStartPhase('done', now); iv.run = false; return; }
  iv.idx = i; iv.phase = st.k; iv.round = st.round; iv.end = now + st.s * 1000; iv.left = st.s * 1000; iv.lastBeep = -1; iv.lastTick = Math.ceil(st.s);
  const isPause = /pausa/i.test(st.l); const generic = st.l === 'Trabajo' || st.l === 'Descanso';
  cue(st.k === 'work' ? 'work' : isPause ? 'pause' : 'rest', generic ? undefined : st.l);
}
function ivElapsed(iv, now) { let e = 0; for (let i = 0; i < iv.idx && i < iv.steps.length; i++) e += iv.steps[i].s * 1000; const st = iv.steps[iv.idx]; if (st && iv.phase !== 'prep') e += st.s * 1000 - (iv.run ? iv.end - now : iv.left); return e; }
function clockTick() {
  const now = Date.now(); const iv = CLK.iv; let changed = false;
  if (iv.run) {
    let guard = 0;
    while (iv.run && now >= iv.end && guard++ < 2000) { if (iv.phase === 'prep') ivGoStep(0, iv.end); else ivGoStep(iv.idx + 1, iv.end); changed = true; }
    const secLeft = Math.ceil((iv.end - now) / 1000);
    if (iv.run && secLeft > 0) secTick(iv.phase === 'work' ? 'work' : 'rest', iv, secLeft);
    if (iv.run && secLeft <= 3 && secLeft > 0 && iv.lastBeep !== secLeft) { iv.lastBeep = secLeft; cue('count'); }
  }
  const sw = CLK.sw; if (sw.run) secTick('neutral', sw, Math.floor((sw.acc + now - sw.start) / 1000));
  const tm = CLK.tm;
  if (tm.run) { const sl = Math.ceil((tm.end - now) / 1000); if (sl > 0) secTick('work', tm, sl); if (sl <= 3 && sl > 0 && tm.lastBeep !== sl) { tm.lastBeep = sl; cue('count'); } }
  if (tm.run && now >= tm.end) { tm.run = false; tm.left = 0; changed = true; cue('done', 'Tiempo'); toast('¡Tiempo!'); keepAwake(anyTimerRunning()); }
  if (!$('#clk')) return;
  if (changed) { renderClock(); return; }
  const d = $('#clk-disp'); if (!d) return;
  if (CLK.mode === 'stop') d.textContent = fmtSw(CLK.sw.acc + (CLK.sw.run ? now - CLK.sw.start : 0));
  else if (CLK.mode === 'timer') d.textContent = fmtClock(tm.run ? tm.end - now : tm.left);
  else if (iv.phase !== 'idle' && iv.phase !== 'done') {
    d.textContent = fmtClock(iv.run ? iv.end - now : iv.left);
    const b = $('#clk-bar'); if (b) { const tot = ivTotal(iv) * 1000 || 1; b.style.width = Math.max(0, Math.min(100, ivElapsed(iv, now) / tot * 100)) + '%'; }
  }
}
function openClockSheet() { openSheet(`<div class="shead"><h3>Reloj</h3><button class="btn sm" data-act="close-sheet">Cerrar</button></div><div class="clocksheet">${clockHtml(true)}</div>`); }
Object.assign(ACT_EXTRA, {
  'clk-mode': b => { CLK.mode = b.dataset.m; renderClock(); },
  'snd': b => { const k = b.dataset.k; SND[k] = !SND[k]; saveSnd(); renderClock(); },
  'snd-test': () => { wakeAudio(); cue('work'); setTimeout(() => cue('rest'), 1600); setTimeout(() => cue('pause'), 3200); },
  'open-clock': () => openClockSheet(),
  'sw-go': () => { const sw = CLK.sw; if (sw.run) { sw.acc += Date.now() - sw.start; sw.run = false; } else { sw.start = Date.now(); sw.run = true; } renderClock(); },
  'sw-lap': () => { const sw = CLK.sw; sw.laps.push(sw.acc + Date.now() - sw.start); renderClock(); },
  'sw-reset': () => { CLK.sw = { run: false, start: 0, acc: 0, laps: [] }; renderClock(); },
  'tm-set': b => { const tm = CLK.tm; tm.set = +b.dataset.s; tm.left = tm.set * 1000; tm.run = false; renderClock(); },
  'tm-go': () => { wakeAudio(); setTimeout(() => keepAwake(anyTimerRunning()), 0); const tm = CLK.tm; tm.lastBeep = -1; if (tm.run) { tm.left = Math.max(0, tm.end - Date.now()); tm.run = false; } else { if (!tm.left) tm.left = tm.set * 1000; tm.end = Date.now() + tm.left; tm.run = true; tm.lastTick = Math.ceil(tm.left / 1000); } renderClock(); },
  'tm-reset': () => { const tm = CLK.tm; tm.run = false; tm.left = tm.set * 1000; renderClock(); },
  'iv-preset': b => { const p = ivClocks().find(x => x.id === b.dataset.id); if (!p) return; loadIv(p); renderClock(); },
  'iv-go': () => { wakeAudio(); setTimeout(() => keepAwake(anyTimerRunning()), 0); const iv = CLK.iv; if (iv.run) { iv.left = Math.max(0, iv.end - Date.now()); iv.run = false; } else if (iv.phase === 'idle' || iv.phase === 'done') { iv.steps = buildSteps(iv); iv.idx = -1; iv.round = 0; iv.run = true; if (!iv.steps.length) { iv.run = false; toast('Configurá al menos un tiempo de trabajo'); } else if (iv.prep > 0) ivStartPhase('prep', Date.now()); else ivGoStep(0, Date.now()); } else { iv.end = Date.now() + iv.left; iv.run = true; } renderClock(); },
  'iv-reset': () => { Object.assign(CLK.iv, { run: false, phase: 'idle', round: 0, idx: -1 }); renderClock(); },
  'iv-save': async () => { const iv = CLK.iv; const name = ($('[data-clk=pname]') || {}).value || `${iv.work}/${iv.rest} ×${iv.rounds}`; const p = { id: 'u' + gid(), name: name.trim().slice(0, 30), work: iv.work, rest: iv.rest, rounds: iv.rounds }; if (iv.seq) p.seq = iv.seq; if (iv.sets > 1) { p.sets = iv.sets; p.setRest = iv.setRest; } const list = userPresets().concat([p]); try { await write(userCol().doc('clocks'), { kind: 'clocks', presets: list }); S.clocks = { presets: list }; iv.name = p.name; toast('Reloj guardado'); renderClock(); } catch (e) { } },
  'iv-del': async b => { const list = userPresets().filter(p => p.id !== b.dataset.id); try { await write(userCol().doc('clocks'), { kind: 'clocks', presets: list }); S.clocks = { presets: list }; renderClock(); } catch (e) { } }
});
document.addEventListener('input', e => {
  const t = e.target; const k = t.dataset && t.dataset.clk; if (!k || k === 'pname') return;
  const v = Math.max(0, Math.round(num(t.value) || 0));
  if (k === 'tm-min' || k === 'tm-sec') { const tm = CLK.tm; const mm = k === 'tm-min' ? v : Math.floor(tm.set / 60), ss = k === 'tm-sec' ? Math.min(59, v) : tm.set % 60; tm.set = mm * 60 + ss; if (!tm.run) tm.left = tm.set * 1000; const d = $('#clk-disp'); if (d && !tm.run) d.textContent = fmtClock(tm.left); return; }
  const iv = CLK.iv; if (iv.run) return; iv[k] = k === 'rounds' || k === 'work' || k === 'sets' ? Math.max(1, v) : v; iv.phase = 'idle';
  if (k === 'work' || k === 'rest') { iv.seq = null; iv.name = 'Personalizado'; } else if (k !== 'prep' && !iv.name.endsWith('(ajustado)') && iv.name !== 'Personalizado') iv.name += ' (ajustado)';
  const s = $('#clk-sub'); if (s) s.textContent = ivDescribe(iv); const first = buildSteps(iv)[0]; const d = $('#clk-disp'); if (d) d.textContent = fmtClock((first ? first.s : 0) * 1000);
});

/* ---------- Agenda y calendario ---------- */
const pad2 = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayKey = () => dayKey(new Date());
const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const agendaItems = () => ((S.agenda && S.agenda.items) || []);
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function doneByDay() { const m = {}; S.sessions.filter(s => s.status === 'done' && s.endedAt).forEach(s => { const k = dayKey(new Date(s.endedAt)); (m[k] = m[k] || []).push(s); }); return m; }
function routineName(id) { const r = S.routines.find(x => x.id === id); return r ? r.name : 'Rutina eliminada'; }
function itemTitle(it) { if (it.tpl) { const t = allTpls().find(x => x.id === it.tpl); return t ? t.name : it.tpl; } if (it.title) return it.title; if (!it.method) return routineName(it.routineId); const m = FL.byId(it.method); return `${m ? m.name : it.method}${it.eq ? ` (${it.eq})` : ''}${it.routineId ? ' · ' + routineName(it.routineId) : ''}`; }
function itemDone(it, dn) { return !!it.done || (!!it.routineId && (dn || []).some(s => s.routineId === it.routineId)); }
function itemBtns(it, dn, sm) {
  const r = it.routineId && S.routines.find(x => x.id === it.routineId); const hecho = itemDone(it, dn); const z = sm ? 'sm ' : '';
  return `${hecho ? `<span class="chip" style="color:var(--ok)">Hecho</span>` : ''}${r && !hecho ? `<button class="btn ${z}go" data-act="start" data-id="${esc(r.id)}">${sm ? 'Comenzar' : 'Comenzar sesión'}</button>` : ''}${it.method ? `<button class="btn ${z}" data-act="fl-open" data-id="${esc(it.method)}">Ver método</button>` : ''}${it.tpl && !hecho ? `<button class="btn ${z}go" data-act="use-tpl" data-id="${esc(it.tpl)}">Usar plantilla</button>` : ''}${(it.method || it.tpl || it.title) && !it.routineId ? `<button class="btn ${z}${hecho ? 'ghost' : ''}" data-act="ag-done" data-id="${esc(it.id)}">${hecho ? 'Desmarcar' : 'Marcar hecho'}</button>` : ''}`;
}
/* Semana tipo del «Calendario de entrenamiento 2025-2026» de la planilla. Se asigna por contenido: el «Día 3 D.C.-D.R.» del calendario es la pestaña P.F.D.4 y el «Día 4 Tracción-Empuje» es P.F.D.5. */
const WEEK = [
  { tpl: 'pfd1', short: 'Plenitud D. rodilla-D. cadera' }, { tpl: 'pfd2', short: 'Plenitud Empuje-Tracción' },
  { title: 'Sprint Quest', short: 'Sprint', note: 'Velocidad: series cortas de carrera o bici' },
  { tpl: 'pfd4', short: 'Plenitud D. cadera-D. rodilla' }, { tpl: 'pfd5', short: 'Plenitud Tracción-Empuje' },
  { title: 'Sprint Quest', short: 'Sprint', note: 'Velocidad: series cortas de carrera o bici' },
  { title: 'Running Quest', short: 'Running', note: 'Carrera continua a ritmo cómodo' }];
const mondayOf = k => { const d = parseDay(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayKey(d); };
function viewAgenda(main) {
  const now = new Date(); if (!S.cal) S.cal = { y: now.getFullYear(), m: now.getMonth(), sel: todayKey() };
  const { y, m, sel } = S.cal; const first = new Date(y, m, 1); const offset = (first.getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
  const plans = {}; agendaItems().forEach(it => { (plans[it.date] = plans[it.date] || []).push(it); });
  const done = doneByDay(); const tk = todayKey();
  let cells = ''; for (let i = 0; i < offset; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const k = `${y}-${pad2(m + 1)}-${pad2(d)}`; const p = plans[k] || [], dn = done[k] || [];
    cells += `<button class="cday ${k === sel ? 'sel' : ''} ${k === tk ? 'today' : ''}" data-act="cal-day" data-k="${k}" aria-label="${d} de ${MONTHS[m]}${p.length ? `, ${p.length} planificado` : ''}${dn.length ? `, ${dn.length} hecho` : ''}"><b>${d}</b><span class="cdots">${p.map(x => `<i class="dp ${itemDone(x, dn) ? 'ok' : ''}"></i>`).join('')}${dn.filter(s => !p.some(x => x.routineId === s.routineId)).map(() => '<i class="dd"></i>').join('')}</span></button>`;
  }
  const selPlans = (plans[sel] || []).slice().sort((a, b) => (a.time || '').localeCompare(b.time || '')); const selDone = done[sel] || [];
  const upcoming = agendaItems().filter(it => it.date >= tk).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 10);
  main.innerHTML = `<section class="band"><h1>Agenda</h1><p class="mute">Planificá qué rutina hacés cada día. Lo que entrenás se marca solo en el calendario. ¿Buscás bajar grasa? Cargá el <a href="#metodos">plan de 6 meses</a>.</p>
  <div class="agrid"><div class="card">
    <div class="row" style="justify-content:space-between"><button class="btn sm icon" data-act="cal-mv" data-d="-1" aria-label="Mes anterior">‹</button><h2 style="margin:0">${MONTHS[m]} ${y}</h2><button class="btn sm icon" data-act="cal-mv" data-d="1" aria-label="Mes siguiente">›</button></div>
    <div class="cal"><span class="cw">L</span><span class="cw">M</span><span class="cw">M</span><span class="cw">J</span><span class="cw">V</span><span class="cw">S</span><span class="cw">D</span>${cells}</div>
    <div class="legend"><span><i style="background:var(--sig)"></i>Planificado</span><span><i style="background:var(--ok)"></i>Entrenado</span><button class="btn sm ghost" data-act="cal-today">Hoy</button></div></div>
  <div class="card"><h3>${esc(parseDay(sel).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
    ${selPlans.length ? selPlans.map(it => `<div class="amitem" style="grid-template-columns:minmax(0,1fr)"><div><b>${esc(it.time || 'Sin hora')} · ${esc(itemTitle(it))}</b>${it.note ? `<div class="small mute">${esc(it.note)}</div>` : ''}</div><div class="row" style="gap:4px">${itemBtns(it, selDone, 'sm')}<button class="btn sm" data-act="ag-del" data-id="${esc(it.id)}" aria-label="Quitar de la agenda">Quitar</button></div></div>`).join('') : '<p class="small mute">Nada planificado este día.</p>'}
    ${selDone.length ? `<h4>Entrenado</h4>${selDone.map(s => `<p class="small"><button class="btn sm" data-act="hist-open" data-id="${esc(s._id)}" data-go="1">Ver</button> ${esc(s.routineName)} · ${esc(fmtTime(s.startedAt))} · ${esc(fmtDur(s.durationSec))}</p>`).join('')}` : ''}
    <h4 style="margin-top:14px">Semana tipo de tu calendario</h4>
    <form id="wkf" style="display:grid;gap:8px"><p class="small mute">${WEEK.map((d, i) => `${'LMMJVSD'[i]}: ${esc(d.short)}`).join(' · ')}</p>
      <div class="filters"><label>Desde el lunes<input type="date" id="wk-s" value="${esc(mondayOf(sel))}" required></label><label>Semanas<select id="wk-n"><option>4</option><option>8</option><option>12</option></select></label><label>Hora<input type="time" id="wk-t"></label></div>
      <button class="btn" type="submit">Cargar semana tipo</button></form>
    <h4 style="margin-top:14px">Planificar</h4>
    ${S.routines.length ? `<form id="agf" style="display:grid;gap:8px"><label>Rutina<select id="ag-r">${S.routines.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label>
      <div class="filters"><label>Hora<input type="time" id="ag-t"></label><label>Repetir<select id="ag-w"><option value="1">Solo este día</option><option value="4">Cada semana, 4 semanas</option><option value="8">Cada semana, 8 semanas</option><option value="12">Cada semana, 12 semanas</option></select></label></div>
      <label>Nota<input id="ag-n" maxlength="80" placeholder="Ej.: gimnasio, con banda elástica"></label><button class="btn go" type="submit">Agregar a la agenda</button></form>` : '<p class="small mute">Guardá una rutina para poder planificarla. <a href="#armar">Armar</a></p>'}
  </div></div>
  <h2 style="margin-top:20px">Próximos entrenamientos</h2>
  ${upcoming.length ? `<div class="hist">${upcoming.map(it => `<div class="card hcard"><div><b>${esc(itemTitle(it))}</b><div class="small mute">${esc(parseDay(it.date).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'short' }))}${it.time ? ' · ' + esc(it.time) : ''}${it.note ? ' · ' + esc(it.note) : ''}</div></div><button class="btn sm" data-act="cal-day" data-k="${esc(it.date)}">Ver día</button></div>`).join('')}</div>` : '<p class="empty">No tenés entrenamientos planificados.</p>'}</section>`;
  const wf = $('#wkf'); if (wf) wf.onsubmit = async ev => {
    ev.preventDefault(); const start = mondayOf($('#wk-s').value); const n = +$('#wk-n').value; const tm = $('#wk-t').value || ''; const base = parseDay(start); const add = [];
    for (let w = 0; w < n; w++) WEEK.forEach((x, i) => { const d = new Date(base); d.setDate(d.getDate() + 7 * w + i); const it = { id: 'a' + gid(), date: dayKey(d), time: tm, plan: 'wk', note: `Semana ${w + 1}` }; if (x.tpl) it.tpl = x.tpl; else { it.title = x.title; it.note += ' · ' + x.note; } add.push(it); });
    const end = dayKey(new Date(base.getTime() + n * 7 * 864e5));
    const items = agendaItems().filter(it => !(it.plan === 'wk' && it.date >= start && it.date < end)).concat(add);
    try { await write(userCol().doc('agenda'), { kind: 'agenda', items }); S.agenda = { items }; toast(`Semana tipo cargada: ${add.length} días`); render(); } catch (e) { }
  };
  const f = $('#agf'); if (f) f.onsubmit = async ev => {
    ev.preventDefault(); const weeks = +$('#ag-w').value; const base = parseDay(S.cal.sel); const add = [];
    for (let w = 0; w < weeks; w++) { const d = new Date(base); d.setDate(d.getDate() + 7 * w); add.push({ id: 'a' + gid(), date: dayKey(d), time: $('#ag-t').value || '', routineId: $('#ag-r').value, note: $('#ag-n').value.trim() }); }
    const items = agendaItems().concat(add).filter(it => it.date >= dayKey(new Date(Date.now() - 400 * 864e5)));
    try { await write(userCol().doc('agenda'), { kind: 'agenda', items }); S.agenda = { items }; toast(add.length > 1 ? `Agregado ${add.length} semanas` : 'Agregado a la agenda'); render(); } catch (e) { }
  };
}
Object.assign(ACT_EXTRA, {
  'cal-day': b => { if (!S.cal) S.cal = {}; const d = parseDay(b.dataset.k); Object.assign(S.cal, { y: d.getFullYear(), m: d.getMonth(), sel: b.dataset.k }); if (S.view !== 'agenda') location.hash = '#agenda'; else render(); },
  'cal-mv': b => { const c = S.cal; const d = new Date(c.y, c.m + +b.dataset.d, 1); c.y = d.getFullYear(); c.m = d.getMonth(); c.sel = dayKey(d); render(); },
  'cal-today': () => { const d = new Date(); S.cal = { y: d.getFullYear(), m: d.getMonth(), sel: todayKey() }; render(); },
  'ag-done': async b => { const items = agendaItems().map(x => x.id === b.dataset.id ? Object.assign({}, x, { done: !x.done }) : x); try { await write(userCol().doc('agenda'), { kind: 'agenda', items }); S.agenda = { items }; render(); } catch (e) { } },
  'ag-del': async b => { const items = agendaItems().filter(x => x.id !== b.dataset.id); try { await write(userCol().doc('agenda'), { kind: 'agenda', items }); S.agenda = { items }; render(); } catch (e) { } }
});

/* ---------- Métodos para descenso de % graso ---------- */
const DOW = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
function methodBtns(m) {
  return `${m.clock ? `<button class="btn sm go" data-act="fl-clock" data-id="${m.id}">Abrir reloj</button>` : ''}${(m.timers || []).map(t => `<button class="btn sm" data-act="fl-timer" data-s="${t}">${m.id === 'curva' ? 'Aeróbico' : 'Pausa'} ${t / 60}´</button>`).join('')}`;
}
function viewMethods(main) {
  const nextMon = () => { const d = new Date(); const k = (8 - d.getDay()) % 7; d.setDate(d.getDate() + (d.getDay() === 1 ? 0 : k)); return dayKey(d); };
  const loadR = S.routines.filter(r => r.goalType === 'grasa').concat(S.routines.filter(r => r.goalType !== 'grasa'));
  main.innerHTML = `<section class="band"><h1>Descenso de % graso</h1>
  <p class="mute">Sistemas de tu planilla para usar durante y después del entrenamiento. Meliora registra lo que hacés; no mide ni promete cambios de grasa corporal.</p>
  <h2>Durante el entrenamiento</h2>
  ${FL.DURING.map(g => `<h3 class="flgroup">${esc(g.title)}</h3><div class="cards">${g.items.map(m => `<article class="card"><h3>${esc(m.name)}</h3><div class="chips"><span class="chip sig">${esc(m.detail)}</span>${m.load ? '<span class="chip">Con carga</span>' : '<span class="chip">Sin carga</span>'}</div><p class="small" style="margin:8px 0">${esc(m.explain)}</p><div class="row">${methodBtns(m)}</div></article>`).join('')}</div>`).join('')}
  <h2 style="margin-top:22px">Post entrenamiento: intervalados (HIIT)</h2>
  <p class="small mute">Se hacen al terminar la sesión, en bici, elíptica o corriendo. Cada uno abre el reloj de intervalos ya configurado.</p>
  <div class="cards">${FL.POST.map(m => `<article class="card"><h3>${esc(m.name)}</h3><div class="chips"><span class="chip sig">${esc(m.detail)}</span><span class="chip">Total ${esc(fmtDur(ivTotal(Object.assign({ sets: 1, setRest: 0, work: 0, rest: 0 }, m.clock))))}</span></div>${m.note ? `<p class="small" style="margin:8px 0">${esc(m.note)}</p>` : ''}<div class="row" style="margin-top:8px">${methodBtns(m)}</div></article>`).join('')}</div>
  <h2 style="margin-top:22px">Plan de 6 meses</h2>
  <p class="small mute">Mesociclos de 4 semanas. Cada mes cambia qué método toca cada día.</p>
  <div class="mesowrap"><table class="meso"><thead><tr><th></th>${FL.MESO.map(mo => `<th>${esc(mo.name)}</th>`).join('')}</tr></thead><tbody>
  ${DOW.map((d, i) => `<tr><th>${d}</th>${FL.MESO.map(mo => { const x = mo.days[i]; const m = x && FL.byId(x.id); return `<td>${m ? `<button class="linkish" data-act="fl-open" data-id="${m.id}">${esc(m.name)}</button>${x.eq ? `<span class="small mute"> · ${esc(x.eq)}</span>` : ''}` : '<span class="mute">Descanso</span>'}</td>`; }).join('')}</tr>`).join('')}
  </tbody></table></div>
  <div class="card" style="margin-top:14px"><h3>Cargar el plan en la agenda</h3>
  <form id="flf" style="display:grid;gap:8px">
    <div class="filters"><label>Empieza el<input type="date" id="fl-start" value="${nextMon()}" required></label><label>Desde el<select id="fl-m">${FL.MESO.map((mo, i) => `<option value="${i}">${esc(mo.name)}</option>`).join('')}</select></label><label>Cuántos meses<select id="fl-n">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === 6 ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label>Hora<input type="time" id="fl-t"></label></div>
    <label>Rutina para los días con carga<select id="fl-r"><option value="">Sin rutina: solo el método</option>${loadR.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label>
    <p class="small mute">Cada mes son 4 semanas. Si ya cargaste el plan, se reemplazan los días desde la fecha de inicio. Tus otras actividades de la agenda no se tocan.</p>
    <button class="btn go" type="submit">Cargar en la agenda</button></form></div>
  </section>`;
  $('#flf').onsubmit = async ev => {
    ev.preventDefault(); const start = $('#fl-start').value; if (!start) return;
    const m0 = +$('#fl-m').value; const n = Math.min(+$('#fl-n').value, FL.MESO.length - m0); const rid = $('#fl-r').value; const tm = $('#fl-t').value || '';
    const add = []; const base = parseDay(start);
    for (let mi = 0; mi < n; mi++) for (let d = 0; d < 28; d++) {
      const dt = new Date(base); dt.setDate(dt.getDate() + mi * 28 + d); const x = FL.MESO[m0 + mi].days[(dt.getDay() + 6) % 7]; if (!x) continue;
      const m = FL.byId(x.id); const it = { id: 'a' + gid(), date: dayKey(dt), time: tm, method: x.id, plan: 'fl', note: `${FL.MESO[m0 + mi].name} · semana ${Math.floor(d / 7) + 1}` };
      if (x.eq) it.eq = x.eq; if (rid && m && m.load) it.routineId = rid; add.push(it);
    }
    const items = agendaItems().filter(it => !(it.plan === 'fl' && it.date >= start)).concat(add);
    try { await write(userCol().doc('agenda'), { kind: 'agenda', items }); S.agenda = { items }; toast(`Plan cargado: ${add.length} días`); const d = parseDay(start); S.cal = { y: d.getFullYear(), m: d.getMonth(), sel: start }; location.hash = '#agenda'; } catch (e) { }
  };
}
function openMethod(id) {
  const m = FL.byId(id); if (!m) return;
  openSheet(`<div class="shead"><h3>${esc(m.name)}</h3><button class="btn sm" data-act="close-sheet">Cerrar</button></div><div class="chips"><span class="chip sig">${esc(m.detail)}</span></div><p style="margin:10px 0">${esc(m.explain || m.note || 'Intervalado post entrenamiento.')}</p><div class="row">${methodBtns(m)}</div>`);
}
Object.assign(ACT_EXTRA, {
  'fl-open': b => openMethod(b.dataset.id),
  'blk-clock': b => { const src = (S.run && S.view === 'entrenar' ? S.run.snapshot : S.draft) || {}; const bl = (src.blocks || []).find(x => x.id === b.dataset.b); if (!bl || !bl.clock) return; loadIv(bl.clock); CLK.mode = 'interval'; openClockSheet(); },
  'fl-clock': b => { const m = FL.byId(b.dataset.id); if (!m || !m.clock) return; loadIv(Object.assign({ name: m.name }, m.clock)); CLK.mode = 'interval'; if ($('#clockbox')) { closeSheet(); renderClock(); } else openClockSheet(); },
  'fl-timer': b => { const tm = CLK.tm; tm.set = +b.dataset.s; tm.left = tm.set * 1000; tm.run = false; CLK.mode = 'timer'; if ($('#clockbox')) { closeSheet(); renderClock(); } else openClockSheet(); }
});

/* ---------- Eventos ---------- */
const ACT = {
  'new-draft': () => setDraft(emptyDraft()),
  'use-tpl': b => { const t = allTpls().find(x => x.id === b.dataset.id); if (t) setDraft(draftFromTpl(t)); },
  edit: b => { const r = S.routines.find(x => x.id === b.dataset.id); if (r) setDraft(clone(r)); },
  start: b => { const r = S.routines.find(x => x.id === b.dataset.id); if (r) startSession(r); },
  resume: () => { const a = activeSession(); if (a) resume(a); },
  discard: async () => { const a = activeSession(); if (!a) return; if (await ask('Descartar sesión', 'Se borra el avance de esta sesión sin terminar.', 'Descartar')) { closed.add(a._id); try { await write(userCol().doc(a._id), null, 'delete'); await write(userCol().doc('active'), null, 'delete'); toast('Sesión descartada'); } catch (e) { } } },
  'add-block': b => { const d = S.draft; const nb = newBlock(b.dataset.type, d.blocks.length + 1); const nm = ($('#nb-name') || {}).value; if (nm && nm.trim()) nb.name = nm.trim().slice(0, 60); d.blocks.push(nb); S.target = nb.id; renderBuilderTail(); toast(`Bloque ${d.blocks.length}: ${nb.name}`, 1600); },
  'nb-pick': b => { const i = $('#nb-name'); if (i) { i.value = b.dataset.n; i.focus(); } },
  'blk-plan': () => { const d = S.draft; d.blocks = BLOCK_PLAN.map(([n, t, min], i) => { const b = newBlock(t, i + 1); b.name = n; if (min) { b.timeLimitMin = min; b.targetRounds = null; } return b; }); S.target = d.blocks[0].id; renderBuilderTail(); toast('Estructura de 8 bloques lista: agregá ejercicios a cada uno'); },
  'lib-add': b => { if (!S.draft) { const d = emptyDraft(); d.name = 'Mi sesión'; d.blocks[0].name = 'Entrada en calor'; S.draft = d; S.dirty = true; S.target = d.blocks[0].id; } addEx(b.dataset.ex); const v = $('#main .notice'); if (!v) render(); },
  'blk-up': b => mvBlock(b, -1), 'blk-down': b => mvBlock(b, 1),
  'blk-del': async b => { const d = S.draft; const id = b.closest('[data-block]').dataset.block; const bl = d.blocks.find(x => x.id === id); if (bl.items.length && !(await ask('Quitar bloque', `Se quitan ${bl.items.length} ejercicios del bloque.`, 'Quitar'))) return; d.blocks = d.blocks.filter(x => x.id !== id); if (S.target === id) S.target = d.blocks[0] && d.blocks[0].id; structural(); },
  'blk-type': b => { const bl = S.draft.blocks.find(x => x.id === b.closest('[data-block]').dataset.block); bl.type = b.dataset.type; if (bl.type === 'amrap') { bl.timeLimitMin = bl.timeLimitMin || 8; bl.targetRounds = bl.targetRounds || 4; } structural(); },
  'open-lib': b => openLibSheet(b.closest('[data-block]').dataset.block),
  'add-ex': b => addEx(b.dataset.ex),
  'more-lib': () => { S.libLimit += 40; renderLib(); },
  'close-sheet': () => closeSheet(),
  'it-up': b => mvItem(b, -1), 'it-down': b => mvItem(b, 1),
  'it-del': b => { const f = findItem(S.draft, b.closest('[data-item]').dataset.item); f.b.items.splice(f.i, 1); structural(); },
  'map-term': b => { S.mapSel = S.mapSel && S.mapSel.k === b.dataset.k ? null : { t: 'term', k: b.dataset.k }; rerenderMapAny(); },
  'map-clear': () => { S.mapSel = null; rerenderMapAny(); },
  save: () => saveDraft(),
  'save-start': async () => { const r = await saveDraft(); if (r) startSession(r); },
  'del-routine': async () => { const d = S.draft; if (!(await ask('Eliminar rutina', 'La rutina se borra. Las sesiones ya registradas se conservan en tu historial.', 'Eliminar'))) return; try { await write(userCol().doc(d.id), null, 'delete'); S.draft = null; toast('Rutina eliminada'); location.hash = '#inicio'; } catch (e) { } },
  goto: b => { S.step = +b.dataset.i; saveRun(); render(); window.scrollTo(0, 0); },
  prev: () => { S.step = Math.max(0, S.step - 1); saveRun(); render(); window.scrollTo(0, 0); },
  next: () => { S.step++; saveRun(); render(); window.scrollTo(0, 0); },
  'run-exit': async () => { await saveRun(true); toast('Avance guardado. Podés retomarla desde Inicio.'); S.run = null; S.view = 'inicio'; location.hash = '#inicio'; },
  'set-ok': b => { const { it, res } = curItem(); const s = res.sets[+b.dataset.k]; s.done = !s.done; if (res.sets.every(x => x.done)) res.status = 'done'; else if (res.status === 'done') res.status = 'pending'; saveRun(); render(); if (s.done && it.rest && !res.sets.every(x => x.done)) startRest(it.rest); },
  'add-set': () => { const { it, res } = curItem(); const l = res.sets[res.sets.length - 1] || {}; res.sets.push({ reps: l.reps ?? it.reps ?? null, load: l.load ?? it.load ?? null, time: l.time ?? it.time ?? null, done: false }); saveRun(); render(); },
  'it-status': b => { const { res } = curItem(); res.status = res.status === b.dataset.s ? 'pending' : b.dataset.s; if (res.status === 'done') res.sets.forEach(s => { if (s.reps != null || s.time != null) s.done = true; }); saveRun(); if (res.status !== 'pending') { S.step++; } render(); window.scrollTo(0, 0); },
  'am-timer': () => { wakeAudio(); const b = curBlock(); const t = timers[b.id]; if (t.running) { t.running = false; t.left = Math.max(0, t.end - Date.now()); } else { const fresh = !t.left || t.left === (b.timeLimitMin || 0) * 60000; if (!t.left) t.left = (b.timeLimitMin || 0) * 60000; t.end = Date.now() + t.left; t.running = true; t.lastBeep = -1; t.lastTick = Math.ceil(t.left / 1000); if (fresh) cue('work', 'Comienza el AMRAP'); } keepAwake(anyTimerRunning()); render(); },
  'am-reset': () => { const b = curBlock(); timers[b.id] = { left: (b.timeLimitMin || 0) * 60000, running: false, end: 0 }; render(); },
  round: b => { const bl = curBlock(); const br = S.run.blockResults[bl.id]; br.rounds = Math.max(0, (br.rounds || 0) + +b.dataset.d); if (br.rounds > 0) bl.items.forEach(it => { const r = S.run.results[it.id]; if (r && r.status === 'pending') r.status = 'done'; }); saveRun(); render(); },
  'am-it': b => { const r = S.run.results[b.dataset.id]; r.status = r.status === b.dataset.s ? 'pending' : b.dataset.s; saveRun(); render(); },
  finish: () => finishRun(),
  'skip-rest': () => { rest = null; const r = $('#restbar'); r && r.remove(); keepAwake(anyTimerRunning()); },
  'start-pause': b => startRest(+b.dataset.s, 'pause'),
  'hist-open': b => { S.hist = { mode: 'detail', id: b.dataset.id, cmp: S.hist.cmp }; if (S.view !== 'historial') { location.hash = '#historial'; return; } render(); window.scrollTo(0, 0); },
  'hist-back': () => { S.hist.mode = 'list'; render(); },
  'hist-cmp': () => { S.hist.mode = 'compare'; render(); },
  repeat: b => { const s = S.sessions.find(x => x._id === b.dataset.id); if (!s) return; const cur = S.routines.find(r => r.id === s.routineId); startSession({ id: s.routineId, name: s.routineName, version: s.routineVersion || 1, goalType: s.goalType || (cur && cur.goalType), blocks: s.snapshot.blocks, metric: s.snapshot.metric }, s._id); },
  'imp-sheet': () => importSheet(), 'imp-save': () => importSave(), 'adm-edit': b => adminEdit(b.dataset.id)
};
Object.assign(ACT, ACT_EXTRA);
function rerenderMapAny() { if (S.view === 'armar') renderMap(); }
function mvBlock(b, d) { const bl = S.draft.blocks; const i = bl.findIndex(x => x.id === b.closest('[data-block]').dataset.block); const j = i + d; if (j < 0 || j >= bl.length) return; [bl[i], bl[j]] = [bl[j], bl[i]]; structural(); }
function mvItem(b, d) { const f = findItem(S.draft, b.closest('[data-item]').dataset.item); const j = f.i + d; if (j < 0 || j >= f.b.items.length) return; [f.b.items[f.i], f.b.items[j]] = [f.b.items[j], f.b.items[f.i]]; structural(); const el = $(`[data-item="${f.it.id}"] [data-act=${d < 0 ? 'it-up' : 'it-down'}]`); el && !el.disabled && el.focus(); }
function curStep() { return stepsOf(S.run.snapshot)[S.step]; }
function curItem() { const s = curStep(); return { b: s.b, it: s.it, res: S.run.results[s.it.id] }; }
function curBlock() { return curStep().b; }
function startRest(sec, kind = 'rest', silent) {
  wakeAudio(); rest = { end: Date.now() + sec * 1000, kind, lastBeep: -1, lastTick: Math.ceil(sec) }; let bar = $('#restbar'); if (!bar) { bar = document.createElement('div'); bar.id = 'restbar'; document.body.appendChild(bar); }
  bar.className = 'restbar ' + kind; bar.innerHTML = `<span>${kind === 'pause' ? 'Pausa' : 'Descanso'} <b>${fmtDur(sec)}</b></span><button class="btn sm" data-act="skip-rest">Saltar</button>`;
  if (!silent) cue(kind); keepAwake(true);
}

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; if (!audio) wakeAudio(); const f = ACT[b.dataset.act]; if (f) { e.preventDefault(); f(b, e); } });
document.addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('.rg'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); } if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
document.addEventListener('click', e => { const g = e.target.closest('.rg'); if (!g) return; const r = g.dataset.region; S.mapSel = S.mapSel && S.mapSel.t === 'region' && S.mapSel.r === r ? null : { t: 'region', r }; rerenderMapAny(); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.filter) { S.filters[t.dataset.filter] = t.value; S.libLimit = 40; if (t.dataset.filter === 'q') { clearTimeout(ACT.qt); const where = t.closest('.libsheet') ? '#sheet' : t.closest('#libv') ? '#libv' : '#lib'; ACT.qt = setTimeout(() => { const pos = t.selectionStart; renderLib(); const n = $(`${where} [data-filter=q]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 200); } else renderLib(); return; }
  if (t.dataset.f && S.draft) { const f = findItem(S.draft, t.closest('[data-item]').dataset.item); const k = t.dataset.f; if (k === 'note') f.it.note = t.value; else if (k === 'mode') { f.it.mode = t.value; if (t.value === 'time' && f.it.time == null) f.it.time = 30; if (t.value === 'reps' && f.it.reps == null) f.it.reps = 10; renderBlocks(); renderMap(); } else f.it[k] = num(t.value); markDirty(); if (k !== 'note' && k !== 'mode') { clearTimeout(ACT.pt); ACT.pt = setTimeout(renderMap, 400); } return; }
  if (t.dataset.bf && S.draft) { const bl = S.draft.blocks.find(x => x.id === t.closest('[data-block]').dataset.block); const k = t.dataset.bf; if (k === 'name') { bl.name = t.value; } else if (k === 'restAfterMin') bl.restAfterSec = Math.round((num(t.value) || 0) * 60); else bl[k] = num(t.value); markDirty(); if (k !== 'name') { clearTimeout(ACT.pt); ACT.pt = setTimeout(renderMap, 400); } return; }
  if (t.dataset.sf && S.run) { const { res } = curItem(); res.sets[+t.dataset.set][t.dataset.sf] = num(t.value); saveRun(); return; }
  if (t.hasAttribute('data-rnote') && S.run) { curItem().res.note = t.value; saveRun(); return; }
  if (t.dataset.bres && S.run) { const br = S.run.blockResults[curBlock().id]; br[t.dataset.bres] = t.dataset.bres === 'note' ? t.value : num(t.value); saveRun(); return; }
  if (t.hasAttribute('data-metric') && S.run) { S.run.metricValue = num(t.value); saveRun(); return; }
  if (t.hasAttribute('data-runnote') && S.run) { S.run.notes = t.value; saveRun(); return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.target !== undefined) { S.target = t.value; return; }
  if (t.dataset.move !== undefined && t.value) { moveItem(t.closest('[data-item]').dataset.item, t.value); return; }
  if (t.dataset.filter && t.tagName === 'SELECT') return;
});
/* Arrastrar y soltar (escritorio). En pantallas táctiles se usan los botones. */
let drag = null;
document.addEventListener('dragstart', e => { const ex = e.target.closest && e.target.closest('[data-ex][draggable]'); const it = e.target.closest && e.target.closest('[data-item][draggable]'); if (it && S.draft) { drag = { item: it.dataset.item }; it.classList.add('dragging'); } else if (ex && S.draft) drag = { ex: ex.dataset.ex }; else return; e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', JSON.stringify(drag)); });
document.addEventListener('dragend', () => { drag = null; $$('.dragging').forEach(x => x.classList.remove('dragging')); $$('.items.over').forEach(x => x.classList.remove('over')); });
document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (!z || !S.draft) return; e.preventDefault(); $$('.items.over').forEach(x => x !== z && x.classList.remove('over')); z.classList.add('over'); });
document.addEventListener('drop', e => {
  const z = e.target.closest && e.target.closest('[data-drop]'); if (!z || !S.draft) return; e.preventDefault(); z.classList.remove('over');
  let d = drag; if (!d) { try { d = JSON.parse(e.dataTransfer.getData('text/plain')); } catch (x) { return; } }
  const kids = $$(':scope > .item', z); let idx = kids.length;
  for (let i = 0; i < kids.length; i++) { const r = kids[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { idx = i; break; } }
  if (d.ex) addEx(d.ex, z.dataset.drop, idx); else if (d.item) moveItem(d.item, z.dataset.drop, idx);
  drag = null;
});
window.addEventListener('beforeunload', () => { if (S.run) saveRun(true); });

/* Ganchos de prueba (sin efecto en producción). */
window.__meliora = { S, signature, indicators, valueOf, sessionsFor, addEx, moveItem };
boot();
}
