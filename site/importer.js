/* Meliora Fit · importador de la planilla (solo lectura).
   Entrada: "grillas" {title, rows:[[{v, link}]]} donde rows[0] es la fila 1 y la columna 0 es A.
   Funciona igual con la respuesta del conector de Google Sheets o con un XLSX/CSV subido. */
(function (root) {
  'use strict';

  const COL = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const strip = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const clean = s => String(s == null ? '' : s).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{1F000}-\u{1F2FF}]/gu, '').replace(/\s+/g, ' ').trim();
  const norm = s => strip(clean(s)).toLowerCase();
  const STOP = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'a', 'al', 'y', 'con']);

  /* Clave de deduplicación: misma clave = mismo ejercicio. Las variantes reales tienen nombres distintos y se conservan. */
  function key(name) {
    let n = norm(name).replace(/^yoga\s+/, '').replace(/^p\.\s*/, '').replace(/^postura\s+/, '');
    n = n.replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !STOP.has(w)).join('-');
    return n.slice(0, 120) || 'ejercicio';
  }

  /* Mayúsculas sostenidas → oración, conservando siglas cortas. */
  function prettyName(raw) {
    let s = clean(raw);
    const letters = s.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
    if (letters && letters === letters.toUpperCase() && letters.length > 3) {
      s = s.toLowerCase().replace(/^p\.\s*/, 'Postura ').replace(/^./, c => c.toUpperCase());
    }
    s = s.replace(/^yoga\s+postura/i, 'Postura').replace(/^P\.\s+/, 'Postura ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const splitList = (s, re) => clean(s).split(re).map(x => clean(x)).filter(Boolean);
  const isUrl = s => /^https:\/\//i.test(String(s || '').trim());
  const NO_LINK = /sin enlace/i;

  /* "12 reps", "30 seg", "10 c/lado", "6 min", "15 cal", "15 m", "10x10m", "45 seg/pierna" */
  function parseDose(txt) {
    const t = clean(txt);
    const n = norm(t);
    const num = parseFloat((n.match(/\d+(?:[.,]\d+)?/) || [''])[0].replace(',', '.'));
    if (!t || t === '-') return { mode: 'reps', reps: null, text: '' };
    if (/\b(seg|s|sec|segundos?)\b|"/.test(n)) return { mode: 'time', time: num || null, text: t };
    if (/\bmin\b/.test(n)) return { mode: 'time', time: num ? num * 60 : null, text: t };
    if (/\bcal\b/.test(n)) return { mode: 'reps', reps: num || null, unit: 'cal', text: t };
    if (/\d\s*m\b|\bmetros?\b/.test(n) && !/min/.test(n)) return { mode: 'reps', reps: num || null, unit: 'm', text: t };
    return { mode: 'reps', reps: isNaN(num) ? null : num, text: t };
  }

  const cellV = (row, c) => (row && row[c] && row[c].v != null) ? String(row[c].v) : '';
  const cellL = (row, c) => (row && row[c] && row[c].link) || '';

  function goalTypeOf(obj) {
    const n = norm(obj);
    if (/grasa|adelgaz|descenso de peso/.test(n)) return 'grasa';
    if (/fuerza|potencia/.test(n)) return 'fuerza';
    if (/hipertrofia|congestion/.test(n)) return 'hipertrofia';
    if (/movilidad|recuperacion|regenera|descanso|yoga|estiramiento/.test(n)) return 'movilidad';
    if (/resistencia|metcon|hiit|amrap|circuito/.test(n)) return 'resistencia';
    return 'acondicionamiento';
  }

  /* Equipamiento que admite registrar carga. */
  function loadable(equipment) {
    const e = norm((equipment || []).join(' '));
    return /barra|mancuern|kettlebell|disco|balon|slam|chaleco|polea|maquina/.test(e);
  }

  function newEx(name, origin, src) {
    return { name: prettyName(name), zone: '', secondary: [], pattern: '', muscles: [], equipment: [], video: '', links: [], sources: [src], origin, tags: [], pending: true, zoneInferred: false };
  }

  function parse(grids) {
    const report = { tabs: [], exercises: 0, templates: 0, skipped: [], notes: [] };
    const ex = new Map();
    const templates = [];
    const byTitle = t => grids.find(g => norm(g.title) === norm(t));
    const alias = new Map();
    const noParen = n => key(String(n).replace(/\([^)]*\)/g, ' '));
    const add = (name, origin, src, fill) => {
      let k = key(name);
      if (!ex.has(k) && alias.has(noParen(name))) k = alias.get(noParen(name));
      if (!alias.has(noParen(name))) alias.set(noParen(name), k);
      if (!k || k === 'ejercicio') return null;
      let e = ex.get(k);
      if (!e) { e = newEx(name, origin, src); ex.set(k, e); }
      else if (!e.sources.some(s => s.tab === src.tab && s.row === src.row && s.col === src.col)) e.sources.push(src);
      if (fill) fill(e);
      return k;
    };
    const addLink = (e, url) => { if (isUrl(url) && !e.links.includes(url)) e.links.push(url); if (!e.video && isUrl(url)) e.video = url; };

    /* 1 · Biblioteca de ejercicios: fuente principal y prioritaria. */
    const bib = byTitle('Biblioteca de ejercicios');
    if (bib) {
      report.tabs.push(bib.title);
      bib.rows.forEach((row, i) => {
        if (i === 0) return;
        const name = cellV(row, 0);
        if (!clean(name)) return;
        add(name, 'biblioteca', { tab: bib.title, row: i + 1 }, e => {
          e.origin = 'biblioteca';
          e.name = clean(name);
          e.zone = clean(cellV(row, 1));
          e.secondary = splitList(cellV(row, 2), /\s*[\/&,]\s*/);
          e.pattern = clean(cellV(row, 3));
          e.muscles = splitList(cellV(row, 4), /\s*,\s*/);
          e.equipment = splitList(cellV(row, 5), /\s*\/\s*/);
          const media = cellV(row, 6);
          if (isUrl(media)) addLink(e, media.trim());
          if (cellL(row, 6)) addLink(e, cellL(row, 6));
          if (cellL(row, 0)) addLink(e, cellL(row, 0));
          if (NO_LINK.test(media)) e.mediaNote = clean(media);
          e.pending = !e.muscles.length;
        });
      });
    } else report.notes.push('No se encontró la pestaña «Biblioteca de ejercicios».');

    const findEx = (name, origin, src) => {
      let k = key(name);
      if (!ex.has(k) && alias.has(noParen(name))) k = alias.get(noParen(name));
      if (ex.has(k)) { const e = ex.get(k); if (!e.sources.some(s => s.tab === src.tab && s.row === src.row)) e.sources.push(src); return k; }
      return add(name, origin, src);
    };

    /* 2 · Plantillas por objetivo. */
    const pl = byTitle('Plantillas por objetivo');
    if (pl) {
      report.tabs.push(pl.title);
      const groups = new Map();
      pl.rows.forEach((row, i) => {
        if (i === 0) return;
        const obj = clean(cellV(row, 0)); const exName = clean(cellV(row, 3));
        if (!obj || !exName) return;
        if (!groups.has(obj)) groups.set(obj, { rows: [] });
        groups.get(obj).rows.push({ row, n: i + 1 });
      });
      for (const [obj, g] of groups) {
        const blocks = new Map();
        const levels = new Set(); const equip = new Set();
        g.rows.forEach(({ row, n }) => {
          const bname = clean(cellV(row, 1)) || 'Bloque';
          if (!blocks.has(bname)) blocks.set(bname, []);
          const dose = parseDose(cellV(row, 6));
          const k = findEx(cellV(row, 3), 'plantillas', { tab: pl.title, row: n });
          const e = ex.get(k);
          if (e && !e.zone && cellV(row, 4)) { e.zone = clean(cellV(row, 4)); e.zoneInferred = true; }
          if (e && !e.equipment.length && cellV(row, 10)) e.equipment = splitList(cellV(row, 10), /\s*\/\s*/);
          blocks.get(bname).push({
            order: parseInt(cellV(row, 2), 10) || 99, exId: k, exName: clean(cellV(row, 3)),
            sets: parseInt(cellV(row, 5), 10) || null, mode: dose.mode, reps: dose.reps ?? null, time: dose.time ?? null, unit: dose.unit || '',
            doseText: dose.text, rest: parseInt(cellV(row, 7), 10) || null, criterio: clean(cellV(row, 8)), level: clean(cellV(row, 9)),
            src: { tab: pl.title, row: n }
          });
          if (cellV(row, 9)) levels.add(clean(cellV(row, 9)));
          splitList(cellV(row, 10), /\s*\/\s*/).forEach(x => equip.add(x));
        });
        const bl = [...blocks.entries()].map(([name, items], bi) => ({
          id: 'b' + (bi + 1), name, type: 'series', timeLimitMin: null, targetRounds: null,
          items: items.sort((a, b) => a.order - b.order).map((it, j) => { const o = Object.assign({ id: 'i' + (bi + 1) + '-' + (j + 1) }, it); delete o.order; return o; })
        }));
        templates.push({
          id: 'obj-' + key(obj), name: obj, objective: obj, goalType: goalTypeOf(obj), format: 'series',
          level: [...levels].join(' · '), equipment: [...equip], blocks: bl,
          source: { tab: pl.title, rows: [g.rows[0].n, g.rows[g.rows.length - 1].n] }
        });
      }
    } else report.notes.push('No se encontró la pestaña «Plantillas por objetivo».');

    /* 3 · Planilla de Entrenamiento: circuitos AMRAP por bloques. Se ignoran «Vueltas realizadas» y «Estado» (registros personales). */
    const pe = byTitle('Planilla de Entrenamiento');
    if (pe) {
      report.tabs.push(pe.title);
      let title = 'Circuito AMRAP base'; let r = 0;
      const rows = pe.rows;
      while (r < rows.length) {
        const b = clean(cellV(rows[r], 1));
        if (/rutina\s/i.test(b) || /planilla de entrenamiento funcional/i.test(b)) {
          title = /planilla de entrenamiento funcional/i.test(b) ? 'Circuito AMRAP base' : prettyName(b).replace(/\s*•\s*/, ' · ');
        }
        if (norm(b) === 'bloque' && /tiempo/i.test(cellV(rows[r], 2)) && /vueltas/i.test(cellV(rows[r], 3))) {
          const start = r + 1; const blocks = []; let cur = null; let last = r;
          for (let j = start; j < rows.length; j++) {
            const row = rows[j]; const bn = clean(cellV(row, 1));
            if (!bn || /^resumen/i.test(bn)) { last = j; break; }
            if (/^pausa/i.test(bn)) {
              const mins = parseFloat(cellV(row, 2)) || 0;
              if (cur) { cur.restAfterSec = Math.round(mins * 60); cur.restNote = clean(cellV(row, 9)) || clean(cellV(row, 4)); }
              continue;
            }
            if (!cur || cur.name !== bn) {
              cur = { id: 'b' + (blocks.length + 1), name: bn, type: 'amrap', timeLimitMin: parseFloat(cellV(row, 2)) || null, targetRounds: parseInt(cellV(row, 3), 10) || null, restAfterSec: 0, items: [] };
              blocks.push(cur);
            }
            const dose = parseDose(cellV(row, 5));
            const k = findEx(cellV(row, 4), 'planilla', { tab: pe.title, row: j + 1 });
            const e = ex.get(k);
            if (e && e.pending && !e.secondary.length && cellV(row, 6)) { e.zoneHint = clean(cellV(row, 6)); }
            cur.items.push({ id: 'i' + blocks.length + '-' + (cur.items.length + 1), exId: k, exName: clean(cellV(row, 4)), sets: null, mode: dose.mode, reps: dose.reps ?? null, time: dose.time ?? null, unit: dose.unit || '', doseText: dose.text, rest: null, note: clean(cellV(row, 9)), src: { tab: pe.title, row: j + 1 } });
            last = j;
          }
          if (blocks.length) {
            const obj = /movilidad|regenera|descanso/i.test(title) ? title : title;
            templates.push({ id: 'amrap-' + key(title), name: title, objective: obj.replace(/^Rutina\s+\S+\s+·\s*/i, '').replace(/\s*\(amrap\)\s*/i, '') || title, goalType: /movilidad|regenera|descanso/i.test(title) ? 'movilidad' : (/fuerza/i.test(title) ? 'fuerza' : 'resistencia'), format: 'amrap', level: '', equipment: [], blocks, source: { tab: pe.title, rows: [start, last + 1] } });
          }
          r = last + 1; continue;
        }
        r++;
      }
    }

    /* 4 · YOGA: lista de posturas en la columna C (con hipervínculos). Los cronogramas con casillas son personales y no se importan. */
    const yo = byTitle('YOGA');
    if (yo) {
      report.tabs.push(yo.title);
      yo.rows.forEach((row, i) => {
        const v = clean(cellV(row, 2));
        if (!v || i < 7 || /^posturas$/i.test(v) || /^(true|false)$/i.test(v)) return;
        const k = add(v, 'yoga', { tab: yo.title, row: i + 1, col: 'C' }, e => { addLink(e, cellL(row, 2)); if (!e.tags.includes('Yoga')) e.tags.push('Yoga'); });
        if (k) { const e = ex.get(k); if (!e.equipment.length) e.equipment = ['Colchoneta']; }
      });
    }

    /* 5 · Pestañas P.F.D.: bloques numerados («1- Entrada en calor», «4-Bloque de Fuerza»…). Las casillas S1–S5 son registros personales y se ignoran. */
    const HEADER = /^\d+\s*-\s*[A-Za-zÁÉÍÓÚáéíóúÑñ]/;
    const IGNORE = v => !v || /^s\d$/i.test(v) || /^(true|false)$/i.test(v) || /^amrap\s*\d/i.test(v) || /descanso\s*\d/i.test(v);
    grids.filter(g => /^p\.\s*f\.\s*d\./i.test(clean(g.title))).forEach(g => {
      report.tabs.push(g.title);
      let heads = [];
      g.rows.forEach((row, i) => {
        const cells = (row || []).map((c, ci) => ({ v: clean(c && c.v), link: c && c.link, ci })).filter(c => c.v);
        const hs = cells.filter(c => HEADER.test(c.v));
        if (hs.length) {
          heads = hs.map(h => ({ ci: h.ci, name: clean(h.v.replace(/^\d+\s*-\s*/, '').replace(/\s*\d+\s*´.*$/, '').replace(/\s*\(.*$/, '')) }));
          return;
        }
        if (!heads.length) return;
        cells.forEach(c => {
          if (IGNORE(c.v) || c.ci < heads[0].ci) return;
          const h = heads.filter(h => h.ci <= c.ci).pop();
          if (!h || /cardio/i.test(h.name)) return;
          let name = c.v.replace(/^(\d+\s*x\s*\d+|\d+\s*-\s*\d+|\d+)\s+(?=\D)/i, '');
          const dose = (c.v.match(/^(\d+\s*x\s*\d+|\d+\s*-\s*\d+|\d+)\s+/i) || [])[1] || '';
          let series = '';
          const sm = name.match(/\s+(\d+\s+)?series:?.*$/i);
          if (sm) { series = clean(sm[0]); name = name.slice(0, sm.index); }
          name = name.replace(/\s+\d+\s+(reps?|each side\d*)\s*$/i, '').replace(/\s+\d+\s*each side\d*$/i, ' (c/lado)').replace(/\s+\d+\s+each side\d*$/i, '');
          name = clean(name);
          if (name.length < 3 || /^maquinas de gimnasio$/i.test(name)) return;
          const tag = prettyName(h.name.replace(/^bloque de\s+/i, ''));
          add(name, 'pfd', { tab: g.title, row: i + 1, col: COL(c.ci) }, e => {
            addLink(e, c.link);
            if (!e.tags.includes(tag)) e.tags.push(tag);
            if (dose || series) e.doseHint = e.doseHint || clean((dose ? dose + ' ' : '') + series);
            if (!e.zone && /core/i.test(tag)) { e.zone = 'Zona media'; e.zoneInferred = true; }
            if (/yoga|estiramiento|entrada en calor|stretching/i.test(tag) && !e.equipment.length) e.equipment = ['Colchoneta'];
          });
        });
      });
    });

    for (const e of ex.values()) { e.pending = !(e.muscles && e.muscles.length); if (e.zoneHint && !e.zone) e.zone = ''; }
    report.exercises = ex.size; report.templates = templates.length;
    report.pending = [...ex.values()].filter(e => e.pending).length;
    report.withVideo = [...ex.values()].filter(e => e.video).length;
    return { exercises: Object.fromEntries(ex), templates, report };
  }

  /* --- Adaptadores --- */
  /* Respuesta de spreadsheets.get con includeGridData (fields: formattedValue + hyperlink). */
  function gridsFromSheetsApi(payload) {
    let p = payload;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { return []; } }
    if (p && p.content && !p.sheets) p = p.content;
    if (p && Array.isArray(p) && p[0] && p[0].text) { try { p = JSON.parse(p[0].text); if (p.content) p = p.content; } catch (e) { } }
    const out = [];
    for (const sh of (p && p.sheets) || []) {
      const title = sh.properties && sh.properties.title;
      const rows = [];
      for (const d of sh.data || []) {
        const r0 = d.startRow || 0, c0 = d.startColumn || 0;
        (d.rowData || []).forEach((rd, ri) => {
          const row = rows[r0 + ri] || (rows[r0 + ri] = []);
          (rd.values || []).forEach((cv, ci) => {
            const v = cv.formattedValue != null ? cv.formattedValue : (cv.userEnteredValue ? (cv.userEnteredValue.stringValue ?? cv.userEnteredValue.numberValue ?? cv.userEnteredValue.boolValue) : null);
            let link = cv.hyperlink || null;
            if (!link && cv.textFormatRuns) { const r = cv.textFormatRuns.find(t => t.format && t.format.link && t.format.link.uri); if (r) link = r.format.link.uri; }
            if (!link && cv.chipRuns) { const r = cv.chipRuns.find(t => t.chip && t.chip.richLinkProperties); if (r) link = r.chip.richLinkProperties.uri; }
            if (v != null || link) row[c0 + ci] = { v: v == null ? '' : String(v), link };
          });
        });
      }
      for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
      out.push({ title, rows });
    }
    return out;
  }

  /* Libro de SheetJS (XLSX) → grillas, con hipervínculos de celda. */
  function gridsFromWorkbook(XLSX, wb) {
    return wb.SheetNames.map(name => {
      const ws = wb.Sheets[name]; const rows = [];
      if (!ws['!ref']) return { title: name, rows };
      const rg = XLSX.utils.decode_range(ws['!ref']);
      for (let r = 0; r <= rg.e.r; r++) {
        const row = [];
        for (let c = 0; c <= rg.e.c; c++) {
          const cell = ws[XLSX.utils.encode_cell({ r, c })];
          if (cell) row[c] = { v: cell.w != null ? cell.w : String(cell.v), link: cell.l && cell.l.Target && /^https:/i.test(cell.l.Target) ? cell.l.Target : null };
        }
        rows.push(row);
      }
      return { title: name, rows };
    });
  }

  /* CSV de una pestaña. El nombre de archivo indica la pestaña («Biblioteca de ejercicios.csv»). */
  function gridFromCsv(title, text) {
    const rows = []; let row = [], f = '', q = false;
    const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(f); f = ''; }
      else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (ch !== '\r') f += ch;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return { title, rows: rows.map(r => r.map(v => ({ v, link: isUrl(v) ? v.trim() : null }))) };
  }

  const api = { parse, key, norm, clean, prettyName, parseDose, loadable, goalTypeOf, gridsFromSheetsApi, gridsFromWorkbook, gridFromCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MelioraImporter = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
