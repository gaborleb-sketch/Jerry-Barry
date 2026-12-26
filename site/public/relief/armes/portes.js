// CE QUE PORTE UN PERSONNAGE : tout son inventaire se voit, chaque chose à sa place, et rien ne se traverse.
// Repère du corps : bassin à y = 0, face vers +z, main droite du côté -x. Trois étages : la ceinture (petits objets pendus aux hanches),
// le torse (armure, puis ceinture explosive) et le dos (gros objets, empilés vers l'arrière). Un dessin par étage, plus ce qui bouge.
import { T, C, M, piece as P, maille, ou, boite, boule, rouleau, borne, mele, Membres } from '../style.js';
import { V, Q, K, geo, rond, fil } from './outils.js';
import { OBJETS, PROFILS, gilet, ceinture, mettre, brille, satin, mat, lueur } from './objets.js';
import { ARMES, flamme } from './modeles.js';
import { tissu } from './etats.js';

const LARGE = 1.05, CREUX = 0.88, RAD = Math.PI / 180; // le torse est un peu aplati
const rayon = (pr, y) => { if (y <= pr[0][1]) return pr[0][0]; for (let i = 1; i < pr.length; i++) if (y <= pr[i][1]) return mele(pr[i - 1][0], pr[i][0], (y - pr[i - 1][1]) / (pr[i][1] - pr[i - 1][1])); return pr.at(-1)[0]; };

// ---------- où va quoi ---------- s = taille, d = épaisseur une fois tourné vers l'extérieur, h = hauteur, m = correction de posture
const HANCHE = {
  Kit: { s: 0.86, d: 0.15, h: 0.27, gros: 1 }, 'Trousse de soins': { s: 0.86, d: 0.15, h: 0.28, gros: 1 }, Mine: { s: 0.95, d: 0.09, h: 0.26, gros: 1, m: ou(0, 0.14, -0.04, Q) },
  Lasso: { s: 0.92, d: 0.12, h: 0.3, gros: 1, m: ou(0, 0.17, -0.06, Q, 0, 0).multiply(ou(0, 0, 0, 0, -1.7)) }, Barbelés: { s: 0.86, d: 0.1, h: 0.33, gros: 1 },
  Explosive: { s: 0.94, d: 0.2, h: 0.3 }, Fumigène: { s: 0.9, d: 0.17, h: 0.3 }, Flashbang: { s: 0.9, d: 0.17, h: 0.3 }, Molotov: { s: 0.92, d: 0.17, h: 0.33 }, Dopant: { s: 0.76, d: 0.12, h: 0.45 },
  Taser: { s: 0.96, d: 0.1, h: 0.26, m: ou(0, 0, 0, 0, -Q).multiply(ou(0, 0.2, 0.03, 1.25)) }
};
const DOS = {
  Jetpack: { s: 0.98, d: 0.19, y: -0.03 }, Bombe: { s: 0.92, d: 0.24, y: 0.0 }, Caisse: { s: 1, d: 0.31, y: 0.0 }, 'Outil de brèche': { s: 1.1, d: 0.1, y: 0.2, m: ou(0, 0, 0, 0, 0, 0.95).multiply(ou(0, -0.28, 0)) }
};
// Cinq places autour de la taille (en degrés, 0 = devant, positif = sa gauche), rangées de la plus visible à la moins visible.
// Au repos Jerry nous montre son côté droit, derrière la main qui tient l'arme ; Barry nous montre sa gauche.
const PLACES = { J: { petit: [-114, -170, 114, 58, -58], gros: [-114, -170, 114, 58, -58] }, B: { petit: [58, 114, 170, -114, -58], gros: [114, 170, 58, -114, -58] } };
const bouteilles = () => [
  ...[-1, 1].flatMap(k => [P(rond([[0.03, 0], [0.066, 0.01], [0.078, 0.035], [0.078, 0.24], [0.066, 0.285], [0.035, 0.31], [0, 0.312]], 14), k < 0 ? C.jaune : C.orange, ou(k * 0.088, 0, 0), brille), P(rond([[0.079, 0.06], [0.083, 0.065], [0.083, 0.1], [0.079, 0.105]], 14), K.noir, ou(k * 0.088, 0, 0), satin), P(rouleau(0.018, 0.022, 0.05, 8), K.cuivre, ou(k * 0.088, 0.33, 0), brille), P(rouleau(0.036, 0.036, 0.014, 8), K.alerte, ou(k * 0.088, 0.355, 0), satin)]),
  P(boite(0.14, 0.05, 0.05, 0.018, 1), C.acierFonce, ou(0, 0.08, 0.035), satin), P(boite(0.14, 0.05, 0.05, 0.018, 1), C.acierFonce, ou(0, 0.22, 0.035), satin), P(boule(0.03, 6), C.feu, ou(-0.088, 0.17, -0.074, 0, 0, 0, [1, 1.3, 0.3]), lueur(0.4))
];

function placer(inv, t, dosPris, basse) {
  const libres = new Set(PLACES[t].petit), out = [];
  if (dosPris) { libres.delete(170); libres.delete(-170); }
  if (basse) libres.delete(-58); // la main droite est basse (minigun, lance-flammes, revolvers) : on lui laisse la place
  const l = inv.filter(k => HANCHE[k]).sort((a, b) => (HANCHE[b].gros || 0) - (HANCHE[a].gros || 0));
  for (const k of l) { const a = PLACES[t][HANCHE[k].gros ? 'gros' : 'petit'].find(x => libres.has(x)); if (a === undefined) out.push([k, (t === 'B' ? 1 : -1) * (30 + out.length * 7), 1]); else { libres.delete(a); out.push([k, a]); } }
  return out;
}

const BUSTE = new T.Matrix4();
const memoire = new WeakMap(); // ce qu'on sait d'un personnage d'une tenue à l'autre (sa matière lui appartient) : armure la plus forte, tuyau
const MAIN_BASSE = ['Minigun', 'Flammes', 'Double'];

export function creerPorte(v, matiere = M.jouet, dope = false) {
  const l = [], t = v.t === 'B' ? 'B' : 'J', s = t === 'B' ? 1 : -1, pr = dope ? PROFILS.dope : PROFILS[t], inv = (v.inv || []).filter(k => k in OBJETS), w = v.w, z = memoire.get(matiere) || {};
  memoire.set(matiere, z);
  const avant = z.armure || 0, niveau = v.armor || 0;
  z.max = niveau ? Math.max(z.max || 0, niveau, v.armorMax || 0) : 0; z.armure = niveau;
  const abime = niveau === 1 && z.max > 1, plaque = niveau > 1 || abime, e = !niveau ? 0 : plaque ? 0.05 : 0.036; // épaisseur ajoutée au torse
  const R = y => rayon(pr, y) + e, sur = (a, y, d = 0) => [Math.sin(a) * (R(y) + d) * LARGE, y, Math.cos(a) * (R(y) + d) * CREUX];
  const ajoute = (nom, cle, f, o = {}) => { const groupe = new T.Group(), m = maille(geo(cle, f), matiere); groupe.add(m); const x = { nom, groupe, lieu: 'corps', ...o }; x.maj = suivi(x, o.mou || 0, o.plus); l.push(x); return x; };

  // ---- torse ----
  if (niveau) ajoute('armure', `gilet${dope ? 'D' : t}${plaque ? 2 : 1}${abime}`, () => gilet(pr, plaque ? 2 : 1, { abime }), { secoue: avant > niveau ? 0.7 : 0 });
  if (inv.includes('Ceinture explosive')) ajoute('Ceinture explosive', `boum${dope ? 'D' : t}${e}`, () => ceinture((R(0.2) + 0.008) * LARGE, (R(0.2) + 0.008) * CREUX, 4.4, 0.2), { mou: 0.2 });

  // ---- dos : on empile vers l'arrière, dans un ordre fixe ----
  const pile = [w === 'Flammes' && !dope && 'bouteilles', ...['Jetpack', 'Bombe', 'Caisse', 'Outil de brèche'].flatMap(k => inv.filter(x => x === k)), dope && ARMES[w] && 'arme'].filter(Boolean);
  let bombeZ = null, jetZ = null, cuveZ = null;
  if (pile.length) {
    const cle = `dos${dope ? 'D' : t}${e}${pile}${dope ? w : ''}`, pieces = [];
    let zz = -(R(0.22) * CREUX) - 0.005;
    for (const k of pile) {
      const d = k === 'bouteilles' ? { s: 1.05, d: 0.18, y: -0.02 } : k === 'arme' ? { s: 1, d: 0.1, y: 0.2 } : DOS[k], c = zz - d.d / 2;
      if (k === 'Bombe') bombeZ = c; if (k === 'Jetpack') jetZ ??= c; if (k === 'bouteilles') cuveZ = c;
      pieces.push([k, ou(0, d.y, c, 0, Math.PI, 0, d.s).multiply(d.m || ou())]); zz -= d.d;
    }
    ajoute('dos', cle, () => [
      pieces.map(([k, m]) => mettre(k === 'bouteilles' ? bouteilles() : k === 'arme' ? auDos(w) : OBJETS[k](), m)),
      ...[-1, 1].map(k => P(fil([[k * 0.085, 0.1, -R(0.1) * CREUX - 0.02], [k * 0.1, 0.27, -R(0.27) * CREUX - 0.02], [k * 0.115, pr.at(-1)[1] + e * 0.6 + 0.012, 0], [k * 0.105, 0.28, R(0.28) * CREUX - 0.004], [k * 0.13, 0.13, R(0.13) * CREUX * 0.86]], 0.019, 14, 5), C.cuir, null, mat)) // bretelles
    ], { mou: 0.5, plus: bombeZ !== null ? clignote(bombeZ, s, matiere) : null });
    if (jetZ !== null) l.push(tuyeres(jetZ, matiere));
    if (cuveZ !== null) l.push(tuyau(z, cuveZ, matiere));
  }

  // ---- ceinture ----
  const hanches = placer(inv, t, pile.length > 0, MAIN_BASSE.includes(w) && !dope);
  if (hanches.length) ajoute('hanches', `hanches${dope ? 'D' : t}${e}${hanches}`, () => hanches.map(([k, deg, bis]) => {
    const h = HANCHE[k], a = deg * RAD, y = 0.095 - h.h * h.s * 0.92, [x, , zz] = sur(a, 0.09, h.d * h.s / 2 + 0.03 + (bis ? 0.12 : 0)), [cx, , cz] = sur(a, 0.09, 0.028);
    return [mettre(OBJETS[k](), ou(x, y, zz, 0, a, 0, h.s).multiply(h.m || ou())), P(boite(0.062, 0.07, 0.028, 0.01, 1), C.cuir, ou(cx, 0.085, cz, 0, a), mat)];
  }), { mou: 1 });

  // ---- le drapeau pris à l'adversaire dépasse de la tête ----
  const pris = v.drapeau || (v.inv || []).map(k => /^Drapeau ([JB])$/.exec(k)?.[1]).find(Boolean);
  if (pris) {
    const f = tissu(pris, matiere), x = ajoute('drapeau', 'hampe', () => [P(rouleau(0.017, 0.02, 1.2, 8), C.boisClair, ou(0, 0.6, 0), satin), P(boule(0.04, 8), C.jaune, ou(0, 1.21, 0), brille), P(boite(0.07, 0.12, 0.06, 0.02, 1), C.cuir, ou(0, 0.1, 0.02), mat)], { mou: 0.6, plus: (g, o, dt) => f.userData.maj(dt, o.allure === 'course' ? 1 : 0) });
    x.pos = [-s * 0.17, 0.03, -(R(0.15) * CREUX + 0.05 + (pile.length ? 0.1 : 0))]; f.position.set(0.012, 1.03, 0); x.groupe.add(f); x.tourne = [-0.1, s * 0.5, 0];
  }
  return l;
}

// suit le torse (penché, écrasé) avec un peu de retard : ce qui pend ballotte
function suivi(x, mou, plus) {
  const e = { y: 0, vy: 0, a: 0, va: 0, by: null, ang: 0, t: 0 };
  return (o, dt) => {
    const g = x.groupe, c = o.torse, p = o.pose || {}, q = x.tourne || [0, 0, 0], h = x.pos || [0, 0, 0];
    e.t += dt;
    if (mou && dt > 0) {
      const by = p.by || 0, da = o.angle - e.ang, v = e.by === null ? 0 : borne((by - e.by) / dt, -4, 4);
      if (e.by === null) e.pv = 0;
      e.vy += -(v - (e.pv || 0)) * 0.35 * mou - (e.y * 420 + e.vy * 16) * dt; e.y = borne(e.y + e.vy * dt, -0.05, 0.05); e.pv = v; e.by = by;
      e.va += -borne(da, -0.4, 0.4) * 5 * mou - (e.a * 260 + e.va * 13) * dt; e.a = borne(e.a + e.va * dt, -0.3, 0.3); e.ang = o.angle;
    }
    g.position.set(h[0], h[1] + e.y, h[2]); g.rotation.set(q[0], e.a + q[1], q[2]);
    if (c) { g.position.applyEuler(c.rotation); g.rotation.x += c.rotation.x; g.rotation.y += c.rotation.y; g.rotation.z += c.rotation.z; g.scale.copy(c.scale); } // sans `torse`, c'est que le groupe est déjà rangé dans le buste
    if (x.secoue > 0) { x.secoue -= dt; const k = Math.max(0, x.secoue) / 0.7; g.rotation.z += Math.sin(e.t * 62) * 0.13 * k; g.position.y += Math.abs(Math.sin(e.t * 41)) * 0.03 * k; } // l'armure vient d'encaisser : elle claque
    plus?.(g, o, dt);
  };
}
// l'arme rangée dans le dos de celui qui se bat à mains nues
function auDos(w) {
  const d = ARMES[w], b = [d.fixe(), Object.entries(d.mobiles || {}).filter(([k]) => k !== 'veilleuse').map(([, [f, p]]) => mettre(f(), ou(...p)))].flat(Infinity).filter(Boolean), c = new T.Box3();
  for (const g of b) { g.computeBoundingBox(); c.union(g.boundingBox); }
  const m = c.getCenter(V()), n = 0.72 / Math.max(0.72, c.max.z - c.min.z, c.max.y - c.min.y);
  return mettre(b, ou(0, 0.08, 0, 0, 0, 0.5, n).multiply(ou(0, 0, 0, -Q, 0, 0)).multiply(ou(0, 0, 0, 0, 0, w === 'Bouclier' ? 0 : Q)).multiply(ou(-m.x, -m.y, -m.z)));
}
function clignote(zz, s, matiere) { // la bombe se repère de loin : un voyant au bout d'une antenne
  let a = null, t = 0;
  return (g, o, dt) => {
    if (!a) { a = maille(geo('voyantDos', () => [P(boule(0.034, 8), '#ff3b2a', null, lueur(1))]), matiere, false); const b = maille(geo('antenneDos', () => [P(rouleau(0.009, 0.012, 0.2, 6), C.acierClair, ou(0, -0.1, 0), brille)]), matiere, false); b.position.set(s * 0.19, 0.5, zz); a.position.set(s * 0.19, 0.52, zz); g.add(b, a); }
    t += dt; const k = t % 1.1; a.scale.setScalar(k < 0.16 || (k > 0.26 && k < 0.42) ? 1.25 : 0.7);
  };
}
function tuyeres(zz, matiere) { // deux flammes sous le jetpack, seulement en vol
  const g = new T.Group(), m = maille(geo('jets', () => [-1, 1].map(k => mettre(flamme(0.055, 0.34), ou(k * 0.09, 0, 0, Math.PI)))), matiere, false), x = { nom: 'jets', groupe: g, lieu: 'corps' };
  let t = 0; g.add(m); m.visible = false; m.position.set(0, 0.0, zz);
  x.maj = (o, dt) => { t += dt; m.visible = o.allure === 'vol'; if (o.torse) g.rotation.copy(o.torse.rotation); m.scale.set(1, 0.85 + Math.sin(t * 47) * 0.2 + Math.sin(t * 29) * 0.12, 1); };
  return x;
}
function tuyau(z, zz, matiere) { // du bas des bouteilles jusqu'à l'arrière du lance-flammes
  const h = z.tuyau ||= new Membres([{ couleur: K.noir, r1: 0.026, r2: 0.022, brillant: 0.4 }], { tours: 6, anneaux: 12, matiere }), g = new T.Group(), a = V(), b = V(), c = V();
  g.add(h.maille);
  return { nom: 'tuyau', groupe: g, lieu: 'corps', maj: o => {
    const w = o.arme; g.visible = !!w?.tuyau && o.porteArme?.visible !== false; if (!g.visible) return;
    a.set(-0.1, 0.06, zz - 0.02); if (o.torse) a.applyEuler(o.torse.rotation);
    b.copy(w.tuyau).applyMatrix4(o.porteArme.matrix); if (g.parent && g.parent !== o.corps) b.applyMatrix4(BUSTE.copy(g.parent.matrix).invert());
    c.copy(a).add(b).multiplyScalar(0.5); c.x -= 0.24; c.y -= 0.1; h.poser(0, a, b, c);
  } };
}
