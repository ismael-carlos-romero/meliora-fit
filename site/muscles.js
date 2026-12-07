/* Meliora Fit · mapa muscular: diccionario de términos de la planilla → regiones de la silueta. */
(function (root) {
  'use strict';
  const strip = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const REGIONS = {
    deltoides: { label: 'Hombros (deltoides)', view: 'front' },
    pectoral: { label: 'Pectorales', view: 'front' },
    biceps: { label: 'Bíceps', view: 'front' },
    antebrazos: { label: 'Antebrazos', view: 'both' },
    abdomen: { label: 'Abdomen', view: 'front' },
    oblicuos: { label: 'Oblicuos', view: 'front' },
    serratos: { label: 'Serratos', view: 'front' },
    flexores: { label: 'Flexores de cadera', view: 'front' },
    cuadriceps: { label: 'Cuádriceps', view: 'front' },
    aductores: { label: 'Aductores', view: 'front' },
    tibiales: { label: 'Tibiales y tobillos', view: 'front' },
    trapecio: { label: 'Trapecios', view: 'back' },
    deltpost: { label: 'Deltoides posterior', view: 'back' },
    triceps: { label: 'Tríceps', view: 'back' },
    dorsal: { label: 'Dorsales', view: 'back' },
    romboides: { label: 'Romboides y escápulas', view: 'back' },
    lumbares: { label: 'Zona lumbar (erectores)', view: 'back' },
    gluteos: { label: 'Glúteos', view: 'back' },
    isquios: { label: 'Isquiotibiales', view: 'back' },
    gemelos: { label: 'Gemelos y sóleo', view: 'back' }
  };
  const UPPER = ['deltoides', 'pectoral', 'biceps', 'antebrazos', 'serratos', 'trapecio', 'deltpost', 'triceps', 'dorsal', 'romboides'];
  const LOWER = ['cuadriceps', 'aductores', 'tibiales', 'gluteos', 'isquios', 'gemelos', 'flexores'];
  const CORE = ['abdomen', 'oblicuos', 'lumbares'];
  const ALL = Object.keys(REGIONS);

  const SPECIFIC = [
    [/cuadricep/, ['cuadriceps']], [/isquio/, ['isquios']], [/glute/, ['gluteos']],
    [/gemelo|gastrocnem|soleo|pantorrill/, ['gemelos']], [/aquiles|tobillo/, ['gemelos', 'tibiales']],
    [/aductor/, ['aductores']], [/abductor|rotadores de cadera/, ['gluteos']],
    [/flexor(es)? (de )?cadera|iliopsoas|psoas/, ['flexores']],
    [/deltoides posterior/, ['deltpost']], [/manguito/, ['deltpost']], [/deltoides/, ['deltoides']], [/hombro/, ['deltoides', 'deltpost']],
    [/pectoral|pecho/, ['pectoral']], [/tricep/, ['triceps']], [/bicep|braquial/, ['biceps']],
    [/antebrazo|agarre|muneca/, ['antebrazos']], [/dorsal|redondo/, ['dorsal']],
    [/romboide|escapul/, ['romboides']], [/trapecio/, ['trapecio']], [/serrato/, ['serratos']],
    [/erector|lumbar|espalda baja|paravertebral|multifid/, ['lumbares']], [/oblicuo/, ['oblicuos']],
    [/recto (abdominal|del abdomen|anterior)|abdomen|abdominal|transverso/, ['abdomen']],
    [/espalda alta|toracic|torax/, ['romboides', 'trapecio']]
  ];
  const BROAD = [
    [/full ?body|cuerpo completo/, 'Full body', ALL], [/tren superior/, 'Tren superior', UPPER],
    [/tren inferior|piernas/, 'Tren inferior', LOWER], [/zona media|core|tronco/, 'Zona media', CORE],
    [/cadena posterior/, 'Cadena posterior', ['isquios', 'gluteos', 'lumbares', 'gemelos']],
    [/espalda/, 'Espalda', ['dorsal', 'romboides', 'trapecio', 'lumbares']],
    [/cadera|pelvi/, 'Cadera y pelvis', ['gluteos', 'flexores', 'aductores']],
    [/columna/, 'Columna', ['lumbares', 'romboides']], [/brazo/, 'Brazos', ['biceps', 'triceps', 'antebrazos']]
  ];

  /* Un término de la planilla → {regions, broad} o null si no tiene lugar en la silueta (p. ej. «Sistema cardiovascular»). */
  function analyze(term) {
    const t = strip(term);
    const regs = new Set();
    for (const [re, rs] of SPECIFIC) if (re.test(t)) rs.forEach(r => regs.add(r));
    if (regs.size) return { regions: [...regs], broad: null };
    for (const [re, label, rs] of BROAD) if (re.test(t)) return { regions: rs, broad: label };
    return null;
  }
  const splitTerms = list => (list || []).flatMap(x => String(x).split(/\s*(?:[\/&,]|\by\b)\s*/)).map(s => s.trim()).filter(Boolean);

  /* entries: [{ref, name, muscles, secondary, zone, pending}] → resumen para el mapa y la lista. */
  function summarize(entries) {
    const level = {}; // región → 3 principal, 2 principal amplia, 1.5 secundaria, 1 secundaria amplia
    const terms = new Map(); // etiqueta → {label, kind:'p'|'s', broad, regions, refs:Set}
    const other = new Map(); const pending = [];
    const bump = (r, v) => { level[r] = Math.max(level[r] || 0, v); };
    const note = (label, kind, broad, regions, ref) => {
      const k = kind + '|' + strip(label);
      if (!terms.has(k)) terms.set(k, { label, kind, broad, regions, refs: new Set() });
      terms.get(k).refs.add(ref);
    };
    for (const e of entries) {
      const principal = splitTerms(e.muscles);
      if (!principal.length) pending.push(e);
      const sec = splitTerms(e.secondary);
      if (!principal.length && e.zone) sec.push(e.zone);
      principal.forEach(term => {
        const a = analyze(term);
        if (!a) { const k = strip(term); if (!other.has(k)) other.set(k, { label: cap(term), refs: new Set() }); other.get(k).refs.add(e.ref); return; }
        if (a.broad) { a.regions.forEach(r => bump(r, 2)); note(a.broad, 'p', true, a.regions, e.ref); }
        else a.regions.forEach(r => { bump(r, 3); note(REGIONS[r].label, 'p', false, [r], e.ref); });
      });
      sec.forEach(term => {
        const a = analyze(term);
        if (!a) { const k = strip(term); if (!other.has(k)) other.set(k, { label: cap(term), refs: new Set() }); other.get(k).refs.add(e.ref); return; }
        if (a.broad) { a.regions.forEach(r => bump(r, 1)); note(a.broad + ' (zona amplia)', 's', true, a.regions, e.ref); }
        else a.regions.forEach(r => { bump(r, 1.5); note(REGIONS[r].label, 's', false, [r], e.ref); });
      });
    }
    return { level, terms: [...terms.values()], other: [...other.values()], pending };
  }
  const cap = s => { s = String(s).trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

  /* Silueta: formas simples por región, frente y espalda. */
  const E = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const MIR = (fn) => fn(1) + fn(-1);
  const at = (x, s) => 50 + s * (x - 50);
  const SHAPES = {
    front: {
      deltoides: MIR(s => E(at(29, s), 41, 7, 7)),
      pectoral: MIR(s => `<path d="M${at(50.5, s)} 38 L${at(36, s)} 38 Q${at(32, s)} 46 ${at(36, s)} 55 Q${at(44, s)} 59 ${at(50.5, s)} 55 Z"/>`),
      biceps: MIR(s => E(at(24.5, s), 61, 4.5, 11)), antebrazos: MIR(s => E(at(20.5, s), 94, 4, 13)),
      serratos: MIR(s => E(at(36.5, s), 62, 2.6, 5)), abdomen: `<rect x="43.5" y="58" width="13" height="40" rx="4"/>`,
      oblicuos: MIR(s => E(at(38.6, s), 80, 3.8, 13)), flexores: MIR(s => E(at(42, s), 107, 4, 5)),
      cuadriceps: MIR(s => E(at(42, s), 136, 7, 21)), aductores: MIR(s => E(at(47.6, s), 128, 2.4, 11)),
      tibiales: MIR(s => E(at(42.5, s), 182, 3.4, 15)), antebrazosB: ''
    },
    back: {
      trapecio: `<path d="M41 28 L59 28 L69 38 L50 57 L31 38 Z"/>`, deltpost: MIR(s => E(at(29, s), 41, 7, 7)),
      triceps: MIR(s => E(at(24.5, s), 62, 5, 11)), antebrazos: MIR(s => E(at(20.5, s), 94, 4, 13)),
      dorsal: MIR(s => `<path d="M${at(34, s)} 46 Q${at(44, s)} 54 ${at(48.5, s)} 60 L${at(47, s)} 90 Q${at(39, s)} 84 ${at(36, s)} 72 Z"/>`),
      romboides: `<rect x="45" y="40" width="10" height="17" rx="3"/>`, lumbares: `<rect x="43.5" y="80" width="13" height="21" rx="4"/>`,
      gluteos: MIR(s => E(at(42, s), 116, 8, 9)), isquios: MIR(s => E(at(42, s), 146, 6.5, 18)), gemelos: MIR(s => E(at(42, s), 180, 5, 12))
    }
  };
  const BODY = `<g class="sil"><circle cx="50" cy="15" r="10.5"/><rect x="45" y="24" width="10" height="9" rx="3"/>
    <path d="M28 34 Q50 29 72 34 Q75 50 66 62 L65 100 Q68 108 66 114 L34 114 Q32 108 35 100 L34 62 Q25 50 28 34 Z"/>
    ${MIR(s => `<path d="M${at(29, s)} 36 Q${at(19, s)} 50 ${at(20, s)} 76 Q${at(15, s)} 96 ${at(17, s)} 116 L${at(24, s)} 116 Q${at(25, s)} 96 ${at(27, s)} 78 Q${at(31, s)} 62 ${at(32, s)} 46 Z"/>`)}
    ${MIR(s => `<path d="M${at(35, s)} 112 Q${at(33, s)} 140 ${at(36, s)} 162 Q${at(35, s)} 185 ${at(37, s)} 205 L${at(48, s)} 205 Q${at(48.5, s)} 185 ${at(48, s)} 162 Q${at(50, s)} 136 ${at(49.5, s)} 114 Z"/>`)}</g>`;

  function svg(view, level, sel, ids) {
    const sh = SHAPES[view];
    const parts = Object.keys(sh).filter(k => sh[k] && REGIONS[k]).map(r => {
      const lv = level[r] || 0;
      const cls = lv >= 3 ? 'p' : lv >= 2 ? 'pb' : lv >= 1.5 ? 's' : lv >= 1 ? 'sb' : 'n';
      const on = sel && sel.includes(r) ? ' on' : '';
      return `<g class="rg ${cls}${on}" data-region="${r}" tabindex="0" role="button" aria-label="${REGIONS[r].label}"><title>${REGIONS[r].label}</title>${sh[r]}</g>`;
    }).join('');
    const pid = ids || 'm';
    return `<svg viewBox="0 0 100 212" class="body" aria-label="Silueta ${view === 'front' ? 'frontal' : 'posterior'}">
      <defs><pattern id="${pid}-hp-${view}" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" class="hbg-p"/><line x1="0" y1="0" x2="0" y2="3" class="hln-p"/></pattern>
      <pattern id="${pid}-hs-${view}" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" class="hbg-s"/><line x1="0" y1="0" x2="0" y2="3" class="hln-s"/></pattern></defs>
      <style>.${pid}-${view} .rg.pb{fill:url(#${pid}-hp-${view})}.${pid}-${view} .rg.sb{fill:url(#${pid}-hs-${view})}</style>
      <g class="${pid}-${view}">${BODY}${parts}</g></svg>`;
  }

  root.MelioraMuscles = { REGIONS, analyze, summarize, svg, splitTerms };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MelioraMuscles;
})(typeof globalThis !== 'undefined' ? globalThis : this);
