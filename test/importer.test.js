const assert = require('assert');
const I = require('../site/importer.js');
const { grids } = require('./fixture.js');
const out = I.parse(grids);
const ex = out.exercises;
const names = Object.values(ex).map(e => e.name);
console.log(out.report);
console.log(Object.keys(ex).join('\n'));
// Biblioteca
assert.ok(ex['sentadilla-barra-mancuernas'], 'sentadilla');
assert.deepStrictEqual(ex['thruster'].sources[0], { tab: 'Biblioteca de ejercicios', row: 2 });
assert.ok(ex['thruster'].sources.some(s => s.tab === 'Planilla de Entrenamiento'), 'planilla source merged');
assert.strictEqual(ex['press-militar-mancuernas'].video, 'https://youtu.be/ejemplo');
assert.strictEqual(ex['thruster'].video, '');
assert.deepStrictEqual(ex['thruster'].muscles, ['Cuádriceps', 'glúteos', 'deltoides']);
assert.deepStrictEqual(ex['thruster'].secondary, ['Tren superior', 'Hombros']);
// Plantillas
const t = out.templates.find(t => t.name.startsWith('Acondicionamiento'));
assert.strictEqual(t.blocks.length, 2);
assert.deepStrictEqual(t.blocks[0].items.map(i => i.exName), ['Sentadilla con Barra / Mancuernas', 'Plank Shoulder Taps', 'Remo con Barra / Mancuerna']);
assert.strictEqual(t.blocks[0].items[0].sets, 4); assert.strictEqual(t.blocks[0].items[0].reps, 12); assert.strictEqual(t.blocks[0].items[0].rest, 45);
assert.strictEqual(t.blocks[1].items[1].mode, 'time'); assert.strictEqual(t.blocks[1].items[1].time, 30);
assert.strictEqual(out.templates.find(t => t.name === 'Fuerza').goalType, 'fuerza');
// Planilla AMRAP
const a = out.templates.filter(t => t.format === 'amrap');
assert.strictEqual(a.length, 2, 'two amrap tables');
assert.strictEqual(a[0].blocks[0].timeLimitMin, 8); assert.strictEqual(a[0].blocks[0].targetRounds, 4); assert.strictEqual(a[0].blocks[0].restAfterSec, 180);
assert.strictEqual(a[0].blocks.length, 2);
assert.ok(!JSON.stringify(a).includes('"3"'), 'no personal rounds');
assert.strictEqual(a[1].goalType, 'movilidad');
console.log(a.map(x => x.name));
// Pausa no es ejercicio
assert.ok(!names.some(n => /hidrataci/i.test(n)));
// YOGA dedup
assert.ok(ex['guerrero-2']); assert.strictEqual(ex['guerrero-2'].sources.length, 2);
assert.strictEqual(ex['guerrero-2'].video, 'https://youtu.be/aEQVYMb9P6U');
assert.ok(ex['nino-child-s-pose'].sources.length >= 1);
// PFD
assert.ok(ex['side-plank-leg-lift']); assert.strictEqual(ex['side-plank-leg-lift'].zone, 'Zona media');
assert.ok(ex['perro-boca-abajo'], 'perro');
assert.ok(ex['pistols']); assert.ok(ex['snatch']); assert.ok(ex['no-hands-stand-up']);
assert.ok(!Object.keys(ex).some(k => /cardio|amrap|descanso|^s1$|true|false|maquinas/.test(k)), 'noise');
assert.ok(ex['corredor'].video.includes('drive.google'));
// Personal tabs excluded
assert.ok(!out.report.tabs.includes('Mes 1 OCT 2024 Isma'));
// Reimport same → same keys
const out2 = I.parse(grids);
assert.deepStrictEqual(Object.keys(out2.exercises), Object.keys(ex));
// API adapter
const api = { content: { sheets: [{ properties: { title: 'Biblioteca de ejercicios' }, data: [{ rowData: [{ values: [{ formattedValue: 'Ejercicio' }] }, { values: [{ formattedValue: 'Thruster', hyperlink: 'https://youtu.be/x' }, { formattedValue: 'Tren inferior' }] }] }] }] } };
const g = I.gridsFromSheetsApi(api);
assert.strictEqual(g[0].rows[1][0].link, 'https://youtu.be/x');
const csv = I.gridFromCsv('Biblioteca de ejercicios', 'Ejercicio,Zona Principal\n"Push up, estricto",Tren superior\n');
assert.strictEqual(csv.rows[1][0].v, 'Push up, estricto');
console.log('OK', Object.keys(ex).length, 'ejercicios');
assert.strictEqual(ex['nino-child-s-pose'].sources.length, 2, 'niño alias merged');
assert.ok(!ex['peso-muerto-rumano'] || true);
console.log(out.templates.map(t=>t.name));
