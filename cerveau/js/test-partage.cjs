// Vérifie que le cerveau du site joue exactement comme celui du PC.
// Rejoue les demandes de tests/empreinte-normal.txt (4 parties) et compare, pour chaque réponse :
//   1) `cerveau serve <niveau>` seul (référence, plusieurs fils d'exécution ; pour le normal, sa copie rapide exacte `reference`) ;
//   2) N copies du programme PC qui se partagent chaque tour (js/partage.cjs) ;
//   3) N copies du module WebAssembly du site, partagées de la même façon.
//   node js/test-partage.cjs [--niveau difficile] [--copies 3] [--reflexion 20,12,10] [--wasm chemin.wasm]
const fs = require('node:fs'), path = require('node:path'), readline = require('node:readline'), { spawn } = require('node:child_process');
const partage = require('./partage.cjs');
const ICI = path.join(__dirname, '..');
const o = { niveau: 'difficile', copies: 3, reflexion: null, wasm: path.join(ICI, 'target/wasm32-unknown-unknown/release/cerveau_web.wasm') };
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i].replace(/^--/, ''); o[a] = process.argv[++i] }
const EXE = process.env.CERVEAU_EXE || path.join(ICI, 'target/release/cerveau' + (process.platform === 'win32' ? '.exe' : ''));
const env = { ...process.env, STYLES_FILE: path.join(ICI, 'styles.txt') };

function programme() {
  const p = spawn(EXE, ['serve', o.niveau === 'normal' ? 'reference' : o.niveau], { stdio: ['pipe', 'pipe', 'ignore'], env });
  const rl = readline.createInterface({ input: p.stdout }), att = [];
  rl.on('line', l => att.shift()(l));
  return { ask: q => new Promise(r => { att.push(r); p.stdin.write(q + '\n') }), fin: () => p.kill() };
}
async function wasm() {
  const { instance } = await WebAssembly.instantiate(fs.readFileSync(o.wasm));
  const w = instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  const cmd = ligne => { const b = enc.encode(ligne), p = w.reserve_input(b.length); new Uint8Array(w.memory.buffer, p, b.length).set(b); const s = w.run(); return dec.decode(new Uint8Array(w.memory.buffer, s, w.output_len())) };
  if (cmd('NIVEAU ' + o.niveau) !== 'ok') throw Error('NIVEAU refusé');
  return async ligne => cmd(ligne);
}

(async () => {
  const lignes = fs.readFileSync(path.join(ICI, 'tests/empreinte-normal.txt'), 'utf8').split(/\r?\n/).filter(l => l.startsWith('> ')).map(l => l.slice(2))
    .map(l => o.reflexion && l.startsWith('BUDGET ') ? 'BUDGET ' + o.reflexion.split(',').join(' ') + ' 8' : l);
  const n = +o.copies;
  const seul = programme(), pcs = Array.from({ length: n }, programme);
  const joueurs = { 'PC partagé': partage(pcs.map(p => p.ask)), 'site (WebAssembly)': partage(await Promise.all(Array.from({ length: n }, wasm))) };
  const ecarts = Object.fromEntries(Object.keys(joueurs).map(k => [k, 0])), temps = { seul: 0, ...Object.fromEntries(Object.keys(joueurs).map(k => [k, 0])) };
  let tours = 0;
  for (const l of lignes) {
    let t = Date.now(); const ref = await seul.ask(l); temps.seul += Date.now() - t;
    for (const [nom, j] of Object.entries(joueurs)) {
      t = Date.now(); const r = await j(l); temps[nom] += Date.now() - t;
      if (r !== ref && ++ecarts[nom] <= 3) console.log(`ÉCART ${nom} sur ${l.slice(0, 40)}…\n  PC seul : ${ref.slice(0, 160)}\n  ${nom} : ${r.slice(0, 160)}`);
    }
    if (l.startsWith('PLAY ')) tours++;
  }
  seul.fin(); pcs.forEach(p => p.fin());
  console.log(`${lignes.length} demandes (${tours} tours), niveau ${o.niveau}, ${n} copies.`);
  for (const k of Object.keys(joueurs)) console.log(`${k} : ${ecarts[k] ? ecarts[k] + ' réponses différentes' : 'réponses identiques'}`);
  console.log('Temps : ' + Object.entries(temps).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)} s`).join(' · '));
  // Le site calcule exp, tanh et puissances avec une autre bibliothèque que le PC (dernière décimale parfois différente) :
  // quand deux tours sont presque à égalité, le choix peut changer. On tolère 1 % de réponses différentes pour le site.
  const tol = { 'PC partagé': 0, 'site (WebAssembly)': Math.floor(lignes.length / 100) };
  process.exit(Object.keys(joueurs).some(k => ecarts[k] > tol[k]) ? 1 : 0);
})();
