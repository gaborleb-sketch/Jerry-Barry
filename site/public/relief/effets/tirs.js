// TIRS : une façon de tirer par arme (départ, trajet, douilles, cadence) et un choc différent selon ce qui est touché.
import { T, C, borne, mele } from '../style.js';
import { V, h, hh, IMAGE, ANNEAU, PASTILLE, FIL, FEU } from './particules.js';
import { GAMMES } from './couleurs.js';

const HAUT = V(0, 1, 0), cote = d => V().crossVectors(d, HAUT).normalize(); // la droite du tireur
const dirDe = (a, b) => { const d = b.clone().sub(a); return d.lengthSq() < 1e-6 ? V(0, 0, 1) : d.normalize(); };

// ---------- morceaux communs ----------
// flamme de bouche : une étoile, un jet vers l'avant, un petit nuage
function bouche(E, p, d, { r = 0.6, c0 = '#ea3312', c1 = '#ffd22e', jet = 1, t = 0.09, fumee = 1, image = IMAGE.eclat } = {}) {
  E.images.jeter({ i: image, p: p.clone().addScaledVector(d, r * 0.12), t, r: r * 1.15, r1: r * 0.8, nait: 0, meurt: 0.7, angle: h(6), avance: 0.45, c0, c1 });
  if (jet) E.images.jeter({ i: IMAGE.trait, p: p.clone().addScaledVector(d, r * 0.42 * jet), axe: d.clone().negate(), long: r * 1.25 * jet, r: r * 0.62, t: t * 0.9, nait: 0, meurt: 0.6, avance: 0.3, c0, c1 });
  for (let i = 0; i < fumee; i++) E.volutes.jeter({ p: p.clone().addScaledVector(d, 0.06), v: d.clone().multiplyScalar(0.9 + h(0.5)).add(V(hh(0.2), 0.5, hh(0.2))), frein: 3.5, t: 0.55, r: r * 0.17, gonfle: 1.9, use: 0.3, teintes: GAMMES.grise });
}
// la balle : un trait lumineux qui file, et un fil clair qui reste un instant
function balle(E, de, vers, ms, { r = 0.22, long = 0.8, c0 = '#ea3a12', c1 = '#ffd22e', fil = 0.065, reste = 0.12, retard = 0 } = {}) {
  const d = dirDe(de, vers), l = Math.max(0.05, de.distanceTo(vers) - long * 0.4), t = ms / 1000;
  if (fil) E.images.jeter({ i: FIL, p: de.clone().lerp(vers, 0.5), axe: d, long: l, r: fil, r1: fil * 0.3, t: reste + t, nait: 0, meurt: 0.5, retard: retard / 1000, avance: 0.15, c0: '#ff8a1e', c1: '#ffffff', alpha: 0.85 });
  E.images.jeter({ i: IMAGE.trait, p: de, v: d.clone().multiplyScalar(l / t), axe: d, long, r, t, nait: 0, meurt: 1, retard: retard / 1000, avance: 0.2, c0, c1 });
}
function douille(E, p, d, { couleur = '#ffc02e', e = [0.13, 0.065, 0.065], retard = 0, sens = 1, force = 1 } = {}) {
  if (E.leger) return;
  const c = cote(d).multiplyScalar(sens);
  E.eclats.jeter({ p: p.clone().addScaledVector(d, -0.28).add(V(0, 0.05, 0)), v: c.multiplyScalar((1.1 + h(0.7)) * force).addScaledVector(d, -0.4 + hh(0.3)).add(V(0, 2.3 + h(0.9), 0)), g: 10, t: 1 + h(0.3), retard: retard / 1000, forme: 2, e, couleur, brille: 1, vrille: 16, sol: E.solDe(p) });
}

// ---------- chocs ----------
// quoi : corps, armure, lourde, bouclier, mur, caisse, sol ; f = force (1 = pistolet)
export function choc(E, p, quoi, d = V(0, 0, 1), f = 1) {
  const r = 0.55 + 0.25 * f, dos = d.clone().multiplyScalar(-1), n = Math.round((E.leger ? 2 : 4) + 2 * f);
  const etoile = (c0, c1, k = 1) => E.images.jeter({ i: IMAGE.eclat, p, t: 0.17, r: r * k * 0.7, r1: r * k * 1.15, nait: 0, sort: 1, meurt: 0.55, angle: h(6), avance: 0.7, c0, c1 });
  const traits = (nb, c0, c1, v = 3.6) => { for (let i = 0; i < nb; i++) { const w = dos.clone().multiplyScalar(0.5).add(V(hh(), 0.25 + h(0.9), hh())).normalize(); E.images.jeter({ i: IMAGE.trait, p: p.clone().addScaledVector(w, 0.12), v: w.clone().multiplyScalar(v * (0.7 + h(0.6))), frein: 4, g: 5, axe: w, long: 0.32, r: 0.09, t: 0.24 + h(0.1), nait: 0, rentre: 1, avance: 0.5, c0, c1 }); } };
  const bouts = (nb, o) => { for (let i = 0; i < nb; i++) E.eclats.jeter({ p: p.clone().add(V(hh(0.1), hh(0.1), hh(0.1))), v: dos.clone().multiplyScalar(1 + h(1.4)).add(V(hh(1.5), 1.6 + h(1.9), hh(1.5))), t: 0.8 + h(0.4), sol: E.solDe(p), ...o(i) }); };
  const nuage = (nb, teintes, k = 0.13) => { for (let i = 0; i < nb; i++) E.volutes.jeter({ p, v: dos.clone().multiplyScalar(0.6).add(V(hh(1), 0.3 + h(0.8), hh(1))), frein: 4, t: 0.5 + h(0.2), r: k * (0.8 + h(0.5)), gonfle: 1.6, use: 0.35, teintes }); };
  if (quoi === 'corps') {
    etoile('#e0201c', '#ffc42e'); traits(n, '#f0581a', '#ffe14d');
    for (let i = 0; i < 2 + f; i++) { const a = h(6.3); E.images.jeter({ i: IMAGE.etoile, p: p.clone().add(V(0, 0.15, 0)), v: V(Math.cos(a) * 1.3, 1.5 + h(0.9), Math.sin(a) * 0.9), g: 4.5, t: 0.55, r: 0.22, r1: 0.26, rentre: 1, meurt: 0.55, tourne: hh(7), angle: h(6), avance: 0.8, c0: '#e07a08', c1: '#ffe14d' }); }
  } else if (quoi === 'armure' || quoi === 'lourde') {
    const [a, b, c0] = quoi === 'lourde' ? ['#5a6f9c', C.jaune, '#c98a10'] : ['#4fb9f2', '#e4f8ff', '#1668c0'];
    etoile(c0, '#ffffff'); E.anneau(p, 0.9 * r + 0.25, { c0, c1: '#ffffff', epais: 0.3, t: 0.26, avance: 0.6 }); traits(n, c0, '#ffffff', 4.4);
    bouts(E.leger ? 3 : 5 + f, i => ({ couleur: i % 3 ? a : b, e: i % 2 ? [0.17, 0.14, 0.04] : [0.11, 0.12, 0.04], brille: 1, forme: i % 3 === 2 ? 3 : 0 }));
  } else if (quoi === 'bouclier') {
    const o = p.clone().addScaledVector(d, -0.32); // le bouclier est devant
    etoile('#0e8f9a', '#f2ffff', 0.9);
    for (const k of [0, 1]) E.images.jeter({ i: IMAGE.onde, p: o, axe: dos, long: 0.9, r: 0.95, r1: 1.3, t: 0.3, retard: k * 0.07, nait: 0.2, meurt: 0.45, avance: 0.5, c0: '#17a7b8', c1: '#e9ffff' });
    const w = dos.clone().add(cote(d).multiplyScalar(Math.random() < 0.5 ? 0.9 : -0.9)).add(V(0, 0.7, 0)).normalize(); // la balle repart
    E.images.jeter({ i: IMAGE.trait, p: o, v: w.clone().multiplyScalar(9), axe: w, long: 0.6, r: 0.13, t: 0.2, nait: 0, meurt: 0.5, avance: 0.4, c0: '#ff9a1e', c1: '#ffffff' });
    traits(n, '#17a7b8', '#ffffff', 4);
  } else if (quoi === 'mur') {
    etoile('#7a8bb0', '#ffffff', 0.8); nuage(4, GAMMES.grise, 0.16);
    bouts(6, i => ({ couleur: i % 2 ? '#ffffff' : '#c7d2e8', e: [0.07 + h(0.08), 0.06, 0.07 + h(0.05)], forme: i % 3 === 0 ? 3 : 0 }));
  } else if (quoi === 'caisse') {
    etoile('#b5651d', '#fff0b8', 0.8); nuage(2, GAMMES.sable);
    bouts(6 + 2 * f, i => ({ couleur: [C.bois, C.boisClair, C.boisFonce][i % 3], e: [0.2 + h(0.12), 0.035, 0.06] }));
  } else {
    nuage(5, GAMMES.sable, 0.15); E.marque(p, 0.34, 1.6);
    bouts(4, () => ({ couleur: '#d9ac68', e: [0.07, 0.05, 0.06], forme: 1 }));
  }
}

// ---------- les armes ----------
// chaque tir : (E, de, vers, o) ; o = { d (sens), quoi (ce qui est touché), n (balles), gauche() (bout du 2e pistolet), fin }
const TEMPS = { Pistolet: () => 95, Double: () => 90, Pompe: () => 80, Assaut: () => 80, AWP: () => 45, Roquettes: d => 130 + 62 * d, Flammes: () => 210, Minigun: () => 75, Bouclier: () => 40, Nonos: () => 40, Chien: () => 60 };
export const tempsTir = (arme, d) => (TEMPS[arme] || TEMPS.Pistolet)(d);

export const TIRS = {
  // un « pan » net et rond
  Pistolet(E, de, vers, o) {
    bouche(E, de, o.d, { r: 0.62 }); balle(E, de, vers, 95, { r: 0.24, long: 0.7 }); douille(E, de, o.d);
    E.apres(95, () => choc(E, vers, o.quoi, o.d, 1));
  },
  // deux coups décalés, un par main
  Double(E, de, vers, o) {
    [0, 95].forEach((r, i) => (o.seul === undefined || o.seul === i) && E.apres(o.seul === undefined ? r : 0, () => {
      const p = i && o.seul === undefined ? o.gauche?.() || de : de, v = vers.clone().add(cote(o.d).multiplyScalar(i ? -0.09 : 0.09)).add(V(0, i ? 0.12 : -0.05, 0));
      bouche(E, p, o.d, { r: 0.52, c0: i ? '#f0541a' : '#e82a1c', jet: 0.8 }); balle(E, p, v, 85, { r: 0.19, long: 0.6, fil: 0.045 }); douille(E, p, o.d, { sens: i ? -1 : 1 });
      E.apres(85, () => choc(E, v, o.quoi, o.d, i ? 0.8 : 0.6));
    }));
  },
  // un gros « boum » court : cône de plombs, large nuage, cartouche rouge
  Pompe(E, de, vers, o) {
    E.vue.secouer(0.035);
    bouche(E, de, o.d, { r: 1.05, jet: 1.25, t: 0.13, fumee: 5, c0: '#e4300f' });
    E.anneau(de.clone().addScaledVector(o.d, 0.2), 0.95, { c0: '#ffffff', c1: '#fff0c0', epais: 0.35, t: 0.2 });
    const c = cote(o.d), l = de.distanceTo(vers);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, k = i ? 0.09 + 0.055 * l : 0, v = vers.clone().addScaledVector(c, Math.cos(a) * k * (0.7 + h(0.5))).add(V(0, Math.sin(a) * k * 0.8, 0)); balle(E, de, v, 80, { r: 0.17, long: 0.42, fil: 0.035, reste: 0.06 }); if (i % 3 === 1) E.apres(80, () => E.etincelles(v, '#ff8a1e', 3, 1.6)); }
    douille(E, de, o.d, { couleur: '#e8322a', e: [0.19, 0.09, 0.09], retard: 260 });
    E.apres(80, () => choc(E, vers, o.quoi, o.d, 2));
  },
  // rafale sèche : la flamme change de forme à chaque balle
  Assaut(E, de, vers, o) {
    const n = o.n || 3, c = cote(o.d);
    for (let i = 0; i < n; i++) E.apres(i * 62, () => {
      const p = o.canon?.() || de, v = vers.clone().addScaledVector(c, hh(0.1)).add(V(0, hh(0.12) + i * 0.02, 0));
      bouche(E, p, o.d, { r: 0.56 + (i % 2) * 0.12, jet: 1.1, t: 0.06, fumee: i % 2, image: i % 2 ? IMAGE.croisee : IMAGE.eclat, c0: '#f2570f', c1: '#ffe23a' });
      balle(E, p, v, 80, { r: 0.17, long: 1.05, fil: 0.04, reste: 0.06, c0: '#f06a0c', c1: '#ffe23a' }); douille(E, p, o.d);
      E.apres(80, () => (i === 0 || i === n - 1 ? choc(E, v, o.quoi, o.d, n > 3 ? 1.6 : 0.8) : E.etincelles(v, '#ffb02a', 4, 2)));
    });
  },
  // un seul trait, d'un bout à l'autre, qui reste en l'air
  AWP(E, de, vers, o) {
    E.vue.secouer(0.05);
    const c = cote(o.d), l = de.distanceTo(vers);
    E.images.jeter({ i: IMAGE.croisee, p: de.clone().addScaledVector(o.d, 0.1), t: 0.16, r: 1.5, r1: 1.1, nait: 0, meurt: 0.5, avance: 0.5, c0: '#2a8cff', c1: '#ffffff' });
    bouche(E, de, o.d, { r: 0.72, jet: 1.5, t: 0.12, fumee: 3, c0: '#2f6df0', c1: '#f4fdff' });
    for (const k of [-1, 1]) E.images.jeter({ i: IMAGE.trait, p: de.clone().addScaledVector(c, k * 0.28), axe: c.clone().multiplyScalar(-k), long: 0.6, r: 0.22, t: 0.1, nait: 0, avance: 0.4, c0: '#5aa8ff', c1: '#ffffff' }); // frein de bouche
    const m = de.clone().lerp(vers, 0.5);
    E.images.jeter({ i: FIL, p: m, axe: o.d, long: l, r: 0.26, r1: 0.04, sort: 1, t: 0.42, nait: 0, meurt: 0.5, c0: '#2f86f5', c1: '#e8f8ff' });
    E.images.jeter({ i: FIL, p: m, axe: o.d, long: l, r: 0.05, t: 0.62, nait: 0, meurt: 0.4, c0: '#8ccfff', c1: '#ffffff' });
    for (let i = 1; i < l * 1.5; i++) E.images.jeter({ i: ANNEAU, p: de.clone().addScaledVector(o.d, i / 1.5), t: 0.45, retard: i * 0.012, r: 0.12, r1: 0.5, epais: 0.34, mince: 0.1, nait: 0, meurt: 0.4, sort: 1, c0: '#2f86f5', c1: '#e8f8ff' });
    douille(E, de, o.d, { e: [0.24, 0.08, 0.08], retard: 380, force: 0.8 });
    E.apres(45, () => { choc(E, vers, o.quoi, o.d, 2.2); E.anneau(vers, 1.5, { c0: '#2f7df0', c1: '#ffffff', epais: 0.22, t: 0.3, avance: 0.6 }); });
  },
  // souffle derrière le tube, puis une fusée jouet qui zigzague en laissant un chapelet de fumée
  Roquettes(E, de, vers, o) {
    const arriere = de.clone().addScaledVector(o.d, -0.85), l = de.distanceTo(vers), ms = tempsTir('Roquettes', l), c = cote(o.d);
    E.vue.secouer(0.04);
    bouche(E, de, o.d, { r: 0.8, fumee: 3, c0: '#e8361a' });
    for (let i = 0; i < 9; i++) E.volutes.jeter({ p: arriere, v: o.d.clone().multiplyScalar(-2.4 - h(2.4)).add(V(hh(0.9), 0.2 + h(0.5), hh(0.9))), frein: 4.5, t: 0.6 + h(0.25), r: 0.13 + h(0.08), gonfle: 2, use: 0.35, teintes: i < 3 ? GAMMES.lance : GAMMES.grise });
    const f = E.modele('roquette'), a = de.clone(); let g = 0;
    E.vol(f, ms, (u, dt) => {
      const z = Math.sin(u * 15) * 0.09 * Math.sin(Math.PI * u), k = u * u * 0.45 + u * 0.55;
      f.position.lerpVectors(a, vers, k).addScaledVector(c, z).add(V(0, Math.sin(Math.PI * k) * 0.12 * l / 3, 0));
      f.lookAt(f.position.clone().add(o.d).addScaledVector(c, Math.cos(u * 15) * 0.35 * Math.sin(Math.PI * u))); f.rotateZ(u * 14);
      const q = f.position.clone().addScaledVector(o.d, -0.2);
      E.flammes.fixes.push({ p: q, axe: o.d.clone().negate(), r: 0.24 + h(0.08), ht: 0.55 + h(0.2), graine: 3, teinte: FEU });
      if ((g -= dt) < 0) { g = 0.022; E.volutes.jeter({ p: q.addScaledVector(o.d, -0.3), v: V(hh(0.3), 0.25, hh(0.3)), frein: 2, t: 0.75, r: 0.11, gonfle: 2.1, use: 0.4, teintes: GAMMES.grise }); }
    });
  },
  // un jet continu qui grossit, roule sur lui-même et finit en fumée
  Flammes(E, de, vers, o) {
    const fin = o.fin || vers, l = de.distanceTo(fin), n = E.leger ? 26 : 44, dur = 0.5;
    for (let i = 0; i < n; i++) E.apres(i / n * dur * 1000, () => {
      const p = o.canon?.() || de, t = 0.42 + h(0.1), v = fin.clone().add(V(hh(0.22), -0.1 + h(0.35), hh(0.22))).sub(p).multiplyScalar(1.9 / t);
      E.volutes.jeter({ p, v, frein: 2.1, t: t * 1.25, r: 0.075 + 0.055 * l + h(0.05), gonfle: 2.3, nait: 0.35, use: 0.62, bosse: 0.42, tourne: hh(6), teintes: GAMMES.lance });
      if (i % 3 === 0) E.flammes.jeter({ p, v, frein: 2.1, t: t * 0.8, r: 0.3, ht: 0.8, axe: v.clone().normalize().multiplyScalar(-1) });
      if (i % 4 === 0) E.images.jeter({ i: IMAGE.disque, p, v: v.clone().multiplyScalar(1.1).add(V(hh(1), h(1.5), hh(1))), frein: 2, g: 3, t: 0.55, r: 0.1, r1: 0.03, nait: 0, c0: '#ff5a14', c1: '#fff0a0' });
      if (i % 2 === 0) E.images.jeter({ i: IMAGE.eclat, p: p.clone().addScaledVector(o.d, 0.08), t: 0.05, r: 0.34 + h(0.16), nait: 0, angle: h(6), avance: 0.4, c0: '#ff5a14', c1: '#fff3b0' });
    });
    E.apres(tempsTir('Flammes'), () => { if (o.quoi !== 'sol') choc(E, vers, 'corps', o.d, 0.8); });
  },
  // grêle : deux flammes en alternance, une pluie de douilles, le canon fume après
  Minigun(E, de, vers, o) {
    const n = o.n || 8, c = cote(o.d), pas = 42;
    for (let i = 0; i < n; i++) E.apres(i * pas, () => {
      const p = o.canon?.() || de, v = vers.clone().addScaledVector(c, hh(0.2)).add(V(0, hh(0.24), 0));
      E.images.jeter({ i: i % 2 ? IMAGE.croisee : IMAGE.eclat, p: p.clone().addScaledVector(o.d, 0.12), t: 0.05, r: 0.78 + h(0.2), nait: 0, meurt: 1, angle: i * 0.78, avance: 0.45, c0: i % 2 ? '#f08a0c' : '#e83410', c1: '#ffdc2e' });
      E.images.jeter({ i: IMAGE.trait, p: p.clone().addScaledVector(o.d, 0.45), axe: o.d.clone().negate(), long: 0.9 + h(0.3), r: 0.36, t: 0.05, nait: 0, meurt: 1, avance: 0.3, c0: '#e83410', c1: '#ffdc2e' });
      balle(E, p, v, 75, { r: 0.15, long: 0.7, fil: 0.03, reste: 0.04, c0: '#f08a0c', c1: '#ffe23a' });
      douille(E, p, o.d, { force: 1.3, e: [0.12, 0.055, 0.055] });
      E.vue.secouer(0.012);
      E.apres(75, () => (i % 4 === 0 || i === n - 1 ? choc(E, v, o.quoi, o.d, 0.8) : E.etincelles(v, '#ffb02a', 3, 2)));
    });
    for (let i = 0; i < 5; i++) E.apres(n * pas + i * 90, () => E.volutes.jeter({ p: o.canon?.() || de, v: V(hh(0.1), 0.6, hh(0.1)), t: 0.8, r: 0.06, gonfle: 2.4, use: 0.3, teintes: GAMMES.blanche }));
  },
  // coup de bouclier : une onde qui pousse, un gros « bong »
  Bouclier(E, de, vers, o) {
    const m = de.clone().lerp(vers, 0.45);
    E.vue.secouer(0.03);
    for (const k of [0, 1, 2]) E.images.jeter({ i: IMAGE.onde, p: m, v: o.d.clone().multiplyScalar(2.2), frein: 3, axe: o.d, long: 1, r: 1 + k * 0.1, r1: 1.5, t: 0.32, retard: k * 0.05, meurt: 0.4, avance: 0.5, c0: '#0f6f94', c1: '#dffaff' });
    E.apres(40, () => { choc(E, vers, o.quoi, o.d, 1.4); E.anneau(vers, 1.35, { c0: '#ffb31e', c1: '#ffffff', epais: 0.3, t: 0.28, avance: 0.6 }); });
    for (let i = 0; i < 4; i++) E.poussiere(de.clone().setY(E.solDe(de) + 0.05), 1);
  },
  // coup d'os : un arc crème, des étoiles, une miette d'os
  Nonos(E, de, vers, o) {
    E.images.jeter({ i: IMAGE.croissant, p: de.clone().lerp(vers, 0.6).add(V(0, 0.25, 0)), t: 0.2, r: 1.25, nait: 0.3, meurt: 0.4, angle: 0.5, tourne: -5, miroir: o.d.x < 0, avance: 0.8, c0: '#b98a4a', c1: '#fff6dc' });
    E.apres(40, () => { choc(E, vers, o.quoi, o.d, 1.5); for (let i = 0; i < 4; i++) E.eclats.jeter({ p: vers, v: V(hh(1.8), 2 + h(1.5), hh(1.8)), t: 0.8, couleur: C.creme, e: [0.08, 0.06, 0.06], forme: 1, sol: E.solDe(vers) }); });
  },
  // le chien : deux mâchoires qui claquent
  Chien(E, de, vers, o) {
    const p = vers.clone().add(V(0, -0.05, 0));
    for (const k of [1, -1]) { const q = p.clone(); E.vol(null, 190, u => { const e = u < 0.45 ? mele(0.55, 0.1, (u / 0.45) ** 2) : 0.1 + 0.05 * Math.sin((u - 0.45) * 20); E.images.fixes.push({ i: IMAGE.crocs, p: q.clone().add(V(0, k * e, 0)), r: 0.72, l: 1.1, alpha: borne((1 - u) * 5), angle: k < 0 ? Math.PI : 0, avance: 0.9, c0: '#c22238', c1: '#ffffff' }); }); }
    E.apres(85, () => { choc(E, vers, o.quoi, o.d, 1); for (let i = 0; i < 4; i++) E.images.jeter({ i: IMAGE.goutte, p, v: V(hh(1.4), 1.2 + h(1), hh(1)), g: 6, t: 0.4, r: 0.1, avance: 0.7, c0: '#2f8fe0', c1: '#e8faff' }); });
  }
};
