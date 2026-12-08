/* Sistemas para descenso de % graso, tomados de la planilla de Ismael.
   Nombres y tiempos tal como figuran en la planilla; las explicaciones son de uso práctico. */
(function () {
  const seq = (pairs) => pairs.flatMap(([w, r]) => [{ l: 'Trabajo', s: w, k: 'work' }, { l: 'Pausa', s: r, k: 'rest' }]);
  const DURING = [
    { title: 'Métodos con sobrecarga', items: [
      { id: 'ccv', name: 'Circuito cardiovascular', detail: 'Pausa aeróbica de 3´ o 6´', explain: 'Circuito de ejercicios con carga. Entre vueltas hacés una pausa activa aeróbica (bici, elíptica, trote suave) de 3 o 6 minutos en lugar de quedarte quieto.', timers: [180, 360], load: true },
      { id: 'cap', name: 'Circuito de acción cardíaca periférica', detail: 'Pausa aeróbica de 3´ o 6´', explain: 'Circuito con carga que alterna ejercicios de tren superior y tren inferior para que la sangre se mueva de una zona a otra. Entre vueltas, pausa aeróbica de 3 o 6 minutos.', timers: [180, 360], load: true },
      { id: 'curva', name: 'Sistema por curva hormonal', detail: 'Aeróbico continuo al final, 20´', explain: 'Primero el trabajo con carga y al terminar 20 minutos de aeróbico continuo.', timers: [1200], load: true },
      { id: 'block', name: 'Block training', detail: '10" × pausa aeróbica de 3´ o 6´', explain: 'Bloques de esfuerzo de 10 segundos con carga, separados por una pausa aeróbica de 3 o 6 minutos.', timers: [180, 360], load: true },
      { id: 'intermit', name: 'Entrenamiento intermitente', detail: '10" × 50", 7, 5 o más vueltas', explain: '10 segundos de esfuerzo intenso y 50 segundos de recuperación por cada minuto. Se repite 5, 7 o más vueltas.', clock: { name: 'Intermitente 10/50', work: 10, rest: 50, rounds: 7 }, load: true },
      { id: 'efaid', name: 'E.F.A.I.D.%G.', detail: 'Según la planilla', explain: 'Método de la planilla sin detalle cargado todavía.', load: true }
    ] },
    { title: 'Métodos sin sobrecarga', items: [
      { id: 'continuum', name: 'Continuum energético aeróbico', detail: '2:30 h en adelante', explain: 'Trabajo aeróbico continuo a ritmo parejo, sin pausas, con la duración que indica la planilla.' },
      { id: 'ciclo', name: 'Ciclo partido de intensidad alta', detail: '2´30"×30" / 2´15"×45" / 2´×1´ / 1´45"×1´15"', explain: 'En bici o elíptica: cuatro tramos de 3 minutos donde el trabajo intenso se acorta y la pausa se alarga en cada tramo.', clock: { name: 'Ciclo partido', seq: seq([[150, 30], [135, 45], [120, 60], [105, 75]]), rounds: 1 } },
      { id: 'block2', name: 'Block training sin carga', detail: '10" × 3´ o 6´', explain: 'Esfuerzos de 10 segundos sin carga externa, separados por 3 o 6 minutos de trabajo aeróbico.', timers: [180, 360] }
    ] }
  ];
  const POST = [
    { id: 'gibala8', name: 'Gibala', detail: '8 × (20" × 2´)', clock: { work: 20, rest: 120, rounds: 8 } },
    { id: 'wingate', name: 'Wingate', detail: '3/4 × (30" × 4´)', clock: { work: 30, rest: 240, rounds: 4 } },
    { id: 'tabata8', name: 'Tabata', detail: '8 × (20" : 10")', clock: { work: 20, rest: 10, rounds: 8 } },
    { id: 'gaitanos', name: 'Gaitanos', detail: '10 × (6" × 30")', clock: { work: 6, rest: 30, rounds: 10 } },
    { id: 'boutcher', name: 'Boutcher', detail: '60 × (8" × 12")', clock: { work: 8, rest: 12, rounds: 60 } },
    { id: 'bangsbo', name: 'Bangsbo', detail: '2 × 3 × 5 (10 : 20 : 30)', note: 'Cada minuto: 30" suave, 20" moderado y 10" a fondo. 5 minutos por bloque y 2´ de pausa entre bloques.', clock: { seq: [{ l: 'Suave', s: 30, k: 'rest' }, { l: 'Moderado', s: 20, k: 'work' }, { l: 'A fondo', s: 10, k: 'work' }], rounds: 5, sets: 3, setRest: 120 } },
    { id: 'trapp', name: 'Trapp', detail: '20 × (24" × 36")', clock: { work: 24, rest: 36, rounds: 20 } },
    { id: 'gibala10', name: 'Gibala', detail: '10 × (1´ × 1´)', clock: { work: 60, rest: 60, rounds: 10 } },
    { id: 'wisloff', name: 'Wisløff', detail: '4 × (4´ × 3´)', clock: { work: 240, rest: 180, rounds: 4 } }
  ];
  POST.forEach(p => { p.clock.name = `${p.name} ${p.detail}`; });
  const M = (id, eq) => id ? { id, eq: eq || '' } : null;
  const B = 'Bici', E = 'Elíptica';
  const MESO = [
    { name: '1° mes (noviembre)', days: [M('ccv'), M('ciclo', B), M('ccv'), M('ciclo', B), M('ccv'), M('ciclo', B), null] },
    { name: '2° mes (diciembre)', days: [M('ccv'), M('intermit'), M('ccv'), M('intermit'), M('ccv'), M('ciclo', B), M('ciclo', E)] },
    { name: '3° mes', days: [M('ccv'), M('ciclo', B), M('ccv'), M('ciclo', B), M('ccv'), M('intermit'), M('ciclo', B)] },
    { name: '4° mes', days: [M('ccv'), M('ciclo', E), M('cap'), M('intermit'), M('ccv'), M('ciclo', E), M('block')] },
    { name: '5° mes', days: [M('cap'), M('block'), M('cap'), M('intermit'), M('ccv'), M('ciclo', E), M('intermit')] },
    { name: '6° mes', days: [M('cap'), M('block'), M('cap'), M('intermit'), M('ccv'), M('ciclo', E), M('intermit')] }
  ];
  const ALL = DURING.flatMap(g => g.items).concat(POST);
  const byId = id => ALL.find(m => m.id === id);
  window.MelioraFatLoss = { DURING, POST, MESO, byId };
})();
