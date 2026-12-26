// OBJETS EN ACTION : corde du lasso, éclairs du taser, jets du jetpack, soins, dopage, pièges, coups de poing et de couteau, et ce qui dure sur quelqu'un.
import { T, C, M, piece, fondre, rouleau, cone, boule, boite, anneau, ou, borne, mele, doux, elan, ressort, cloche } from '../style.js';
import { V, h, hh, IMAGE, ANNEAU, PASTILLE, FIL, FEU, FEU_BLEU, lin } from './particules.js';
import { GAMMES } from './couleurs.js';
import { polaire, eclair, souffle, etoiles, morceaux } from './explosions.js';

// ---------- modèles lancés ----------
export const MODELES = {
  roquette: () => [piece(rouleau(0.105, 0.105, 0.34, 16), '#fff4e2', ou(0, 0, 0, Math.PI / 2), { brillant: 0.8 }), piece(boule(0.106, 14), '#ff4a26', ou(0, 0, 0.17, 0, 0, 0, [1, 1, 1.9]), { brillant: 1 }), piece(anneau(0.106, 0.022, 18), C.jaune, ou(0, 0, 0.1), { brillant: 0.9 }), piece(rouleau(0.08, 0.055, 0.1, 14), C.canon, ou(0, 0, -0.21, -Math.PI / 2), { brillant: 0.6 }),
    ...[0, 1, 2].map(i => piece(boite(0.035, 0.17, 0.17, 0.015), '#ff4a26', ou(0, 0, 0, 0, 0, i * 2.094).multiply(ou(0, 0.14, -0.14, 0.5)), { brillant: 0.6 }))]
};

// ---------- corde ----------
// un tube souple aux torsades alternées ; `tracer(points)` la repose à chaque image
const N = 64, K = 6;
export class Corde {
  constructor(parent) {
    const n = N * (K + 1), idx = [], col = new Float32Array(n * 3), mat = new Float32Array(n * 2);
    for (let i = 0; i < N; i++) for (let j = 0; j <= K; j++) { const u = i * (K + 1) + j; col.set(lin((i + (j > K / 2)) % 2 ? '#ffd58a' : '#a9682f'), u * 3); mat[u * 2] = 0.15; if (i < N - 1 && j < K) idx.push(u, u + K + 1, u + 1, u + 1, u + K + 1, u + K + 2); }
    const g = new T.BufferGeometry(); g.setIndex(idx);
    this.p = new T.BufferAttribute(new Float32Array(n * 3), 3); this.n = new T.BufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('position', this.p); g.setAttribute('normal', this.n); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('matiere', new T.BufferAttribute(mat, 2));
    this.m = new T.Mesh(g, M.jouet); this.m.frustumCulled = false; parent.add(this.m);
  }
  tracer(pts, r = 0.044) {
    const a = this.p.array, b = this.n.array, c = new T.CatmullRomCurve3(pts), q = Array.from({ length: N }, (_, i) => c.getPoint(i / (N - 1))), t = V(), s = V(), w = V(0, 1, 0.01);
    for (let i = 0; i < N; i++) {
      t.copy(q[Math.min(N - 1, i + 1)]).sub(q[Math.max(0, i - 1)]).normalize(); s.crossVectors(t, w); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); w.crossVectors(s, t).normalize();
      for (let j = 0; j <= K; j++) { const o = j / K * 6.2832, x = Math.cos(o), y = Math.sin(o), k = 3 * (i * (K + 1) + j); for (let d = 0; d < 3; d++) { const e = 'xyz'[d], m = s[e] * x + w[e] * y; b[k + d] = m; a[k + d] = q[i][e] + m * r; } }
    }
    this.p.needsUpdate = this.n.needsUpdate = true;
  }
  detruire() { this.m.geometry.dispose(); this.m.removeFromParent(); }
}
const boucle = (c, r, a0 = 0, n = 9, pente = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / (n - 1) * 6.2832; return V(c.x + Math.cos(a) * r, c.y + Math.sin(a) * pente, c.z + Math.sin(a) * r); });
// main() et cible() donnent les deux bouts à chaque image. d = { vol, tire } en ms ; bloque : la corde rebondit sur le bouclier
export function lasso(E, main, cible, { vol = 330, tire = 0, bloque = false, tournoie = 300 } = {}) {
  const corde = new Corde(E.g), total = tournoie + vol + tire + 260; let serre = false;
  E.vol(corde.m, total, u => {
    const t = u * total, a = main(), b = cible();
    if (t < tournoie) { // elle tourne au-dessus de la tête, de plus en plus grande
      const k = doux(t / tournoie), w = t * 0.026, c = a.clone().setY(E.solDe(a) + 1.45 + k * 0.2), r = 0.18 + k * 0.3;
      corde.tracer([a, a.clone().lerp(c, 0.5).add(V(Math.cos(w) * 0.1, 0, Math.sin(w) * 0.1)), ...boucle(c, r, w, 9, 0.07)]);
    } else {
      const k = borne((t - tournoie) / vol), f = elan(k), haut = cloche(k) * 0.75, reste = t - tournoie - vol, recule = bloque && reste > 0 ? borne(reste / 200) : 0;
      const c = a.clone().setY(E.solDe(a) + 1.65).lerp(b, f).add(V(0, haut, 0)); if (recule) c.lerp(a, recule * 0.7).setY(mele(b.y, E.solDe(b) + 0.05, recule * recule));
      const d = c.clone().sub(a).setY(0), l = d.length(), dir = Math.atan2(-d.z, -d.x), r = mele(0.46, bloque ? 0.3 : 0.255, doux(k)), fini = reste - tire;
      if (fini > 0 && !recule) { const z = borne(fini / 260); c.y -= z * (b.y - E.solDe(b) - 0.05); }
      const pend = (reste > 0 && !recule ? 0.03 + Math.sin(reste * 0.05) * 0.03 : 0.2 * (1 - k)) * l, pts = [a]; for (const s of [0.3, 0.65]) pts.push(a.clone().lerp(c, s * (1 - r / Math.max(l, r + 0.05))).add(V(0, (reste > 0 ? -1 : 1) * cloche(s) * pend, 0)));
      corde.tracer([...pts, ...boucle(c, r, dir, 11, k < 1 ? 0.12 * (1 - k) : 0)], 0.044 * (fini > 0 ? 1 - borne(fini / 260) * 0.75 : 1));
      if (k >= 1 && !serre) { serre = true; bloque ? E.choc(b, 'bouclier', V(b.x - a.x, 0, b.z - a.z).normalize(), 1) : (E.anneau(b, 1, { c0: '#d9822a', c1: '#fff0c8', epais: 0.3, t: 0.25, avance: 0.5 }), E.poussiere(b.clone().setY(E.solDe(b) + 0.05), 5)); }
    }
  }, () => corde.detruire());
  return tournoie + vol;
}

// ---------- électricité ----------
// un éclair brisé entre deux points, retiré au sort plusieurs fois
export function arc(E, a, b, ms, { r = 0.15, ampleur = 0.17, c0 = '#1f7dff', c1 = '#ffffff', n = 7 } = {}) {
  const de = typeof a === 'function' ? a : () => a, vers = typeof b === 'function' ? b : () => b; let g = 0, pts = [];
  E.vol(null, ms, (u, dt) => {
    if ((g -= dt) < 0) { g = 0.034; const p = de(), q = vers(), l = p.distanceTo(q); pts = Array.from({ length: n + 1 }, (_, i) => p.clone().lerp(q, i / n).add(i && i < n ? V(hh(), hh(), hh()).multiplyScalar(ampleur * (0.4 + l * 0.6)) : V())); }
    if (Math.sin(u * 60) < -0.75) return; // il vacille
    for (const [e, x, y] of [[2, c0, c0], [1, c0, c1]]) for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1], d = q.clone().sub(p), l = d.length(), w = r * e * (1 - 0.35 * i / n); E.images.fixes.push({ i: FIL, p: p.clone().lerp(q, 0.5), axe: d, long: l + w, r: w, alpha: e > 1 ? 0.45 : 1, avance: 0.5, c0: x, c1: y }); }
  });
}
export function taser(E, main, cible, bloque) {
  for (let i = 0; i < 2; i++) E.apres(i * 40, () => arc(E, main, cible, 330, { c0: i ? '#ffc21a' : '#1f7dff', r: i ? 0.09 : 0.15 }));
  E.images.jeter({ i: IMAGE.croisee, p: main(), t: 0.3, r: 0.8, r1: 0.4, nait: 0, saute: 0.05, avance: 0.6, c0: '#1f7dff', c1: '#ffffff' });
  if (bloque) return E.apres(60, () => E.choc(cible(), 'bouclier', V(0, 0, 1), 1));
  E.apres(60, () => electrise(E, cible, 760));
}
// quelqu'un traversé par le courant : arcs autour du corps, étincelles, éclats en étoile
export function electrise(E, cible, ms = 700) {
  let g = 0;
  E.vol(null, ms, (u, dt) => {
    if ((g -= dt) > 0) return; g = 0.075;
    const c = cible(), a = h(6.3), p = c.clone().add(polaire(a, 0.36, hh(0.45))), q = c.clone().add(polaire(a + 1.6 + h(), 0.34, hh(0.5)));
    arc(E, p, q, 80, { n: 4, r: 0.1, ampleur: 0.2, c0: Math.random() < 0.5 ? '#1f7dff' : '#ffc21a' });
    E.images.jeter({ i: IMAGE.eclat, p: p.lerp(c, 0.3), t: 0.08, r: 0.42 + h(0.3), nait: 0, angle: a, avance: 0.7, c0: '#2f8cff', c1: '#fffbd8' });
    E.etincelles(q, '#ffd23a', 2, 1.8);
  });
}

// ---------- jetpack ----------
export function jets(E, perso, ms, a, b) {
  const sol = p => p.clone().setY(E.solDe(p) + 0.05);
  souffle(E, a, 0.75, { c0: '#ffb52e', c1: '#ffffff', epais: 0.5, t: 0.3 }); for (let i = 0; i < 9; i++) E.volutes.jeter({ p: sol(a), v: polaire(i * 0.7, 2.2, 0.3), frein: 4, t: 0.6, r: 0.14, gonfle: 1.8, use: 0.35, teintes: GAMMES.sable });
  let g = 0;
  E.vol(null, ms, (u, dt) => {
    const c = perso.ancre('coeur'), d = perso.ancre('dos'), ar = d.clone().sub(c).setY(0).normalize(), co = V(ar.z, 0, -ar.x), bas = V(ar.x * 0.35, -1, ar.z * 0.35).normalize(), f = 0.75 + 0.25 * Math.sin(u * 70);
    for (const k of [-1, 1]) {
      const p = d.clone().addScaledVector(co, k * 0.1).add(V(0, -0.2, 0));
      E.flammes.fixes.push({ p, axe: bas, r: 0.3, ht: (u < 0.15 ? 1.15 : 0.8) * f, graine: k * 3 + 4, teinte: FEU }, { p, axe: bas, r: 0.17, ht: 0.42 * f, graine: k * 5 + 9, teinte: FEU_BLEU });
      if (g <= 0) E.volutes.jeter({ p: p.addScaledVector(bas, 0.55), v: bas.clone().multiplyScalar(1.6).add(V(hh(0.3), 0, hh(0.3))), frein: 3, t: 0.55, r: 0.09, gonfle: 2.2, use: 0.35, teintes: GAMMES.grise });
    }
    E.images.fixes.push({ i: PASTILLE, p: sol(c), sol: 1, r: 0.95 - 0.35 * cloche(u), alpha: 0.3, epais: 0.3, c0: '#4a2a18', c1: '#4a2a18' });
    if ((g -= dt) < -0.02) g = 0.03;
  }, () => { souffle(E, b, 0.8, { c0: '#ffffff', c1: '#ffffff', epais: 0.4, t: 0.3 }); E.poussiere(sol(b), 9); E.vue.secouer(0.04); });
}

// ---------- soin et dopage ----------
export function soin(E, de, vers) {
  if (de.distanceTo(vers) > 0.3) for (let i = 0; i < 7; i++) E.images.jeter({ i: IMAGE.croix, p: de.clone().lerp(vers, i / 7).add(V(0, cloche(i / 7) * 0.3, 0)), v: V(0, 0.3, 0), t: 0.4, retard: i * 0.035, r: 0.17, rentre: 1, avance: 0.5, c0: '#1f9f58', c1: '#e6ffe9' });
  E.apres(200, () => {
    E.anneau(vers.clone().setY(E.solDe(vers) + 0.03), 1.3, { sol: 1, c0: '#33c76e', c1: '#f2fff0', epais: 0.45, t: 0.5 }); E.images.jeter({ i: IMAGE.halo, p: vers, t: 0.6, r: 1.3, r1: 1.7, alpha: 0.65, avance: -0.4, c0: '#7df0a0', c1: '#ffffff' });
    for (let i = 0; i < 9; i++) { const a = i * 2.4; E.images.jeter({ i: i % 3 ? IMAGE.croix : IMAGE.coeur, p: vers.clone().add(polaire(a, 0.36, -0.35 + h(0.3))), v: V(Math.cos(a) * 0.15, 1.15 + h(0.5), 0), t: 0.85 + h(0.2), retard: i * 0.05, r: i % 3 ? 0.27 : 0.32, rentre: 1, meurt: 0.6, avance: 0.7, c0: i % 3 ? '#1f9f58' : '#e0264a', c1: i % 3 ? '#eaffea' : '#ffb3c0' }); }
  });
}
export function dopage(E, coeur, tete) {
  const p = coeur();
  E.images.jeter({ i: IMAGE.rayons, p, t: 0.6, r: 1.1, r1: 2.3, sort: 1, tourne: 1.2, alpha: 0.85, avance: -0.5, c0: '#ff2f3f', c1: '#ffd23a' });
  for (const k of [0, 0.13, 0.26]) E.anneau(p.clone().setY(E.solDe(p) + 0.03), 1.5, { sol: 1, retard: k, c0: '#f0262f', c1: '#fff0a0', epais: 0.35, t: 0.4 });
  for (let i = 0; i < 6; i++) E.images.jeter({ i: IMAGE.chevron, p: p.clone().add(polaire(i * 1.05, 0.42, -0.3)), v: V(0, 1.7, 0), t: 0.6, retard: i * 0.06, r: 0.32, rentre: 1, avance: 0.6, c0: '#d61f2c', c1: '#ffe14d' });
  E.apres(260, () => { E.anneau(coeur(), 1.6, { c0: '#f0262f', c1: '#ffe14d', epais: 0.4, t: 0.25, avance: 0.4 }); E.vue.secouer(0.05); vapeur(E, tete(), 6); });
}
const vapeur = (E, p, n = 2) => { for (let i = 0; i < n; i++) { const k = i % 2 ? 1 : -1; E.volutes.jeter({ p: p.clone().add(V(k * 0.2, -0.28, 0)), v: V(k * (1.3 + h(0.7)), 0.9 + h(0.4), 0), frein: 3.5, t: 0.5 + h(0.15), r: 0.07, gonfle: 2.3, use: 0.35, teintes: GAMMES.blanche }); } };
export const finDopage = (E, p) => { E.pouf(p, '#d9b6e0'); for (let i = 0; i < 4; i++) E.images.jeter({ i: IMAGE.chevron, p: p.clone().add(polaire(i * 1.57, 0.36, 0.45)), v: V(0, -1, 0), angle: Math.PI, t: 0.6, retard: i * 0.06, r: 0.26, rentre: 1, avance: 0.6, c0: '#7a5aa0', c1: '#e9dcf5' }); };

// ---------- mains nues, couteau ----------
export function poing(E, de, p, d, quoi) {
  E.vue.secouer(0.06); eclair(E, p.clone().add(V(0, -0.35, 0)), 1.25, '#e0162a', '#ffb03a', 0.16); E.anneau(p, 1.7, { c0: '#ff9a1e', c1: '#ffffff', epais: 0.35, t: 0.26, avance: 0.7 }); E.choc(p, quoi, d, 1.8);
  const c = V(-d.z, 0, d.x); for (let i = 0; i < 7; i++) E.images.jeter({ i: IMAGE.trait, p: p.clone().addScaledVector(d, -0.75).addScaledVector(c, (i - 3) * 0.1).add(V(0, hh(0.3), 0)), v: d.clone().multiplyScalar(6), frein: 6, axe: d, long: 0.6, r: 0.07, t: 0.2, nait: 0, avance: 0.4, c0: '#ffd23a', c1: '#ffffff' });
  etoiles(E, p.clone().add(V(0, 0.1, 0)), 3);
}
export function couteau(E, de, p, d, quoi, teinte) {
  const g = d.x < 0;
  E.images.jeter({ i: IMAGE.croissant, p: p.clone().add(V(-d.x * 0.15, 0.05, -d.z * 0.15)), t: 0.2, r: 1.35, nait: 0.35, meurt: 0.4, angle: g ? 0.55 : -0.55, tourne: g ? 5 : -5, miroir: g, avance: 0.9, c0: '#3f8fe0', c1: '#ffffff' });
  E.apres(55, () => {
    E.choc(p, quoi, d, 0.7);
    if (quoi === 'corps') for (let i = 0; i < 5; i++) E.images.jeter({ i: IMAGE.plume, p, v: V(hh(1.1), 1.2 + h(0.9), hh(0.7)), g: 2.6, frein: 1.4, t: 0.9 + h(0.3), r: 0.2, l: 1.3, tourne: hh(5), angle: h(6), rentre: 1, avance: 0.7, c0: teinte?.[1] || '#d8c8a8', c1: teinte?.[0] || '#ffffff' });
  });
}

// ---------- pièges et caisses ----------
// un objet du plateau qui sautille : ressort des barbelés, mine posée…
export function sursaut(E, o, ms = 520, f = 0.35) { if (!o?.g) return; E.vol(null, ms, u => { const k = Math.sin(u * 22) * (1 - u) * f; o.g.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.6); }, () => o.g.scale.setScalar(1)); }
export function barbeles(E, p, teinte) {
  const q = p.clone().setY(E.solDe(p) + 0.22);
  for (const k of [0, 1, 2]) E.images.jeter({ i: ANNEAU, p: q.clone().add(V(0, k * 0.16, 0)), sol: 1, t: 0.34, retard: k * 0.05, r: 0.5, r1: 1.05, sort: 1, epais: 0.14, mince: 0.07, nait: 0, meurt: 0.5, c0: '#5f7088', c1: '#ffffff' }); // le ressort se détend
  E.etincelles(q, '#dfe9f5', 9, 2.6); E.choc(q.clone().add(V(0, 0.2, 0)), 'corps', V(0, 0, 1), 0.4);
  for (let i = 0; i < 8; i++) { const a = i * 0.8; E.images.jeter({ i: IMAGE.plume, p: q, v: polaire(a, 0.9 + h(0.6), 1.8 + h(1)), g: 2.8, frein: 1.7, t: 1 + h(0.35), r: 0.23, l: 1.35, tourne: hh(6), angle: h(6), rentre: 1, avance: 0.5, c0: teinte?.[1] || '#d8c8a8', c1: teinte?.[0] || '#ffffff' }); }
}
export function piegePose(E, p, k) { // posé : la terre se tasse, un voyant clignote
  const q = p.clone().setY(E.solDe(p) + 0.06); E.poussiere(q, 6); E.anneau(q, 1.05, { sol: 1, c0: k === 'Mine' ? '#ff5a2a' : '#8796ac', c1: '#ffffff', epais: 0.4, t: 0.35 });
  if (k === 'Mine') for (const r of [0.25, 0.55]) E.images.jeter({ i: IMAGE.halo, p: q.clone().add(V(0, 0.12, 0)), t: 0.2, retard: r, r: 0.8, avance: 0.5, c0: '#ff2a1a', c1: '#ffffff' });
  else E.etincelles(q, '#dfe9f5', 5, 1.6);
}
export function caissePosee(E, p) { const q = p.clone().setY(E.solDe(p) + 0.05); E.vue.secouer(0.05); souffle(E, p, 0.85, { c0: '#e9c892', c1: '#ffffff', epais: 0.5, t: 0.32 }); for (let i = 0; i < 10; i++) { const a = i * 0.63; E.volutes.jeter({ p: q.clone().add(polaire(a, 0.36)), v: polaire(a, 1.9, 0.35), frein: 4.2, t: 0.6, r: 0.13, gonfle: 1.7, use: 0.35, teintes: GAMMES.sable }); } }
export function breche(E, p, caisse) {
  const q = p.clone().add(V(0, 0.32, 0)); E.images.jeter({ i: IMAGE.fissure, p: q, t: 0.3, r: 1.1, nait: 0.2, meurt: 0.5, avance: 0.9, c0: '#5b2f16', c1: '#ffffff' });
  E.choc(q, caisse ? 'caisse' : 'sol', V(0, 0, 1), 1.4); E.etincelles(q, '#ffd23a', 8, 2.8);
  if (!caisse) E.images.jeter({ i: IMAGE.coche, p: q.clone().add(V(0, 0.45, 0)), v: V(0, 0.35, 0), t: 0.9, r: 0.5, rentre: 1, meurt: 0.75, avance: 0.9, c0: '#1f9f58', c1: '#eaffea' });
}
// quelque chose tombe au sol et rebondit ; g = groupe du plateau
export function chute(E, g, delai, haut = 0.95) {
  if (!g) return;
  const y = g.position.y; g.visible = false;
  E.apres(delai, () => { g.visible = true; E.vol(null, 520, u => { const a = u < 0.5 ? 1 - (u / 0.5) ** 2 : cloche((u - 0.5) / 0.5) * 0.22; g.position.y = y + haut * a; g.rotation.y = (1 - u) * 5; if (u >= 0.5 && !g.userData.bond) { g.userData.bond = 1; E.poussiere(g.position.clone().setY(y + 0.04), 4); } }, () => { g.position.y = y; g.rotation.y = 0; delete g.userData.bond; }); });
}

// ---------- surveillance, bombe, alertes ----------
export function signe(E, tete, image, c0, c1, { r = 0.55, t = 0.75, retard = 0 } = {}) { E.images.jeter({ i: IMAGE[image], p: tete.clone().add(V(0, 0.32, 0)), v: V(0, 0.18, 0), t, retard, r, nait: 0.16, rentre: 1, meurt: 0.8, avance: 1, c0, c1 }); }
export function guet(E, tete, cible) { signe(E, tete, 'alerte', '#d6201c', '#fff3a0', { r: 0.62, t: 0.6 }); if (cible) { E.images.jeter({ i: IMAGE.viseur, p: cible, t: 0.34, r: 1.5, r1: 0.75, nait: 0, meurt: 0.7, tourne: 3, avance: 1, c0: '#d6201c', c1: '#ffffff' }); } }
export function voirZone(E, cases, sol) { cases.forEach((k, i) => { const [x, y] = k.split(',').map(Number); E.images.jeter({ i: IMAGE.viseur, p: V(x + 0.5, sol(x, y) + 0.05, y + 0.5), sol: 1, t: 0.5, retard: i * 0.045, r: 0.3, r1: 0.7, sort: 1, c0: '#b36a00', c1: '#ffe48a', meurt: 0.5 }); }); }
export function pulsation(E, p, c0 = '#ff2a1a', r = 1.5) { E.anneau(p.clone().setY(E.solDe(p) + 0.03), r, { sol: 1, c0, c1: '#ffffff', epais: 0.3, t: 0.55 }); }
export function desamorce(E, p) { for (const k of [0, 0.12]) E.anneau(p.clone().setY(E.solDe(p) + 0.03), 2, { sol: 1, retard: k, c0: '#1fae62', c1: '#ffffff', epais: 0.35, t: 0.55 }); E.images.jeter({ i: IMAGE.coche, p: p.clone().add(V(0, 1, 0)), v: V(0, 0.3, 0), t: 1.2, r: 1, nait: 0.14, rentre: 1, meurt: 0.8, avance: 1.2, c0: '#12854a', c1: '#eaffea' }); etoiles(E, p, 6, '#12854a', '#a8ffc0'); }

// ---------- hors de combat ----------
// cause : mort (assommé), souffle (soufflé, plein de suie), brule, foudroye
export function fin(E, perso, cause, camp, chien) {
  const coeur = () => perso.ancre('coeur');
  if (chien) { // le robot se détraque : ressorts, boulons, fumée noire
    for (let i = 0; i < 4; i++) E.apres(i * 150, () => { E.etincelles(coeur(), '#ffd23a', 6, 2.4); E.volutes.jeter({ p: coeur(), v: V(hh(0.3), 1, 0), t: 0.8, r: 0.12, gonfle: 1.8, use: 0.35, teintes: GAMMES.suie }); });
    return morceaux(E, coeur(), 8, 2, i => ({ couleur: [C.acier, C[camp].base, C.jaune][i % 3], e: i % 2 ? [0.07, 0.07, 0.07] : [0.14, 0.05, 0.05], forme: i % 2 ? 1 : 2, brille: 1 }));
  }
  if (cause === 'souffle') { let g = 0; E.vol(null, 760, (u, dt) => { if ((g -= dt) > 0) return; g = 0.045; E.volutes.jeter({ p: coeur().add(V(hh(0.2), hh(0.2), 0)), v: V(0, 0.4, 0), t: 0.6, r: 0.11, gonfle: 1.7, use: 0.35, teintes: GAMMES.suie }); }); }
  if (cause === 'brule') { let g = 0; E.vol(null, 900, (u, dt) => { const p = coeur(); if (u < 0.75) for (let i = 0; i < 4; i++) E.flammes.fixes.push({ p: p.clone().add(polaire(i * 1.57 + u * 8, 0.15, -0.12 + (i % 2) * 0.25)), r: 0.34 * (1 - u * 0.6), ht: 0.6 * (1 - u * 0.6), graine: i * 4 }); if ((g -= dt) < 0) { g = 0.05; E.volutes.jeter({ p, v: V(hh(0.3), 1.3, 0), t: 0.8, r: 0.12, gonfle: 2, use: 0.35, teintes: GAMMES.suie }); } }); }
  if (cause === 'foudroye') electrise(E, coeur, 620);
  E.apres(640, () => { const p = coeur().setY(E.solDe(coeur()) + 0.06); E.poussiere(p, 9); E.anneau(p, 1.1, { sol: 1, c0: '#e9d0a4', c1: '#ffffff', epais: 0.4, t: 0.3 }); E.vue.secouer(0.03); });
  // l'âme s'élève en se dandinant
  E.apres(980, () => { const p = coeur(), c = cause === 'brule' || cause === 'souffle' ? ['#5b5170', '#d9d2e2'] : [C[camp].base, '#ffffff']; E.vol(null, 1250, u => E.images.fixes.push({ i: IMAGE.ame, p: p.clone().add(V(Math.sin(u * 11) * 0.13, 0.1 + u * 1.7, 0)), r: 0.72 * elan(borne(u * 5)), angle: Math.sin(u * 11 + 1) * 0.22, alpha: 0.92 * (1 - doux((u - 0.6) / 0.4)), avance: 0.8, c0: c[0], c1: c[1] })); });
}

// ---------- ce qui dure sur quelqu'un : relu à chaque image dans l'état du jeu ----------
export function etats(E, dt) {
  const v = E.vue; if (!v.persos) return;
  E.temps += dt;
  const t = E.temps;
  for (const o of v.persos.values()) {
    const u = o.sort; if (!u || o.parti || !(u.blind > 0 || u.tase || u.dope > 0 || u.aTerre)) continue;
    const m = o.etat ||= { a: 0, b: h(0.3) }, p = o.p.ancre('tete');
    if (u.blind > 0 || u.aTerre) { // étoiles qui tournent autour de la tête
      const n = u.aTerre ? 4 : 3, [c0, c1] = u.blind > 0 ? ['#d97908', '#ffe14d'] : ['#d97908', '#fff3b8'], y = u.aTerre ? 0.3 : 0.02;
      for (let i = 0; i < n; i++) { const a = t * 3.6 + i / n * 6.2832; E.images.fixes.push({ i: IMAGE.etoile, p: p.clone().add(V(Math.cos(a) * 0.34, y + Math.sin(t * 5 + i) * 0.03, Math.sin(a) * 0.34)), r: 0.25 + 0.05 * Math.sin(a), angle: a, avance: 0.15, c0, c1 }); }
    }
    if ((m.a -= dt) > 0) continue;
    if (u.tase) { m.a = 0.16 + h(0.22); const c = o.p.ancre('coeur'), a = h(6.3); arc(E, c.clone().add(polaire(a, 0.32, hh(0.3))), c.clone().add(polaire(a + 1.7, 0.34, hh(0.4))), 95, { n: 4, r: 0.075, ampleur: 0.16, c0: '#1f7dff' }); }
    else if (u.dope > 0) { m.a = 0.75; vapeur(E, p, 2); }
    else m.a = 0.2;
  }
}
export { ressort };
