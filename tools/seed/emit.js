// Genera site/seed.js a partir de /tmp/seed/grids.json (ver README).
const fs = require('fs');
const I = require('../../site/importer.js');
const g = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/seed/grids.json', 'utf8'));
const r = I.parse(g);
// Las filas de Planilla de Entrenamiento y YOGA salen del PDF, no de la planilla: no se muestran.
const pdfTab = t => /^(Planilla de Entrenamiento|YOGA)$/.test(t);
for (const t of r.templates) if (t.source && pdfTab(t.source.tab)) delete t.source.rows;
for (const e of Object.values(r.exercises)) for (const s of e.sources || []) if (pdfTab(s.tab)) { delete s.row; delete s.col; }
for (const t of r.templates) for (const b of t.blocks) for (const it of b.items) if (it.src && pdfTab(it.src.tab)) delete it.src.row;
const out = { source: 'Planilla «1-RUTINAS FITNESS ISMA 2022-2023» (pestañas de catálogo, sin registros personales)', builtAt: '2026-12-08', exercises: r.exercises, templates: r.templates, report: r.report };
fs.writeFileSync(__dirname + '/../../site/seed.js', '/* Catálogo base incluido en la app. Generado por tools/seed/emit.js; no editar a mano. */\nwindow.MelioraSeed = ' + JSON.stringify(out) + ';\n');
console.log(JSON.stringify(r.report));
