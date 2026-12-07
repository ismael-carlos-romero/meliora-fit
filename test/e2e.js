// Recorrido completo con datos de la planilla, en runtime simulado.
const { chromium } = require('playwright');
const assert = require('assert');
const BASE = 'http://127.0.0.1:8765/test/index.html';
const shots = '/home/user/meliora/test/shots/';
require('fs').mkdirSync(shots, { recursive: true });
const log = (...a) => console.log('·', ...a);

async function dnd(page, src, dst) {
  await page.evaluate(([src, dst]) => {
    const a = document.querySelector(src), b = document.querySelector(dst); const dt = new DataTransfer();
    const r = b.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 10, clientY: r.bottom - 4 };
    a.dispatchEvent(new DragEvent('dragstart', o)); b.dispatchEvent(new DragEvent('dragover', o)); b.dispatchEvent(new DragEvent('drop', o)); a.dispatchEvent(new DragEvent('dragend', o));
  }, [src, dst]);
}
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  const errors = [];
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  ctx.on('response', r => { if (r.status() === 404) console.log('404:', r.url()); });

  // 1) Administrador importa el catálogo
  await page.goto(BASE + '?uid=u-admin&admin=1#inicio');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.fill('#onb-name', 'Admin'); await page.click('#onb button[type=submit]');
  await page.waitForSelector('text=Hola, Admin');
  await page.goto(BASE + '?uid=u-admin&admin=1#admin');
  await page.click('text=Leer la planilla');
  await page.waitForSelector('text=Vista previa');
  await page.screenshot({ path: shots + '01-admin-preview.png', fullPage: false });
  await page.click('text=Guardar en la base de datos');
  await page.waitForSelector('text=Última importación');
  const nEx = await page.evaluate(() => Object.keys(window.__meliora.S.catalog.exercises).length);
  log('catálogo importado', nEx, 'ejercicios');
  // reimportar no duplica
  await page.click('text=Leer la planilla'); await page.waitForSelector('text=Vista previa');
  const prevTxt = await page.textContent('.notice'); assert.ok(/0 nuevos/.test(prevTxt), 'reimport sin nuevos: ' + prevTxt);
  await page.click('text=Guardar en la base de datos'); await page.waitForTimeout(200);
  assert.strictEqual(await page.evaluate(() => Object.keys(window.__meliora.S.catalog.exercises).length), nEx);
  // Admin completa un video y músculos de un pendiente
  await page.selectOption('#af', 'pend');
  await page.click('tr:has-text("Side plank leg lift") >> text=Editar');
  await page.fill('#a-video', 'https://youtu.be/sideplank'); await page.fill('#a-mus', 'Oblicuos, glúteo medio');
  await page.click('#admf button[type=submit]'); await page.waitForTimeout(200);
  const sp = await page.evaluate(() => { const S = window.__meliora.S; return S.overrides['side-plank-leg-lift']; });
  assert.strictEqual(sp.video, 'https://youtu.be/sideplank'); log('admin completó video y músculos');
  // la reimportación conserva lo editado por admin
  await page.click('text=Leer la planilla'); await page.waitForSelector('text=Vista previa'); await page.click('text=Guardar en la base de datos'); await page.waitForTimeout(200);
  assert.strictEqual(await page.evaluate(() => window.__meliora.S.overrides['side-plank-leg-lift'].video), 'https://youtu.be/sideplank');

  // 2) Ana crea su cuenta
  const ana = await ctx.newPage(); ana.on('pageerror', e => errors.push('ana: ' + e.message));
  await ana.goto(BASE + '?uid=u-ana#inicio');
  await ana.waitForSelector('#onb'); await ana.screenshot({ path: shots + '02-registro.png' });
  await ana.fill('#onb-name', 'Ana'); await ana.check('#onb input[value=fuerza]'); await ana.click('#onb button[type=submit]');
  await ana.waitForSelector('text=Hola, Ana');
  assert.ok(await ana.isHidden('#tab-admin'), 'Ana no ve Catálogo');
  await ana.screenshot({ path: shots + '03-inicio.png', fullPage: true });
  // Abre plantilla Fuerza
  await ana.click('article:has(h3:text-is("Acondicionamiento full body / apoyo al descenso de grasa")) >> text=Usar esta plantilla');
  await ana.waitForSelector('#blocks .item');
  const before = await ana.textContent('#mapcol');
  const itemsBefore = await ana.$$eval('#blocks .item', n => n.length);
  // Arrastra Thruster al bloque 2
  await ana.fill('#lib [data-filter=q]', 'thruster'); await ana.waitForTimeout(400);
  await dnd(ana, '#lib .ex[data-ex="thruster"]', '#blocks .block:nth-child(2) .items');
  await ana.waitForTimeout(100);
  const itemsAfter = await ana.$$eval('#blocks .item', n => n.length);
  assert.strictEqual(itemsAfter, itemsBefore + 1, 'drag agregó un ejercicio');
  const b2 = await ana.$$eval('#blocks .block:nth-child(2) .item h4', n => n.map(x => x.textContent));
  assert.ok(b2.includes('Thruster'), 'Thruster en bloque 2: ' + b2);
  const after = await ana.textContent('#mapcol');
  log('mapa actualizado al arrastrar');
  assert.notStrictEqual(after, before, 'el mapa cambió');
  // Selección de músculo → ejercicios que lo trabajan
  await ana.click('#mapcol .mlist button:has-text("Cuádriceps")');
  const selTxt = await ana.textContent('#mapcol .selbox'); assert.ok(/Thruster/.test(selTxt), selTxt); log('selección:', selTxt.trim().slice(0, 90));
  // Mover entre bloques con arrastre y reordenar con botones
  await ana.evaluate(() => { const h = [...document.querySelectorAll('#blocks .item h4')].find(x => x.textContent === 'Thruster'); h.closest('.item').id = 'thr'; });
  await dnd(ana, '#thr', '#blocks .block:nth-child(1) .items');
  assert.ok((await ana.$$eval('#blocks .block:nth-child(1) .item h4', n => n.map(x => x.textContent))).includes('Thruster'), 'movido a bloque 1');
  await ana.click('#blocks .item:has(h4:text-is("Thruster")) [data-act=it-up]');
  await ana.screenshot({ path: shots + '04-armador.png', fullPage: false });
  // Carga planificada y guardar
  await ana.fill('#blocks .item:has(h4:text-is("Sentadilla con Barra / Mancuernas")) [data-f=load]', '60');
  await ana.fill('#rname', 'Fuerza Ana');
  await ana.click('[data-act=save]'); await ana.waitForTimeout(200);
  const r1 = await ana.evaluate(() => window.__meliora.S.routines[0]);
  assert.strictEqual(r1.version, 1); log('rutina guardada', r1.name, 'v' + r1.version);
  // Comenzar sesión
  await ana.click('[data-act=save-start]'); await ana.waitForSelector('.runhead');
  await ana.screenshot({ path: shots + '05-sesion.png' });
  // primer paso: ejercicio de series; registrar series con carga
  const stepCount = await ana.$$eval('.steps button', n => n.length);
  for (let i = 0; i < stepCount - 1; i++) {
    const isAmrap = await ana.$('.rounds');
    if (isAmrap) { await ana.click('[data-act=round][data-d="1"]'); await ana.click('[data-act=next]'); continue; }
    const loads = await ana.$$('[data-sf=load]');
    for (const l of loads) await l.fill('60');
    const n = await ana.$$eval('.setrow', x => x.length);
    for (let k = 0; k < n; k++) await ana.click(`[data-act=set-ok][data-k="${k}"]`);
    if (i === 1) { await ana.click('[data-act=it-status][data-s=skipped]'); continue; }
    await ana.click('[data-act=next]');
  }
  await ana.waitForSelector('text=Terminar sesión');
  await ana.fill('[data-runnote]', 'Buena energía');
  await ana.click('[data-act=finish]');
  await ana.waitForSelector('text=Copia de la rutina tal como se ejecutó');
  await ana.screenshot({ path: shots + '06-detalle.png', fullPage: true });
  // Cerrar y volver a entrar
  await ana.close();
  const ana2 = await ctx.newPage(); ana2.on('pageerror', e => errors.push('ana2: ' + e.message));
  await ana2.goto(BASE + '?uid=u-ana#historial');
  await ana2.waitForSelector('text=Sesiones');
  const hist = await ana2.$$eval('.hcard', n => n.length); assert.strictEqual(hist, 1);
  const prog = await ana2.textContent('.prog'); assert.ok(/1\/12/.test(prog), prog); log('historial recuperado, avance', prog.trim());
  // Sesión interrumpida y retomada
  await ana2.goto(BASE + '?uid=u-ana#inicio'); await ana2.waitForSelector('text=Mis rutinas');
  await ana2.click('[data-act=start]'); await ana2.waitForSelector('.runhead');
  await ana2.fill('[data-set="0"][data-sf=reps]', '4'); await ana2.click('[data-act=set-ok][data-k="0"]');
  await ana2.waitForTimeout(900);
  await ana2.reload(); await ana2.goto(BASE + '?uid=u-ana#inicio');
  try { await ana2.waitForSelector('text=Retomar sesión', { timeout: 5000 }); } catch (e) { console.log('MAIN', ana2.url(), (await ana2.textContent('main')).slice(0, 300)); throw e; }
  await ana2.click('[data-act=resume]'); await ana2.waitForSelector('.runhead');
  assert.strictEqual(await ana2.inputValue('[data-set="0"][data-sf=reps]'), '4'); assert.ok(await ana2.$('.setrow.ok'), 'serie hecha conservada'); log('sesión interrumpida retomada con su avance');
  await ana2.click('[data-act=run-exit]'); await ana2.waitForTimeout(200);
  // descartar para seguir
await ana2.waitForSelector('text=Retomar sesión'); await ana2.click('[data-act=discard]'); await ana2.click('#sheet [data-x=yes]'); await ana2.waitForTimeout(200);
  // Editar la rutina: cambio sustancial → versión 2; la sesión previa se conserva intacta
  await ana2.click('[data-act=edit]'); await ana2.waitForSelector('#blocks .item');
  await ana2.click('#blocks .item:has(h4:text-is("Thruster")) [data-act=it-del]');
  await ana2.click('[data-act=save]'); await ana2.waitForTimeout(300);
  const r2 = await ana2.evaluate(() => window.__meliora.S.routines.find(r => r.name === 'Fuerza Ana'));
  assert.strictEqual(r2.version, 2, 'nueva versión');
  const oldSnap = await ana2.evaluate(() => window.__meliora.S.sessions.find(s => s.status === 'done').snapshot.blocks.flatMap(b => b.items.map(i => i.exName)));
  assert.ok(oldSnap.includes('Thruster'), 'la sesión conserva la rutina ejecutada'); log('edición → versión 2; sesión anterior intacta');
  await ana2.screenshot({ path: shots + '07-version2.png' });
  // 12 sesiones: simula 12 sesiones válidas en la versión 2 (cargas crecientes) y verifica la comparación
  await ana2.evaluate(() => {
    const S = window.__meliora.S; const r = S.routines.find(x => x.name === 'Fuerza Ana');
    const db = JSON.parse(localStorage.getItem('mockdb'));
    for (let n = 0; n < 12; n++) {
      const results = {}; const blockResults = {};
      r.blocks.forEach(b => b.items.forEach(it => { results[it.id] = { status: 'done', note: '', sets: Array.from({ length: it.sets || 1 }, () => ({ reps: it.reps, load: it.reps ? 50 + n * 2.5 : null, time: it.time || null, done: true })) }; }));
      const d = new Date(Date.UTC(2026, 9, 1 + n * 2)).toISOString();
      db['data/users/u-ana/s_sim' + n] = { kind: 'session', routineId: r.id, routineName: r.name, routineVersion: 2, goalType: r.goalType, snapshot: { name: r.name, version: 2, blocks: r.blocks, metric: null }, startedAt: d, endedAt: d, durationSec: 2400, status: 'done', valid: true, results, blockResults };
    }
    if (n => 0) delete db['data/users/u-ana/s_sim3'].results[r.blocks[1].items[0].id];
    localStorage.setItem('mockdb', JSON.stringify(db));
  });
  await ana2.goto(BASE + '?uid=u-ana#inicio'); await ana2.reload();
  await ana2.waitForSelector('text=Mis rutinas');
  await ana2.click('[data-act=edit]'); await ana2.waitForSelector('.plan');
  const plan = await ana2.textContent('.plan'); log('plan 12:', plan.replace(/\s+/g, ' ').slice(0, 300));
  assert.ok(/12\/12/.test(plan) && /Cambio observado/.test(plan), 'comparación a la sesión 12');
  assert.ok(/50 kg → 77.5 kg/.test(plan), 'valores de carga');
  await ana2.screenshot({ path: shots + '08-doce.png', fullPage: false });
  // Comparar ejercicio en historial
  await ana2.goto(BASE + '?uid=u-ana#historial'); await ana2.waitForSelector('text=Comparar ejercicios');
  await ana2.click('text=Comparar ejercicios'); await ana2.waitForSelector('#cmpsel');
  const cmp = await ana2.textContent('main'); assert.ok(/Condición:/.test(cmp)); log('comparación por condiciones OK');

  // 3) Beto: otra cuenta, solo sus registros
  const beto = await ctx.newPage(); beto.on('pageerror', e => errors.push('beto: ' + e.message));
  await beto.goto(BASE + '?uid=u-beto#inicio');
  await beto.fill('#onb-name', 'Beto'); await beto.click('#onb button[type=submit]'); await beto.waitForSelector('text=Hola, Beto');
  assert.ok(/Todavía no guardaste rutinas/.test(await beto.textContent('main')), 'Beto no ve rutinas de Ana');
  const leak = await beto.evaluate(async () => { const db = await window.claude.use('db'); const d = await db.doc('data/users/u-ana/profile').get(); let w = 'ok'; try { await db.doc('data/users/u-ana/x_hack').set({ a: 1 }); } catch (e) { w = e.code; } let c = 'ok'; try { await db.doc('catalog/sheet').set({}); } catch (e) { c = e.code; } return { read: d.exists, write: w, catalog: c }; });
  assert.deepStrictEqual(leak, { read: false, write: 'invalid_argument', catalog: 'invalid_argument' }); log('aislamiento entre cuentas (simulado):', JSON.stringify(leak));
  await beto.goto(BASE + '?uid=u-beto#historial'); await beto.waitForSelector('text=Sesiones');
  assert.strictEqual(await beto.$$eval('.hcard', n => n.length), 0);

  // 4) Celular: armar solo con botones táctiles
  const mob = await browser.newContext({ storageState: await ctx.storageState(), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mp = await mob.newPage(); mp.on('pageerror', e => errors.push('mob: ' + e.message));
  await mp.goto(BASE + '?uid=u-cami#inicio');
  await mp.fill('#onb-name', 'Cami'); await mp.click('#onb button[type=submit]'); await mp.waitForSelector('text=Hola, Cami');
  await mp.screenshot({ path: shots + '09-movil-inicio.png' });
  await mp.click('[data-act=new-draft] >> nth=0'); await mp.waitForSelector('#blocks');
  await mp.click('[data-act=open-lib]'); await mp.waitForSelector('#sheet .libsheet');
  await mp.fill('#sheet [data-filter=q]', 'plank'); await mp.waitForTimeout(400);
  await mp.click('#sheet [data-act=add-ex] >> nth=0'); await mp.click('#sheet [data-act=add-ex] >> nth=1');
  await mp.click('#sheet [data-act=close-sheet]');
  await mp.click('[data-act=add-block][data-type=amrap]');
  await mp.selectOption('#blocks .item >> nth=0 >> [data-move]', { index: 1 });
  const amItems = await mp.$$eval('#blocks .block:nth-child(2) .item', n => n.length); assert.strictEqual(amItems, 1, 'movido con selector');
  await mp.click('#blocks .block:nth-child(1) .item [data-act=it-del]');
  await mp.fill('#blocks .block:nth-child(2) [data-bf=timeLimitMin]', '10');
  await mp.screenshot({ path: shots + '10-movil-armador.png', fullPage: true });
  await mp.click('[data-act=save-start]'); await mp.waitForSelector('.rounds');
  await mp.click('[data-act=am-timer]'); await mp.click('[data-act=round][data-d="1"]'); await mp.click('[data-act=round][data-d="1"]');
  await mp.screenshot({ path: shots + '11-movil-amrap.png' });
  await mp.click('[data-act=next]'); await mp.click('[data-act=finish]'); await mp.waitForSelector('text=2 vueltas');
  log('móvil: armado con botones y AMRAP registrado');
  // ancho mínimo sin desborde
  const ow = await mp.evaluate(() => document.documentElement.scrollWidth); assert.ok(ow <= 390, 'sin desborde horizontal ' + ow);

  console.log('ERRORES DE PÁGINA:', errors.length ? errors : 'ninguno');
  assert.strictEqual(errors.length, 0);
  console.log('E2E OK');
  await browser.close();
})().catch(e => { console.error('FALLO', e); process.exit(1); });
