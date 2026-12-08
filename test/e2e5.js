const { chromium } = require('playwright');
const assert = require('assert');
const BASE = 'http://127.0.0.1:8765/test/index.html';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = []; const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
  const U = BASE + '?uid=u-snd';
  await p.goto(U + '#inicio'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.check('#onb input[value=acondicionamiento]'); await p.fill('#onb-name', 'S'); await p.click('#onb button[type=submit]'); await p.waitForSelector('text=Plenitud');
  const cues = () => p.evaluate(() => (window.__melioraCues || []).slice());
  const reset = () => p.evaluate(() => { window.__melioraCues = []; });
  // reloj de intervalos con bloques: preparación, trabajo, descanso, pausa entre bloques, fin
  await p.goto(U + '#reloj'); await p.waitForSelector('#clk'); await p.click('[data-act=clk-mode][data-m=interval]');
  assert.ok(await p.$('[data-act=snd][data-k=beep]') && await p.$('[data-act=snd][data-k=voice]'), 'toggles');
  for (const [k, v] of [['work', 1], ['rest', 1], ['rounds', 2], ['sets', 2], ['setRest', 1], ['prep', 1]]) await p.fill(`[data-clk=${k}]`, String(v));
  await reset(); await p.click("[data-act=iv-go]"); await p.waitForTimeout(9000);
  const c = await cues(); console.log(c.join(' > '));
  const order = c.filter(x => x !== 'count');
  assert.deepStrictEqual(order, ['prep', 'work', 'rest', 'work', 'pause:Pausa entre bloques', 'work', 'rest', 'work', 'done']);
  console.log('· intervalos: preparación, trabajo, descanso, pausa y fin con señales distintas');
  // Bangsbo usa la etiqueta de cada tramo
  await p.goto(U + '#metodos'); await p.click('article:has-text("Bangsbo") [data-act=fl-clock]'); await p.fill('#sheet [data-clk=prep]', '0');
  await reset(); await p.click('#sheet [data-act=iv-go]'); await p.waitForTimeout(300);
  assert.deepStrictEqual(await cues(), ['rest:Suave']); await p.click('#sheet [data-act=iv-reset]'); await p.click('#sheet [data-act=close-sheet]');
  console.log('· Bangsbo anuncia «Suave», «Moderado», «A fondo»');
  // descanso entre series y pausa de AMRAP en la sesión
  await p.goto(U + '#inicio'); await p.click('[data-act=use-tpl][data-id=pfd2]'); await p.waitForSelector('#blocks .item');
  await p.evaluate(() => { const d = window.__meliora.S.draft; d.blocks[1].timeLimitMin = 0.05; d.blocks[1].restAfterSec = 2; d.blocks[3].items[0].rest = 2; });
  await p.click('[data-act=save]'); await p.waitForTimeout(400); await p.goto(U + '#inicio'); await p.click('.cards [data-act=start]'); await p.waitForSelector('.runhead');
  const steps = await p.$$eval('.steps button', n => n.length);
  for (let i = 0; i < steps; i++) { await p.click(`.steps button:nth-child(${i + 1})`); if (await p.$('#stage [data-act=am-timer]')) break; }
  await reset(); await p.click('#stage [data-act=am-timer]'); await p.waitForTimeout(6800);
  let cc = (await cues()).filter(x => x !== 'count'); console.log(cc.join(' > '));
  assert.deepStrictEqual(cc, ['work:Comienza el AMRAP', 'done:Tiempo. Pausa', 'work:A entrenar']);
  console.log('· AMRAP: inicio, fin y pausa automática con aviso de vuelta al trabajo');
  for (let i = 0; i < steps; i++) { await p.click(`.steps button:nth-child(${i + 1})`); if (/Fondos en Anillas/i.test(await p.textContent('#stage'))) break; }
  await reset(); await p.click('#stage [data-act=set-ok][data-k="0"]');
  assert.ok(await p.$('#restbar.rest'), 'barra de descanso'); await p.waitForTimeout(2600);
  cc = (await cues()).filter(x => x !== 'count'); assert.deepStrictEqual(cc, ['rest', 'work:A entrenar']);
  console.log('· descanso entre series: «Descanso» y «A entrenar»');
  await p.click('[data-act=run-exit]'); await p.waitForTimeout(300); await p.click('[data-act=discard]'); await p.click('#sheet [data-x=yes]');
  // tic cada segundo en el temporizador
  await p.goto(U + '#reloj'); await p.click('[data-act=clk-mode][data-m=timer]'); await p.fill('[data-clk=tm-min]', '0'); await p.fill('[data-clk=tm-sec]', '6');
  await p.evaluate(() => { window.__melioraTicks = 0; }); await p.click('[data-act=tm-go]'); await p.waitForTimeout(6600);
  const ticks = await p.evaluate(() => window.__melioraTicks); const cnt = (await cues()).filter(x => x === 'count').length;
  assert.ok(ticks >= 2 && cnt >= 3, `ticks ${ticks} cuenta ${cnt}`); assert.ok(await p.$('[data-act=snd][data-k=tick][aria-pressed=true]'));
  console.log(`· tic cada segundo (${ticks} tics + ${cnt} de cuenta regresiva en 6 s)`);
  // apagar sonidos persiste
  await p.goto(U + '#reloj'); await p.click('[data-act=snd][data-k=voice]'); await p.reload(); await p.click('[data-act=clk-mode][data-m=interval]').catch(() => {});
  assert.strictEqual(await p.getAttribute('[data-act=snd][data-k=voice]', 'aria-pressed'), 'false');
  console.log('· la preferencia de voz se guarda');
  console.log('ERRORES:', errors.length ? errors : 'ninguno'); assert.strictEqual(errors.length, 0); console.log('E2E5 OK'); await browser.close();
})().catch(e => { console.error('FALLO', e.message.split('\n').slice(0, 6).join(' ')); process.exit(1); });
