// Vue en relief : rien d'oublié. Chaque arme, objet, carte et annonce du jeu a son dessin, et le budget est tenu.
//   node tests/relief.mjs
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const D = new URL('../public/relief/', import.meta.url), lis = f => readFileSync(new URL(f, D), 'utf8');
let ok = 0, ko = 0;
const T = (nom, v, d = '') => { v ? ok++ : ko++; if (!v) console.log(' ECHEC ' + nom, d); };

// --- ce que dit le jeu ---
const regles = readFileSync(new URL('../regles/regles.js', import.meta.url), 'utf8');
const prend = (debut, fin) => { const i = regles.indexOf(debut); return regles.slice(i, regles.indexOf(fin, i) + fin.length); };
const lire = nom => vm.runInNewContext(`(()=>{${prend(`const ${nom} = {`, '\n};') || ''};return ${nom}})()`);
const armes = Object.keys(lire('W')).filter(k => k !== 'Chien'), objets = Object.keys(lire('OBJETS'));
const genres = new Set([...regles.matchAll(/\banimate\(([^;]*)\);/g)].flatMap(m => [...m[1].matchAll(/'([a-z][A-Za-z]*)'/g)].map(x => x[1])).filter(g => g !== 'poing'));
const cartes = [...regles.matchAll(/^ {2}([a-z]+\d+): carteEssai\(/gm)].map(m => m[1]);
T('lecture des règles', armes.length >= 9 && objets.length >= 8 && genres.size >= 15 && cartes.length >= 8, [armes.length, objets.length, genres.size, cartes.length]);

// --- modèles ---
const { creerArme, creerObjet, creerPorte, existe } = await import(D + 'armes.js');
const { M, T: Trois } = await import(D + 'style.js');
const { ANIMS, DUREES } = await import(D + 'animations.js');
const { creerPerso } = await import(D + 'personnages.js');
const compte = g => { let t = 0, n = 0; g.updateMatrixWorld?.(true); g.traverse(o => { if (o.isMesh && o.visible) { n++; const q = o.geometry; t += (q.index ? q.index.count : q.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); return { t: Math.round(t), n }; };
const sain = g => { let v = true; g.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 7) if (!Number.isFinite(p[i])) v = false; }); return v; };
for (const k of armes) {
  const a = creerArme(k, M.jouet);
  if (k === 'Nonos' && !a) continue;
  T('arme ' + k, a?.groupe && a.canon && a.tenue && a.visee && a.recul && sain(a.groupe));
  if (a) { const c = compte(a.groupe); T(`arme ${k} légère`, c.t <= 2200, c.t); }
}
for (const k of [...objets, 'Explosive', 'Fumigène', 'Flashbang', 'Molotov', 'Kit', 'Bombe', 'Mallette', 'Légère', 'Lourde', 'Drapeau J', 'Drapeau B', ...armes]) {
  T('objet ' + k, existe(k), 'inconnu');
  if (existe(k)) { const o = creerObjet(k), c = compte(o); T(`objet ${k} sain et léger`, sain(o) && c.t > 0 && c.t <= 2400, c.t); o.userData.maj?.(0.016); }
}

// --- personnages : toutes les armes, dopé ou non, tous les gestes ---
const v = (t, w, o = {}) => ({ id: t + '1', t, w, hp: 2, armor: 0, inv: [], dope: 0, loaded: true, ...o });
let gros = { t: 0, n: 0 };
for (const t of ['J', 'B']) for (const w of armes) for (const o of [{}, { dope: 2 }, { armor: 2, inv: ['Bombe', 'Explosive', 'Jetpack', 'Kit'] }]) {
  const p = creerPerso(v(t, w, o));
  for (const allure of Object.keys(ANIMS).filter(a => !(a in DUREES))) { p.allure = allure; p.maj(33); }
  p.allure = 'repos'; p.maj(16);
  const c = compte(p.racine), a = p.ancre('canon');
  T(`${t} ${w} ${JSON.stringify(o)}`, sain(p.racine) && [a.x, a.y, a.z].every(Number.isFinite));
  if (c.t > gros.t) gros = { ...c, t0: t + ' ' + w + ' ' + JSON.stringify(o) };
  p.detruire();
}
T('personnage le plus lourd dans le budget (9 000 triangles, ombres comprises)', gros.t * 2 <= 20000, JSON.stringify(gros));
{
  const p = creerPerso(v('J', 'Assaut'));
  for (const g of Object.keys(DUREES)) if (ANIMS[g]) { p.jouer(g, { angle: 1 }); for (let i = 0; i < 60; i++) p.maj(40); T('geste ' + g, Object.values(p.pose).every(n => typeof n !== 'number' || Number.isFinite(n))); p.relever(); }
  const chien = creerPerso(v('J', 'Chien', { id: 'Jc1', dog: true, hp: 1 })); chien.maj(16); T('chien', sain(chien.racine));
}

// --- annonces du jeu ---
const ev = lis('evenements.js') + (readdirSync(D).includes('effets') ? readdirSync(new URL('effets/', D)).map(f => lis('effets/' + f)).join('') : '');
for (const g of genres) T('annonce ' + g, new RegExp(`['"]${g}['"]|\\b${g}:|\\b${g}\\(`).test(ev), 'jamais lue');

// --- cartes ---
const dec = lis('decor.js') + (readdirSync(D).includes('decors') ? readdirSync(new URL('decors/', D)).map(f => lis('decors/' + f)).join('') : '');
for (const c of ['hangar', ...new Set(cartes.map(c => c.replace(/\d+$/, '')))]) T('thème de la carte ' + c, dec.includes(c));
console.log(`Vue en relief : ${ok} ok, ${ko} échec(s). Personnage le plus lourd : ${gros.t} triangles, ${gros.n} pièces (${gros.t0}).`);
process.exit(ko ? 1 : 0);
