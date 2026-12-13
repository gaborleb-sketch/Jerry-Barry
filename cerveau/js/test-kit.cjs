// Scénario de reprise : bombe posée, toute l'attaque est morte, aucun défenseur n'a de kit, un kit est au sol.
// Barry doit aller ramasser le kit puis désamorcer. Échec si la bombe n'est pas désamorcée en 12 tours.
//   node js/test-kit.cjs [niveau]   (difficile par défaut)
globalThis.REGLAGES = { molotov: '4_cases', prix_roquettes: 500 };
const path = require('node:path'), readline = require('node:readline'), { spawn } = require('node:child_process');
const E = require('./engine.cjs'), C = require('./common.cjs')(E);
const niveau = process.argv[2] || 'difficile';
const EXE = process.env.CERVEAU_EXE || path.join(__dirname, '..', 'target', 'release', 'cerveau' + (process.platform === 'win32' ? '.exe' : ''));
const p = spawn(EXE, ['serve', niveau], { stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, STYLES_FILE: path.join(__dirname, '..', 'styles.txt') } });
const att = []; readline.createInterface({ input: p.stdout }).on('line', l => att.shift()(l));
const ask = q => new Promise(r => { att.push(r); p.stdin.write(q + '\n') });

function scene(bombe, kit, defenseurs) {
  E.init({ budget: 750, drill: 'combat', level: .5, weapon: 'Assaut' });
  const s = E.s; s.crates = []; s.effects = []; s.pending = []; s.drops = [{ ...kit, k: 'Kit' }];
  for (const u of s.units) Object.assign(u, { hp: 0, x: -1, y: -1, inv: [], watch: null, armor: 0, w: u.dog ? 'Chien' : 'Pistolet' });
  for (const [id, x, y] of defenseurs) Object.assign(E.unit(id), { x, y, hp: 2, loaded: true });
  Object.assign(s, { stage: 'play', ap: 2, turn: 'B', attack: 'J', brief: false, round: 2, walk: null, bomb: bombe });
  s.clock.defuse = 600;
}
async function jouer(nom, bombe, kit, defenseurs) {
  await ask('NEW'); await ask('BUDGET 120 64 60 8');
  scene(bombe, kit, defenseurs);
  let tours = 0;
  while (E.s.stage === 'play' && tours < 12) {
    if (E.s.turn === 'J') { C.playRaw({ op: 'end' }); continue }
    tours++;
    const copie = JSON.parse(JSON.stringify(E.s)); copie.stage = 'play';
    for (const e of copie.effects) e.molotov = e.type === 'fire' && !e.flame;
    const [liste] = (await ask('PLAY ' + C.ser(copie))).split('#');
    if (process.env.TRACE) console.log('   tour', tours, liste, '|', E.s.units.filter(u => u.hp > 0).map(u => u.id + '(' + u.x + ',' + u.y + ')' + u.inv.join('+')).join(' '), 'sol', JSON.stringify(E.s.drops));
    for (const t of liste.split(';').filter(Boolean)) { if (E.s.stage !== 'play' || E.s.turn !== 'B') break; C.playRaw(C.parseAct(E.s, t)) }
  }
  const ok = E.s.stage !== 'play' && (E.s.roundWinner === 'B' || E.s.winner === 'B');
  console.log(`${ok ? '  ok  ' : ' ECHEC '}${nom} : ${ok ? 'désamorcée en ' + tours + ' tours' : 'pas désamorcée après ' + tours + ' tours'}`);
  return ok;
}
(async () => {
  console.log('Reprise sans kit, niveau ' + niveau);
  const r = [
    await jouer('kit loin de la bombe A', { x: 14, y: 4 }, { x: 8, y: 12 }, [['B1', 8, 9], ['B2', 2, 13]]),
    await jouer('kit à l’opposé, un seul défenseur', { x: 14, y: 4 }, { x: 2, y: 13 }, [['B3', 8, 6]]),
    await jouer('bombe B, kit près du site A', { x: 2, y: 13 }, { x: 13, y: 4 }, [['B1', 8, 9], ['B4', 8, 12]]),
  ];
  p.kill();
  process.exit(r.every(Boolean) ? 0 : 1);
})();
