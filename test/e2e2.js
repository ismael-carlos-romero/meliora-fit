const { chromium } = require('playwright');
const assert = require('assert');
const BASE = 'http://127.0.0.1:8765/test/index.html';
const shots = '/home/user/meliora/test/shots/';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = []; const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + '?uid=u-admin&admin=1#inicio'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.screenshot({ path: shots + '20-objetivo.png', fullPage: true });
  await p.check('#onb input[value=grasa]'); await p.fill('#onb-name', 'Isma'); await p.click('#onb button[type=submit]');
  await p.waitForSelector('text=Hola, Isma');
  await p.goto(BASE + '?uid=u-admin&admin=1#admin'); await p.click('text=Leer la planilla'); await p.waitForSelector('text=Vista previa'); await p.click('text=Guardar en la base de datos'); await p.waitForSelector('text=Última importación');
  await p.goto(BASE + '?uid=u-admin&admin=1#inicio'); await p.waitForSelector('text=Recomendadas para');
  const rec = await p.textContent('main'); assert.ok(/Recomendadas para descenso de grasa corporal[\s\S]*Acondicionamiento full body/.test(rec), 'recomendada grasa');
  await p.selectOption('#goalsel', 'movilidad'); await p.waitForTimeout(300);
  assert.ok(/Recomendadas para movilidad[\s\S]*Rutina jueves/i.test(await p.textContent('main')), 'recomendada movilidad');
  await p.selectOption('#goalsel', 'grasa'); await p.waitForTimeout(300);
  console.log('· objetivo primero y plantillas recomendadas OK');
  await p.click('article:has-text("Acondicionamiento full body") >> text=Usar esta plantilla'); await p.waitForSelector('#blocks .item');
  await p.click('[data-act=save]'); await p.waitForTimeout(300);
  // Agenda
  await p.goto(BASE + '?uid=u-admin&admin=1#agenda'); await p.waitForSelector('#agf');
  await p.fill('#ag-t', '07:30'); await p.selectOption('#ag-w', '4'); await p.fill('#ag-n', 'Gimnasio'); await p.click('#agf button[type=submit]'); await p.waitForTimeout(300);
  assert.strictEqual(await p.$$eval('.cdots i.dp', n => n.length) >= 1, true);
  const up = await p.$$eval('h2:has-text("Próximos") + .hist .hcard', n => n.length); assert.strictEqual(up, 4, 'cuatro semanas');
  await p.screenshot({ path: shots + '21-agenda.png', fullPage: true });
  await p.goto(BASE + '?uid=u-admin&admin=1#inicio'); await p.waitForSelector('text=07:30');
  await p.click('.section-h:has-text("Hoy") + .cards [data-act=start]'); await p.waitForSelector('.runhead');
  // reloj dentro de la sesión
  await p.click('[data-act=open-clock]'); await p.waitForSelector('#sheet .clocksheet');
  await p.click('#sheet [data-act=iv-preset][data-id=hiit30]'); assert.ok(/HIIT 30\/30: 10 rondas de 30 s/.test(await p.textContent('#clk-sub')));
  await p.click('#sheet [data-act=close-sheet]');
  await p.click('[data-act=run-exit]'); await p.waitForTimeout(300); await p.click('[data-act=discard]'); await p.click('#sheet [data-x=yes]');
  console.log('· agenda: planificado 4 semanas y comenzado desde Hoy');
  // Relojes
  await p.goto(BASE + '?uid=u-admin&admin=1#reloj'); await p.waitForSelector('#clk');
  await p.fill('[data-clk=work]', '2'); await p.fill('[data-clk=rest]', '1'); await p.fill('[data-clk=rounds]', '2'); await p.fill('[data-clk=prep]', '0');
  await p.fill('[data-clk=pname]', 'Prueba 2/1'); await p.click('[data-act=iv-save]'); await p.waitForTimeout(300);
  assert.ok(/Prueba 2\/1/.test(await p.textContent('#clk')), 'reloj guardado');
  await p.click('[data-act=iv-go]'); await p.waitForTimeout(800);
  assert.ok(/Trabajo · ronda 1 de 2/.test(await p.textContent('#clk-sub')), await p.textContent('#clk-sub'));
  await p.screenshot({ path: shots + '22-intervalos.png' });
  await p.waitForTimeout(1900); assert.ok(/Descanso · ronda 1 de 2/.test(await p.textContent('#clk-sub')), await p.textContent('#clk-sub'));
  await p.waitForTimeout(3600); assert.ok(/Terminado/.test(await p.textContent('#clk-sub')), await p.textContent('#clk-sub'));
  console.log('· intervalos: trabajo → descanso → terminado');
  await p.click('[data-act=clk-mode][data-m=timer]'); await p.fill('[data-clk=tm-min]', '0'); await p.fill('[data-clk=tm-sec]', '2'); await p.click('[data-act=tm-go]'); await p.waitForTimeout(2800);
  assert.strictEqual(await p.textContent('#clk-disp'), '00:00'); console.log('· temporizador llegó a 00:00');
  await p.click('[data-act=clk-mode][data-m=stop]'); await p.click('[data-act=sw-go]'); await p.waitForTimeout(1200); await p.click('[data-act=sw-lap]'); await p.click('[data-act=sw-go]');
  assert.ok(/Vuelta 1/.test(await p.textContent('#clk')) && /^00:01/.test(await p.textContent('#clk-disp'))); console.log('· cronómetro con vueltas');
  await p.screenshot({ path: shots + '23-crono.png' });
  // persistencia del reloj propio tras recargar
  await p.reload(); await p.click('[data-act=clk-mode][data-m=interval]'); await p.waitForTimeout(300); assert.ok(/Prueba 2\/1/.test(await p.textContent('#clk')));
  console.log('ERRORES:', errors.length ? errors : 'ninguno'); assert.strictEqual(errors.length, 0); console.log('E2E2 OK'); await browser.close();
})().catch(e => { console.error('FALLO', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
