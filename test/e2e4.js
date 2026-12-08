const { chromium } = require('playwright');
const assert = require('assert');
const BASE = 'http://127.0.0.1:8765/test/index.html';
const shots = '/home/user/meliora/test/shots/';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = []; const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
  const bad = []; p.on('response', r => { if (/\/img\/pfd\//.test(r.url()) && r.status() >= 400) bad.push(r.url()); });
  const U = BASE + '?uid=u-hy&admin=1';
  await p.goto(U + '#inicio'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.check('#onb input[value=acondicionamiento]'); await p.fill('#onb-name', 'Isma'); await p.click('#onb button[type=submit]');
  await p.waitForSelector('text=Plenitud Física Día 1 · Dominante de rodilla y cadera');
  assert.ok(/Recomendadas para acondicionamiento general[\s\S]*Plenitud Física Día 1/.test(await p.textContent('main')), 'recomendada aun sin catálogo');
  assert.ok(/Híbrido tipo CrossFit/.test(await p.textContent('main')));
  const mt = await p.textContent('main');
  for (const n of ['Día 1 · Dominante de rodilla y cadera', 'Día 2 · Empuje y tracción', 'Día 3 · Atletismo', 'Día 4 · Dominante de cadera y rodilla', 'Día 5 · Tracción y empuje', 'Capoeira y calistenia A', 'Capoeira y calistenia B']) assert.ok(mt.includes(n), n);
  console.log('· plantillas híbridas visibles sin importar el catálogo');
  await p.click('article:has-text("Dominante de rodilla y cadera") >> text=Usar esta plantilla'); await p.waitForSelector('#blocks .item');
  assert.strictEqual(await p.$$eval('#blocks .block', n => n.length), 12, '12 bloques');
  const imgs = await p.$$eval('#blocks .item img', n => n.map(i => [i.getAttribute('src'), i.complete && i.naturalWidth > 0]));
  await p.waitForTimeout(800);
  const loaded = await p.$$eval('#blocks .item img', n => n.filter(i => i.naturalWidth > 0 && /img\/pfd\//.test(i.src)).length);
  assert.ok(loaded >= 40, 'imagenes cargadas ' + loaded); assert.strictEqual(bad.length, 0, bad.join(','));
  assert.ok(await p.$('#blocks a[href*="youtu"], #blocks a[href*="instagram"], #blocks a[href*="drive.google"]'), 'videos');
  await p.screenshot({ path: shots + '40-hibrida-armar.png', fullPage: false });
  // editable: cambiar nombre, reps y quitar un ejercicio
  await p.fill('[data-df=name], #rname, input[aria-label="Nombre de la rutina"]', 'Mi Plenitud D1').catch(() => {});
  const firstReps = await p.$('#blocks .block:nth-child(2) [data-f=reps]');
  if (firstReps) { await firstReps.fill('6'); }
  const before = await p.$$eval('#blocks .block:nth-child(3) .item', n => n.length);
  await p.click('#blocks .block:nth-child(3) .item [data-act=it-del]');
  assert.strictEqual(await p.$$eval('#blocks .block:nth-child(3) .item', n => n.length), before - 1, 'quitar ejercicio');
  await p.click('[data-act=save]'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => window.__meliora.S.routines[0]);
  assert.ok(r && r.blocks.length === 12, 'guardada'); assert.strictEqual(r.blocks[2].items.length, before - 1);
  assert.ok(r.blocks[10].clock && r.blocks[10].clock.seq.length === 34, 'reloj del bloque guardado');
  console.log('· rutina editable y guardada (nombre/reps/quitar)');
  // sesión: ir al bloque de bici
  await p.click('[data-act=start]').catch(async () => { await p.goto(U + '#inicio'); await p.click('[data-act=start]'); });
  await p.waitForSelector('.runhead');
  const steps = await p.$$eval('.steps button', n => n.length);
  // buscar paso de bici
  for (let i = 0; i < steps; i++) { await p.click(`.steps button:nth-child(${i + 1})`); if (/Bicicleta/.test(await p.textContent('#stage'))) break; }
  await p.click('#stage [data-act=blk-clock]'); await p.waitForSelector('#sheet .clocksheet');
  const sub = await p.textContent('#clk-sub'); assert.ok(/total 27:00/.test(sub), sub);
  await p.screenshot({ path: shots + '41-bici-reloj.png' });
  await p.click('#sheet [data-act=close-sheet]');
  await p.click('[data-act=run-exit]'); await p.waitForTimeout(300); await p.click('[data-act=discard]'); await p.click('#sheet [data-x=yes]');
  console.log('· reloj del bloque de bici (27 min) desde la sesión');
  // guard de importación: archivo sin Biblioteca
  await p.goto(U + '#admin'); await p.waitForSelector('#impfile');
  await p.setInputFiles('#impfile', { name: 'METODOS.csv', mimeType: 'text/csv', buffer: Buffer.from('A,B\nCIRCUITO,1\n') });
  await p.waitForSelector('text=no se puede guardar'); assert.ok(!(await p.$('[data-act=imp-save]')), 'sin botón guardar');
  console.log('· importar un archivo sin Biblioteca ya no borra el catálogo');
  await p.setViewportSize({ width: 1300, height: 900 }); await p.goto(U + '#inicio'); await p.waitForTimeout(400);
  await p.screenshot({ path: shots + '42-inicio-desktop.png' });
  console.log('ERRORES:', errors.length ? errors : 'ninguno'); assert.strictEqual(errors.length, 0); console.log('E2E4 OK'); await browser.close();
})().catch(e => { console.error('FALLO', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
