const { chromium } = require('playwright');
const assert = require('assert');
const BASE = 'http://127.0.0.1:8765/test/index.html';
const shots = '/home/user/meliora/test/shots/';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = []; const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
  const U = BASE + '?uid=u-gr';
  await p.goto(U + '#inicio'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.check('#onb input[value=grasa]'); await p.fill('#onb-name', 'Pao'); await p.click('#onb button[type=submit]');
  await p.waitForSelector('text=Tu sistema para descenso de grasa');
  await p.screenshot({ path: shots + '30-inicio-grasa.png', fullPage: true });
  await p.selectOption('#goalsel', 'hipertrofia'); await p.waitForTimeout(300);
  assert.ok(!/Tu sistema para descenso de grasa/.test(await p.textContent('main')), 'solo para grasa');
  await p.selectOption('#goalsel', 'grasa'); await p.waitForTimeout(300);
  console.log('· Inicio muestra el sistema solo con objetivo grasa');
  await p.click('text=Métodos y plan de 6 meses'); await p.waitForSelector('h1:has-text("Descenso de % graso")');
  const t = await p.textContent('main');
  for (const w of ['Circuito cardiovascular', 'Sistema por curva hormonal', 'Ciclo partido de intensidad alta', 'Wingate', 'Boutcher', 'Wisløff', 'Bangsbo', '6° mes']) assert.ok(t.includes(w), w);
  await p.screenshot({ path: shots + '31-metodos.png', fullPage: true });
  // Wisloff 4x(4'x3') total = 4*240 + 3*180 = 1500 s = 25:00
  assert.ok(/Wisløff[\s\S]*?Total 25:00/.test(t), 'total wisloff');
  // Bangsbo: 3 bloques x 5 x 60 s + 2 pausas de 120 = 1140 s = 19:00
  assert.ok(/Bangsbo[\s\S]*?Total 19:00/.test(t), 'total bangsbo');
  await p.click('article:has-text("Bangsbo") [data-act=fl-clock]'); await p.waitForSelector('#sheet .clocksheet');
  const sub = await p.textContent('#clk-sub'); assert.ok(/30 s suave \/ 20 s moderado \/ 10 s a fondo × 5 · 3 bloques con 02:00 de pausa/.test(sub), sub);
  await p.screenshot({ path: shots + '32-bangsbo.png' });
  await p.click('#sheet [data-act=close-sheet]');
  // Ciclo partido corre la secuencia: usar segundos cortos no es posible, verificamos el arranque
  await p.click('article:has-text("Ciclo partido") [data-act=fl-clock]'); await p.fill('#sheet [data-clk=prep]', '0'); await p.click('#sheet [data-act=iv-go]'); await p.waitForTimeout(500);
  assert.ok(/Trabajo · ronda 1 de 1/.test(await p.textContent('#clk-sub')) && /^02:(30|29)$/.test(await p.textContent('#clk-disp')), await p.textContent('#clk-disp'));
  await p.click('#sheet [data-act=iv-reset]'); await p.click('#sheet [data-act=close-sheet]');
  await p.click('article:has-text("Circuito cardiovascular") [data-act=fl-timer][data-s="360"]');
  assert.strictEqual(await p.textContent('#clk-disp'), '06:00'); await p.click('#sheet [data-act=close-sheet]');
  console.log('· métodos: relojes configurados (Bangsbo, ciclo partido, pausa 6´)');
  // secuencia corta con bloques: motor genérico
  await p.goto(U + '#reloj'); await p.waitForSelector('#clk'); await p.click('[data-act=clk-mode][data-m=interval]');
  await p.fill('[data-clk=work]', '1'); await p.fill('[data-clk=rest]', '1'); await p.fill('[data-clk=rounds]', '1'); await p.fill('[data-clk=sets]', '2'); await p.fill('[data-clk=setRest]', '1'); await p.fill('[data-clk=prep]', '0');
  await p.click('[data-act=iv-go]'); await p.waitForTimeout(400); assert.ok(/bloque 1 de 2/.test(await p.textContent('#clk-sub')));
  await p.waitForTimeout(1200); assert.ok(/Pausa entre bloques/.test(await p.textContent('#clk-sub')), await p.textContent('#clk-sub'));
  await p.waitForTimeout(1000); assert.ok(/bloque 2 de 2/.test(await p.textContent('#clk-sub')), await p.textContent('#clk-sub'));
  await p.waitForTimeout(1200); assert.ok(/Terminado/.test(await p.textContent('#clk-sub')));
  console.log('· bloques con pausa entre bloques');
  // plan en la agenda
  await p.goto(U + '#metodos'); await p.waitForSelector('#flf');
  await p.fill('#fl-start', '2027-01-04'); await p.selectOption('#fl-m', '0'); await p.selectOption('#fl-n', '2');
  await p.click('#flf button[type=submit]'); await p.waitForSelector('h1:has-text("Agenda")');
  const items = await p.evaluate(() => window.__meliora && window.__meliora.S.agenda.items);
  // mes 1: 6 días x 4 semanas = 24; mes 2: 7 x 4 = 28
  assert.strictEqual(items.length, 52, 'items ' + items.length);
  const mon = items.find(i => i.date === '2027-01-04'); assert.strictEqual(mon.method, 'ccv');
  const tue = items.find(i => i.date === '2027-01-05'); assert.strictEqual(tue.method, 'ciclo'); assert.strictEqual(tue.eq, 'Bici');
  assert.ok(!items.some(i => i.date === '2027-01-10'), 'domingo mes 1 descanso');
  const feb = items.find(i => i.date === '2027-02-02'); assert.strictEqual(feb.method, 'intermit', 'martes mes 2');
  await p.screenshot({ path: shots + '33-agenda-plan.png', fullPage: true });
  // recargar no duplica
  await p.goto(U + '#metodos'); await p.fill('#fl-start', '2027-01-04'); await p.selectOption('#fl-n', '2'); await p.click('#flf button[type=submit]'); await p.waitForSelector('h1:has-text("Agenda")');
  assert.strictEqual((await p.evaluate(() => window.__meliora.S.agenda.items)).length, 52, 'sin duplicar');
  // marcar hecho
  await p.click('.hist [data-act=cal-day][data-k="2027-01-04"]'); await p.waitForSelector('text=Circuito cardiovascular');
  await p.click('.agrid [data-act=ag-done]'); await p.waitForTimeout(300);
  assert.ok((await p.evaluate(() => window.__meliora.S.agenda.items.find(i => i.date === '2027-01-04').done)), 'hecho');
  await p.click('.agrid [data-act=fl-open]'); await p.waitForSelector('#sheet:has-text("Pausa aeróbica")'); await p.click('#sheet [data-act=close-sheet]');
  console.log('· plan de 2 meses cargado en la agenda, sin duplicar, con hecho');
  await p.setViewportSize({ width: 1300, height: 900 }); await p.goto(U + '#metodos'); await p.waitForTimeout(300);
  await p.screenshot({ path: shots + '34-metodos-desktop.png', fullPage: true });
  console.log('ERRORES:', errors.length ? errors : 'ninguno'); assert.strictEqual(errors.length, 0); console.log('E2E3 OK'); await browser.close();
})().catch(e => { console.error('FALLO', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
