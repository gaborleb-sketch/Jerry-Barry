// Parties de référence : verrouillent le comportement actuel des règles.
// Joue des parties pseudo-aléatoires (graine fixe) avec des actions légales et illégales,
// et enregistre après chaque action une empreinte de l'état, des événements et du résultat.
//
//   node tests/parties-reference.mjs generer [moteur.js]   -> écrit tests/parties-reference.json
//   node tests/parties-reference.mjs verifier [moteur.js]  -> compare au fichier enregistré
//
// Le moteur par défaut est lib/engine.js, construit depuis regles/regles.js par construire.cjs.
// La référence a été enregistrée sur la production du 12 décembre (build-reference/engine.js).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const ici = path.dirname(fileURLToPath(import.meta.url));
const [mode = 'verifier', moteurArg] = process.argv.slice(2);
const moteur = path.resolve(moteurArg ?? path.join(ici, '../lib/engine.js'));
const { game } = await import(pathToFileURL(moteur).href);
const FICHIER = path.join(ici, 'parties-reference.json');
const PARTIES = 80, ACTIONS_MAX = 2500;
const couverture = {};
const compter = k => { couverture[k] = (couverture[k] ?? 0) + 1; };

function prng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clone = x => structuredClone(x);
const sansHeure = x => JSON.stringify(x, (k, v) => (k === 'time' ? undefined : v));
const empreinte = x => createHash('sha256').update(typeof x === 'string' ? x : sansHeure(x)).digest('hex').slice(0, 16);

const ARMES = ['Pompe', 'Assaut', 'Nonos', 'Roquettes', 'AWP', 'Double', 'Flammes', 'Bouclier', 'Minigun', 'Pistolet'];
const OBJETS = ['Explosive', 'Fumigène', 'Flashbang', 'Molotov', 'Kit', 'Chaussures rapides', 'Légère', 'Lourde'];
const GRENADES = ['Explosive', 'Fumigène', 'Flashbang', 'Molotov'];

function choisirAction(s, g, r) {
  const pick = a => a[Math.floor(r() * a.length)];
  const equipe = s.stage === 'play' ? s.turn : s.shopTeam;
  const miens = s.units.filter(u => u.t === equipe && u.hp > 0);
  const ennemis = s.units.filter(u => u.t !== equipe && u.hp > 0);
  const kitier = s.stage === 'play' && s.bomb && equipe !== s.attack ? miens.find(v => v.inv?.includes('Kit')) : null;
  const u = kitier && r() < 0.5 ? kitier : miens.length ? pick(miens) : s.units[0];
  if (s.stage === 'roundEnd' || s.stage === 'matchEnd') return { reset: true };
  if (s.stage === 'shop') {
    const x = r();
    if (x < 0.12) return { t: equipe, a: { op: 'shopDone' } };
    if (x < 0.15) return { t: equipe, a: { op: 'shopReset' } };
    if (x < 0.22) return { t: equipe, a: { op: 'transfer', id: u.id, to: (pick(miens) ?? u).id, kind: pick(['weapon', 'armor', 'item']), index: Math.floor(r() * 3) } };
    return { t: equipe, a: { op: 'buy', id: u.id, k: pick([...ARMES, ...OBJETS]) } };
  }
  if (s.stage === 'deploy') {
    const x = r();
    if (x < 0.1) return { t: equipe, a: { op: 'deployDone' } };
    if (x < 0.15) return { t: equipe, a: { op: 'deployShield', id: u.id, d: pick([0, 2, 4, 6]) } };
    return { t: equipe, a: { op: 'deploy', id: u.id, x: Math.floor(r() * 17), y: Math.floor(r() * 17) } };
  }
  if (s.stage !== 'play' || !miens.length) return { t: equipe, a: { op: 'end' } };
  const proche = (p, liste) => liste.reduce((m, v) => (!m || Math.max(Math.abs(v.x - p.x), Math.abs(v.y - p.y)) < Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y)) ? v : m), null);
  const porteBombe = u.inv?.includes('Bombe');
  const kit = s.bomb && equipe !== s.attack && miens.find(v => v.inv?.includes('Kit'));
  const but = porteBombe ? pick([{ x: 14, y: 4 }, { x: 2, y: 13 }]) : s.bomb && equipe !== s.attack && (u === kit || r() < 0.4) ? s.bomb : proche(u, ennemis) ?? { x: 8, y: 8 };
  const cible = ennemis.length && r() < 0.85 ? (r() < 0.7 ? proche(u, ennemis) : pick(ennemis)) : { x: Math.floor(r() * 17), y: Math.floor(r() * 17) };
  const surSite = (u.x >= 13 && u.x <= 15 && u.y >= 3 && u.y <= 5) || (u.x >= 1 && u.x <= 3 && u.y >= 12 && u.y <= 14);
  if (porteBombe && surSite && r() < 0.7) return { t: equipe, a: { op: 'plant', id: u.id } };
  if (s.bomb && u.inv?.includes('Kit') && u.x === s.bomb.x && u.y === s.bomb.y && r() < 0.7) return { t: equipe, a: { op: 'defuse', id: u.id } };
  if (u.loaded === false && r() < 0.5) return { t: equipe, a: { op: 'reload', id: u.id } };
  const x = r();
  if (x < 0.015) return { avance: Math.floor(r() * 90) + 1 };
  if (x < 0.035) return { t: equipe, a: { op: 'end' } };
  if (x < 0.06) return { t: equipe, a: { op: 'walkDone' } };
  if (x < 0.42) {
    const pas = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([dx, dy]) => ({ x: u.x + dx, y: u.y + dy }));
    const d = p => Math.max(Math.abs(p.x - but.x), Math.abs(p.y - but.y)) + Math.abs(p.x - but.x) * 0.01 + Math.abs(p.y - but.y) * 0.01;
    const p = r() < 0.75 ? pas.sort((m, n) => d(m) - d(n))[Math.floor(r() * 2)] : pick(pas);
    return { t: equipe, a: { op: 'move', id: u.id, x: p.x, y: p.y } };
  }
  if (x < 0.65) return { t: equipe, a: { op: 'attack', id: u.id, x: cible.x, y: cible.y, k: pick(['shoot', 'shoot', 'shoot', 'knife', 'burst']) } };
  if (x < 0.71) return { t: equipe, a: { op: 'grenade', id: u.id, x: cible.x, y: cible.y, k: pick(GRENADES) } };
  if (x < 0.76) return { t: equipe, a: { op: 'watch', id: u.id, d: Math.floor(r() * 8) } };
  if (x < 0.79) return { t: equipe, a: { op: 'reload', id: u.id } };
  if (x < 0.81) return { t: equipe, a: { op: 'rotate', id: u.id, d: pick([0, 2, 4, 6]) } };
  if (x < 0.84) return { t: equipe, a: { op: 'cash', id: u.id } };
  if (x < 0.88) return { t: equipe, a: { op: 'pickup', id: u.id, k: pick(['Bombe', 'Kit', ...ARMES, ...GRENADES, 'Chaussures rapides']) } };
  if (x < 0.90) return { t: equipe, a: { op: 'hand', id: u.id, to: (pick(miens) ?? u).id, k: pick(['Bombe', 'Kit', ...GRENADES]) } };
  if (x < 0.95) return { t: equipe, a: { op: 'plant', id: u.id } };
  return { t: equipe, a: { op: 'defuse', id: u.id } };
}

function jouer(n) {
  const r = prng(1000 + n);
  let g = game(), journal = [], refus = 0;
  const max = n < 8 ? ACTIONS_MAX * 6 : ACTIONS_MAX;
  for (let i = 0; i < max; i++) {
    const s = g.get(), avant = clone(s), act = choisirAction(s, g, r);
    let ok = true, msg = '';
    try {
      if (act.reset) g.resetRound();
      else if (act.avance) g.advance(act.avance);
      else g.apply(act.t, act.a);
    } catch (e) { ok = false; msg = String(e?.message ?? e); refus++; g = game(avant); }
    if (ok) { if (act.a?.op === 'attack') compter('arme:' + (avant.units.find(v => v.id === act.a.id)?.w));
      compter(act.reset ? 'resetRound' : act.avance ? 'advance' : act.a.op + (act.a.k && act.a.op !== 'buy' && act.a.op !== 'pickup' && act.a.op !== 'hand' ? ':' + act.a.k : '')); for (const e of g.events()) compter('événement:' + (e.kind ?? e.type ?? '?')); const f = g.get(); if (f.stage !== avant.stage) compter('étape:' + f.stage); if (f.bomb && !avant.bomb) compter('bombe posée'); }
    journal.push([ok ? 1 : 0, empreinte(g.get()), ok ? empreinte([g.events(), g.trace()]) : empreinte(msg)]);
  }
  const s = g.get(), PAS = 25, points = [];
  let chaine = '';
  journal.forEach((x, k) => { chaine = empreinte(chaine + x.join(':')); if ((k + 1) % PAS === 0 || k === journal.length - 1) points.push(chaine.slice(0, 10)); });
  return { partie: n, actions: journal.length, refus, final: { stage: s.stage, round: s.round, score: s.score }, empreinte: chaine, points, journal };
}

const parties = Array.from({ length: PARTIES }, (_, n) => jouer(n));
const resume = parties.map(p => ({ partie: p.partie, actions: p.actions, refus: p.refus, final: p.final, empreinte: p.empreinte }));
if (mode === 'generer') {
  writeFileSync(FICHIER, JSON.stringify({ moteur: path.relative(path.join(ici, '..'), moteur), pas: 25, parties: parties.map(({ journal, ...p }) => p) }) + '\n');
  const rounds = resume.reduce((n, p) => n + p.final.round, 0), acceptees = resume.reduce((n, p) => n + p.actions - p.refus, 0);
  console.log(Object.entries(couverture).sort().map(([k, v]) => `  ${k}: ${v}`).join('\n'));
  console.log(`${PARTIES} parties, ${acceptees} actions acceptées, ${rounds} rounds atteints au total -> ${path.relative(process.cwd(), FICHIER)}`);
} else {
  const ref = JSON.parse(readFileSync(FICHIER, 'utf8'));
  let ecarts = 0;
  for (const p of parties) {
    const q = ref.parties[p.partie];
    if (q.empreinte === p.empreinte) continue;
    ecarts++;
    const i = p.points.findIndex((x, k) => x !== q.points[k]);
    console.log(`ÉCART partie ${p.partie} : premier écart entre l'action ${i * ref.pas} et l'action ${(i + 1) * ref.pas - 1} (fin attendue ${JSON.stringify(q.final)}, obtenue ${JSON.stringify(p.final)})`);
  }
  console.log(ecarts ? `${ecarts} partie(s) différente(s) sur ${PARTIES}.` : `Les ${PARTIES} parties de référence sont identiques.`);
  process.exit(ecarts ? 1 : 0);
}
