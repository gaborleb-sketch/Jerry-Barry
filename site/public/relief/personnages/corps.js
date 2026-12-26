// CORPS : torse, bras, gants, jambes, bottes, armures, corps gonflé des dopés, implants du corps. Repère du torse : bassin à y = 0.
import { T, C, ou, P, O, nb, nappe, cordon, bille, pilule, pave, feuille, membre, surAnneau, detaille } from './os.js';
import { melange } from './tete.js';

const PI = Math.PI, { cos, sin, sqrt, abs, max, min } = Math, mix = (a, b, t) => a + (b - a) * t;
const courbe = pts => y => { for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) { const t = (y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), k = t * t * (3 - 2 * t); return mix(pts[i - 1][1], pts[i][1], k); } return pts.at(-1)[1]; };

// demi-largeur et demi-profondeur du torse selon la hauteur
export const TORSES = {
  J: { haut: 0.37, l: courbe([[0, 0.06], [0.03, 0.158], [0.1, 0.188], [0.2, 0.17], [0.31, 0.132], [0.37, 0.07]]), p: courbe([[0, 0.05], [0.03, 0.14], [0.1, 0.168], [0.2, 0.146], [0.31, 0.112], [0.37, 0.06]]), z: y => 0.012 * sin(min(1, y / 0.25) * PI) },
  B: { haut: 0.38, l: courbe([[0, 0.06], [0.03, 0.15], [0.1, 0.172], [0.24, 0.226], [0.33, 0.19], [0.38, 0.09]]), p: courbe([[0, 0.05], [0.03, 0.135], [0.1, 0.152], [0.22, 0.188], [0.33, 0.14], [0.38, 0.07]]), z: y => 0.016 * sin(min(1, y / 0.3) * PI) },
  dope: { haut: 0.47, l: courbe([[0, 0.06], [0.03, 0.128], [0.09, 0.14], [0.2, 0.235], [0.31, 0.325], [0.4, 0.27], [0.47, 0.12]]), p: courbe([[0, 0.05], [0.03, 0.118], [0.09, 0.126], [0.22, 0.18], [0.32, 0.222], [0.41, 0.17], [0.47, 0.09]]), z: y => 0.02 * sin(min(1, y / 0.36) * PI) }
};
// le bas du torse suit le bassin, le haut suit le buste : le dos se plie vraiment
const plie = (x, y) => { const u = max(0, min(1, (y - 0.03) / 0.2)), k = u * u * (3 - 2 * u); return [O.BAS, 1 - k, O.HAUT, k]; };
const surTorse = (F, a, y, e = 0) => { const s = sin(a), c = cos(a); return [s * (F.l(y) + e), y, c * (F.p(y) + e) + F.z(y)]; };
const anneauTorse = (F, y, e, r, coul, o = {}, n = 18, m = 5) => P(cordon(Array.from({ length: 12 }, (_, i) => surTorse(F, i / 12 * 2 * PI, typeof y === 'function' ? y(i / 12 * 2 * PI) : y, e)), r, { n, m, ferme: true }), coul, plie, null, { brillant: 0.3, ...o });
const sangle = (F, pts, larg, coul, e = 0.008, o = {}) => { const g = cordon(pts.map(([a, y]) => surTorse(F, a, y, e)), larg, { n: 12, m: 4, ...o }); return P(g, coul, plie, null, { brillant: 0.25 }); };

export function geoTorse(t, { dope = false, armure = 0, implants = null, civil = false } = {}) {
  const c = C[t], F = TORSES[dope ? 'dope' : t], J = t === 'J', H = F.haut, l = [];
  const peau = J ? '#f2ad7e' : '#e79a72';
  l.push(P(new T.SphereGeometry(1, 8, 6), '#000', plie, ou(0, H * 0.5, 0, 0, 0, 0, [F.l(H * 0.6) * 0.92, H * 0.52, F.p(H * 0.6) * 0.92]), { vu: false }));
  if (dope) {
    // débardeur de la couleur du camp, déchiré aux épaules ; pectoraux, abdominaux et trapèzes énormes
    const muscle = (a, y) => { const f = cos(a), avant = max(0, f), s = abs(sin(a)); return 0.05 * avant ** 0.7 * Math.exp(-(((s - 0.42) / 0.36) ** 2)) * Math.exp(-(((y - 0.33) / 0.075) ** 2)) + (y < 0.25 ? 0.012 * avant * abs(sin(y * 48)) * (s < 0.5 ? 1 : 0) : 0) + 0.03 * max(0, -f) * Math.exp(-(((s - 0.45) / 0.3) ** 2)) * Math.exp(-(((y - 0.34) / 0.09) ** 2)); };
    const sillon = (a, y) => muscle(a, y) - 0.014 * abs(cos(a)) ** 30 * (y > 0.24 && y < 0.42 ? 1 : 0), poly = nb(26);
    l.push(P(nappe((u, v) => { const a = u * 2 * PI, y = v * H; return surTorse(F, a, y, sillon(a, y)); }, poly, nb(12), { poleA: true, poleB: true }), peau, plie, null, { haut: melange(peau, '#ff9a7a', 0.35), brillant: 0.35 }));
    // le débardeur : bas du buste couvert, encolure et emmanchures en dents de scie
    const dent = [0.02, -0.03, 0.012, -0.022, 0.026, -0.012];
    l.push(P(nappe((u, v) => { const i = Math.round(u * poly) % poly, a = u * 2 * PI, s = abs(sin(a)), top = mix(0.325, 0.2, s ** 3) + dent[i % 6] * 1.3, y = mix(0.03, top, v); return surTorse(F, a, y, sillon(a, y) + 0.022); }, poly, nb(7)), c.base, plie, null, { haut: melange(c.base, c.clair, 0.2), brillant: 0.15 }));
    for (const k of [-1, 1]) l.push(P(cordon([[k * 0.62, 0.3], [k * 0.75, 0.37], [k * 1.2, 0.425], [k * 2.2, 0.4], [k * 2.55, 0.3]].map(([a, y]) => surTorse(F, a, y, sillon(a, y) + 0.012)), u => 0.026 + 0.01 * abs(cos(u * PI)), { n: 12, m: 5 }), c.base, plie, null, { brillant: 0.15 })); // bretelles tendues à craquer
    l.push(P(bille(0.1, 9, 6), peau, O.HAUT, ou(0, H - 0.045, -0.03, 0, 0, 0, [2.0, 0.7, 1.05]), { brillant: 0.3 }));
  } else {
    l.push(P(nappe((u, v) => surTorse(F, u * 2 * PI, v * H), nb(16), nb(8), { poleA: true, poleB: true }), civil ? '#f4f0e6' : c.base, plie, null, { haut: civil ? '#ffffff' : melange(c.base, c.clair, 0.12), brillant: 0.12 }));
    l.push(anneauTorse(F, H - 0.012, 0.03, J ? 0.036 : 0.03, civil ? '#e8e2d2' : c.ombre, { brillant: 0.1 }, 14, 4)); // col roulé
  }
  // ceinture : cuir, grosse boucle, poches
  const yc = dope ? 0.075 : 0.085, zb = F.p(yc) + F.z(yc);
  l.push(anneauTorse(F, yc, 0.004, 0.026, J ? '#7a4a2c' : '#4a2a2a', {}, 16, 4), P(pave(J ? 0.082 : 0.1, 0.066, 0.034, 0.3), C.jaune, O.BAS, ou(0, yc, zb + 0.022), { brillant: 0.95 }), P(pave(J ? 0.04 : 0.056, 0.03, 0.036, 0.2), J ? '#7a4a2c' : '#4a2a2a', O.BAS, ou(0, yc, zb + 0.024)));
  if (!dope && !armure && !civil) {
    if (J) { // une bandoulière et sa sacoche, bien visibles aussi de dos
      l.push(sangle(F, [[-1.15, 0.33], [-0.55, 0.29], [0.1, 0.22], [0.75, 0.14], [1.4, 0.1], [2.1, 0.13], [2.75, 0.2], [3.4, 0.27], [4.2, 0.32], [5.13, 0.33]], 0.021, '#a4643a', 0.006, { ferme: false, n: 18 }), P(pave(0.066, 0.056, 0.03, 0.35), '#c98445', O.HAUT, ou(...surTorse(F, 0.1, 0.225, 0.016), -0.1, 0.1, -0.5), { brillant: 0.4 }));
      for (const a of [1.7, -1.7]) l.push(P(pave(0.075, 0.075, 0.05, 0.4), '#8a5230', O.BAS, ou(...surTorse(F, a, yc - 0.012, 0.026), 0, a, 0), { brillant: 0.3 }));
    } else { // des bretelles croisées dans le dos
      for (const k of [-1, 1]) l.push(sangle(F, [[k * 0.42, 0.1], [k * 0.5, 0.22], [k * 0.72, 0.33], [k * 1.3, 0.37], [k * 2.2, 0.345], [k * 2.8, 0.26], [k * 3.25, 0.17], [k * 3.55, 0.1]], 0.02, '#5a1a24', 0.006, { ferme: false, n: 16 }), P(bille(0.02, 6, 4), C.jaune, O.HAUT, ou(...surTorse(F, k * 0.5, 0.215, 0.018)), { brillant: 0.9 }));
    }
  }
  if (civil) l.push(P(feuille([[-0.018, 0], [-0.034, -0.15], [0, -0.19], [0.034, -0.15], [0.018, 0]], 0.02), c.base, plie, ou(0, 0.31, F.p(0.24) + 0.03, 0.12))); // une cravate de la couleur du camp
  if (armure) l.push(geoArmure(t, F, armure, dope));
  // implants du torse, posés par-dessus tout
  const e = armure > 1 ? 0.05 : armure ? 0.036 : 0.012;
  if (implants?.has('coeur')) { const q = surTorse(F, 0.3, dope ? 0.3 : 0.255, e); l.push(P(new T.TorusGeometry(0.04, 0.014, 5, nb(12)), C.acierFonce, O.HAUT, ou(...q, 0, 0.3), { brillant: 0.8 }), P(bille(0.036, 9, 5), '#71efe0', O.HAUT, ou(...q, 0, 0.3, 0, [1, 1, 0.5]), { lueur: 1 })); }
  if (implants?.has('torse')) { const q = surTorse(F, 0, 0.155, e); l.push(P(pave(0.13, 0.085, 0.03, 0.35), C.acier, plie, ou(...q), { brillant: 0.85 }), ...[-1, 0, 1].map(i => P(pave(0.085, 0.009, 0.034, 0.2), '#3b465e', plie, ou(q[0], q[1] + i * 0.022, q[2] + 0.002)))); }
  if (implants?.has('nerfs')) { const y = [0.12, 0.19, 0.26, 0.33].map(v => v * H / 0.37); l.push(P(cordon(y.map(v => surTorse(F, PI, v, e + 0.004)), 0.011, { n: 8, m: 5 }), '#71efe0', plie, null, { lueur: 1 }), ...y.map(v => P(pave(0.06, 0.03, 0.026, 0.3), C.acier, plie, ou(...surTorse(F, PI, v, e)), { brillant: 0.8 })), P(cordon([[1.15, 0.14], [1.0, 0.22], [0.85, 0.3], [0.5, 0.34]].map(([a, v]) => surTorse(F, a, v * H / 0.37, e + 0.002)), 0.008, { n: 8, m: 4 }), '#71efe0', plie, null, { lueur: 1 })); }
  return l;
}
// gilet clair ou grosses plaques d'acier : les pièces suivent l'os PLAQUE pour trembler et sauter quand elles cassent
function geoArmure(t, F, n, dope) {
  const lourde = n > 1, l = [], H = dope ? 0.4 : 0.33, c1 = lourde ? '#6b80a8' : '#eef3f6', c2 = lourde ? '#46587f' : '#5cc0ee', e = lourde ? 0.034 : 0.018, k = dope ? 1.25 : 1;
  // la coque : ouverte sur les côtés pour les bras
  l.push(P(nappe((u, v) => { const a = u * 2 * PI, cote = abs(sin(a)) ** 6, bas = 0.11, haut = mix(H, H - 0.1 * k, cote), y = mix(bas, haut, v), b = sin(min(1, v * 1.02) * PI) ** 0.35; return surTorse(F, a, y, 0.004 + e * b); }, nb(20), 6), (x, y, z) => (abs(x) > F.l(y) * 0.86 ? c2 : c1), plie, null, { brillant: lourde ? 0.75 : 0.4 }));
  if (lourde) {
    for (const s of [0, PI]) l.push(P(nappe((u, v) => { const a = s + mix(-0.95, 0.95, u), y = mix(0.2, H - 0.035, v), b = (sin(u * PI) * sin(v * PI)) ** 0.3; return surTorse(F, a, y, e + 0.002 + 0.022 * b); }, 9, 4, { ferme: false, vers: [0, 0, cos(s)] }), '#8398c0', O.HAUT, null, { brillant: 0.9 }), P(pave(0.13 * k, 0.03, 0.02, 0.3), C.jaune, O.HAUT, ou(...surTorse(F, s, 0.175 * k, e + 0.012), 0, s), { brillant: 0.7 }));
    for (const q of [-1, 1]) l.push(P(nappe((u, v) => { const a = u * 2 * PI, b = v * PI * 0.56; return [sin(a) * sin(b) * 0.1, cos(b) * 0.085, cos(a) * sin(b) * 0.112]; }, nb(12), 4, { poleA: true }), '#8398c0', O.PLAQUE + (q > 0 ? 1 : 0), null, { brillant: 0.85 }), P(new T.TorusGeometry(0.098, 0.014, 5, nb(12)), C.jaune, O.PLAQUE + (q > 0 ? 1 : 0), ou(0, -0.012, 0, PI / 2, 0, 0, [1, 1.12, 1]), { brillant: 0.6 }));
    l.push(anneauTorse(F, H + 0.015, 0.038, 0.03, c2, { brillant: 0.7 }, 14, 5));
  } else {
    for (const q of [-1, 1]) l.push(P(cordon([surTorse(F, q * 0.55, H - 0.03, 0.02), [q * (F.l(H) + 0.02), H + 0.035 * k, 0], surTorse(F, PI - q * 0.55, H - 0.03, 0.02)], 0.026, { n: 7, m: 5, plat: 0.7 }), c2, O.HAUT, null, { brillant: 0.4 }));
    for (const q of [-1, 0, 1]) l.push(P(pave(0.06, 0.055, 0.03, 0.35), c2, plie, ou(...surTorse(F, q * 0.42, 0.155, 0.024), 0, q * 0.42), { brillant: 0.3 }));
    l.push(P(pave(0.13, 0.07, 0.02, 0.3), '#ffffff', O.HAUT, ou(...surTorse(F, PI, 0.24, 0.024), 0, PI), { brillant: 0.6 }));
  }
  return l;
}
// morceaux qui volent quand l'armure casse
export const eclatsArmure = n => (n > 1 ? ['#8398c0', '#6b80a8', C.jaune] : ['#eef3f6', '#5cc0ee', '#ffffff']);

// ---------- bras et gants ----------
export function geoBras(t, i, { dope = false, metal = false } = {}) {
  const c = C[t], b = O.BRAS + i * O.NB, n = O.NB, J = t === 'J', l = [], peau = J ? '#ffc795' : '#f0ab80';
  l.push(P(new T.SphereGeometry(1, 6, 4), '#000', O.MAIN + i, ou(0, 0, 0.02, 0, 0, 0, 0.1), { vu: false }), membre(() => (dope ? 0.09 : 0.042), b, n, '#000', { m: 5, k: 4, vu: false }));
  if (metal) {
    l.push(membre((u, w) => (dope ? 0.075 : 0.036) + 0.012 * (sin(u * 26) > 0.2 ? 1 : 0), b, n, u => C.acier, { m: 8, k: 14, brillant: 0.9 }));
    for (const u of [0.02, 0.5]) l.push(surAnneau(bille(dope ? 0.12 : 0.062, 9, 6), C.acierFonce, b, n, u, null, { brillant: 0.8 }));
    l.push(surAnneau(new T.TorusGeometry(dope ? 0.115 : 0.056, 0.012, 5, nb(10)), '#71efe0', b, n, 0.5, null, { lueur: 1 }));
  } else if (dope) {
    // épaule et biceps énormes, avant-bras de déménageur, veines
    const r = (u, w) => 0.074 + 0.05 * Math.exp(-(((u - 0.06) / 0.15) ** 2)) + (0.05 + 0.028 * sin(w)) * Math.exp(-(((u - 0.33) / 0.13) ** 2)) + 0.05 * Math.exp(-(((u - 0.7) / 0.14) ** 2)) - 0.016 * u;
    l.push(membre(r, b, n, peau, { m: 12, k: 15, brillant: 0.4 }));
    for (const [w, d0, d1] of [[0.9, 0.16, 0.6], [2.1, 0.48, 0.93], [-0.2, 0.55, 0.92]]) l.push(membre(() => 0, b, n, '#c93f35', { m: 4, k: 9, de: d0, a: d1, brillant: 0.3, section: (u, a) => { const q = w + 0.3 * sin(u * 26), R = r(u, q) - 0.001, e = 0.013; return [cos(q) * R + cos(a) * e, sin(q) * R + sin(a) * e]; } }));
    // ce qui reste de la manche : une épaulette en lambeaux
    const m = nb(14);
    l.push(surAnneau(bille(0.122, 10, 6), peau, b, n, 0, null, { brillant: 0.4 }), surAnneau(nappe((u, v) => { const q = Math.round(u * m) % m, w = u * 2 * PI, t = v * (q % 2 ? 2.1 : 1.45); return [cos(w) * sin(t) * 0.146, sin(w) * sin(t) * 0.146, -cos(t) * 0.146]; }, m, 4, { poleA: true }), c.base, b, n, 0, ou(0, 0, 0.012), { brillant: 0.15 }));
  } else {
    // Jerry : manches longues à revers ; Barry : manches retroussées sur des avant-bras costauds
    l.push(J ? membre(u => mix(0.06, 0.045, min(1, u * 1.8)) + 0.006 * sin(u * 30) * (u > 0.3 && u < 0.7 ? 1 : 0), b, n, c.base, { m: 8, k: 8, brillant: 0.1 }) : membre(u => mix(0.082, 0.064, u / 0.42), b, n, c.base, { m: 9, k: 5, a: 0.42, brillant: 0.1 }));
    if (!J) l.push(membre(u => 0.045 + 0.018 * sin(min(1, (u - 0.36) / 0.6) * PI) ** 0.8, b, n, peau, { m: 9, k: 7, de: 0.36, brillant: 0.2 }), membre((u, w) => 0.072 + 0.01 * cos(w), b, n, c.ombre, { m: 9, k: 2, de: 0.36, a: 0.46, brillant: 0.1, section: (u, w, r) => [cos(w) * (r - 0.02 * abs(u - 0.41) / 0.05), sin(w) * (r - 0.02 * abs(u - 0.41) / 0.05)] }));
    l.push(surAnneau(bille(J ? 0.064 : 0.088, 9, 6), c.base, b, n, 0, null, { brillant: 0.12 }));
  }
  l.push(geoGant(t, i, { metal, dope }));
  return l;
}
// gant : doigts vers +z, paume vers le bas, pouce côté corps. Les doigts et le pouce ont leur os pour ouvrir et fermer la main
export const PHALANGE = [0, 0.012, 0.058];
function geoGant(t, i, { metal, dope }) {
  const k = i ? -1 : 1, c = metal ? C.acier : C.gant, o = { brillant: metal ? 0.9 : 0.3, lueur: metal ? 0 : 0.42 }, m = O.MAIN + i, l = [];
  l.push(P(bille(0.082, 10, 7), c, m, ou(0, 0, 0, 0, 0, 0, [1.02, 0.86, 1]), o));
  for (const q of [-1, 0, 1]) l.push(P(pilule(0.031, 0.052, 6, 2).rotateX(PI / 2), c, O.DOIGTS + i, ou(q * 0.049, 0, 0.04 + (q ? 0 : 0.008), 0, q * 0.16, 0), o));
  l.push(P(pilule(0.029, 0.045, 6, 2).rotateX(PI / 2), c, O.POUCE + i, ou(0, 0, 0.032), o));
  l.push(P(new T.TorusGeometry(0.052, 0.024, 5, nb(10)), metal ? C.acierFonce : C[t].fonce, m, ou(0, 0, -0.072), { brillant: 0.15 }));
  if (metal) l.push(P(bille(0.03, 7, 4), '#71efe0', m, ou(0, 0.062, 0, 0, 0, 0, [1, 0.4, 1]), { lueur: 1 }));
  else if (detaille()) for (const q of [-1, 1]) l.push(P(pilule(0.006, 0.05, 4, 1).rotateX(PI / 2), '#e3cfa2', m, ou(q * 0.024, 0.0675, 0.012, 0.12), { lueur: 0.1 })); // coutures du dos
  return l;
}

// ---------- jambes et bottes ----------
export function geoJambe(t, i, { dope = false, metal = false, rapide = false, civil = false } = {}) {
  const c = C[t], b = O.JAMBE + i * O.NJ, n = O.NJ, J = t === 'J', pantalon = civil ? '#5b6a80' : J ? '#1a3f86' : '#7a1f2e', l = [membre(() => 0.06, b, n, '#000', { m: 5, k: 2, vu: false })];
  if (metal) l.push(membre(u => 0.036 + 0.014 * (sin(u * 22) > 0 ? 1 : 0), b, n, C.acier, { m: 8, k: 8, brillant: 0.9 }), surAnneau(bille(0.062, 8, 6), C.acierFonce, b, n, 0.5, null, { brillant: 0.8 }), surAnneau(new T.TorusGeometry(0.058, 0.011, 5, nb(10)), '#71efe0', b, n, 0.5, null, { lueur: 1 }));
  else l.push(membre(u => mix(J ? 0.075 : 0.072, J ? 0.06 : 0.064, u) + 0.008 * sin(u * PI), b, n, pantalon, { m: 8, k: 4, brillant: 0.1 }));
  l.push(P(new T.SphereGeometry(1, 7, 5), '#000', O.PIED + i, ou(0, 0.05, 0.045, 0, 0, 0, [0.088, 0.055, 0.14]), { vu: false }), geoBotte(t, i, rapide, metal));
  return l;
}
function geoBotte(t, i, rapide, metal) {
  const p = O.PIED + i, J = t === 'J', k = i ? 1 : -1;
  const c = metal ? C.acier : rapide ? C.orange : J ? '#8f5a36' : '#5b4a48', tige = metal ? C.acierFonce : rapide ? C.jaune : J ? '#a86f44' : '#6f5c58', semelle = rapide ? '#ffffff' : J ? '#4a3226' : '#2d2628';
  // la chaussure : une goutte ronde à gros bout, sur une semelle épaisse
  const bout = v => 0.088 + 0.018 * v, forme = (a, e) => { const s = sin(a), q = cos(a); return [s * (q > 0 ? 0.096 : 0.074) * e, 0.052 + q * (q > 0 ? 0.155 : 0.09) * e]; };
  const l = [
    P(nappe((u, v) => { const a = u * 2 * PI, w = v * PI / 2, [x, z] = forme(a, cos(w) ** 0.75), h = z > 0.05 ? mix(0.13, 0.112, min(1, (z - 0.05) / 0.15)) : 0.13; return [x, 0.032 + sin(w) * (h - 0.012), z]; }, nb(14), 5, { poleB: true }), c, p, null, { brillant: metal ? 0.9 : 0.45 }),
    P(nappe((u, v) => { const a = u * 2 * PI, e = [0.0, 1.0, 1.1, 1.06, 0.6][Math.round(v * 4)], [x, z] = forme(a, e); return [x, [0, 0, 0.018, 0.042, 0.046][Math.round(v * 4)], z]; }, nb(14), 4, { poleA: true }), semelle, p, null, { brillant: 0.1 }),
    P(new T.CylinderGeometry(0.074, 0.079, 0.075, nb(12), 1, true), tige, p, ou(0, 0.148, -0.012), { brillant: 0.3 }),
    P(new T.TorusGeometry(0.069, 0.017, 5, nb(10)), tige, p, ou(0, 0.186, -0.012, PI / 2), { brillant: 0.3 })
  ];
  if (rapide) { // baskets orange, bande blanche, petites ailes jaunes
    for (const s of [-1, 1]) l.push(P(pave(0.012, 0.03, 0.13, 0.3), '#ffffff', p, ou(s * 0.079, 0.075, 0.05, 0.35, s * 0.1), { brillant: 0.5 }));
    l.push(...[0, 1, 2].map(q => P(new T.ConeGeometry(0.026, 0.13 - q * 0.022, 5).translate(0, 0.055, 0), q % 2 ? C.jaune : '#ffffff', p, ou(k * 0.078, 0.135 - q * 0.022, -0.035, -1.05 - q * 0.22, 0, -k * 0.55, [1, 1, 0.5]), { brillant: 0.5 })));
  } else if (!metal) {
    if (J) l.push(...[0, 1].map(q => P(pilule(0.009, 0.056, 5, 1).rotateZ(PI / 2), '#f3dcb4', p, ou(0, 0.122 + q * 0.026, 0.083 - q * 0.02, 0.5)))); // lacets
    else l.push(P(bille(0.073, 9, 5), '#c9ccd6', p, ou(0, 0.066, 0.137, 0, 0, 0, [1.28, 0.8, 1.0]), { brillant: 0.55 })); // coque d'acier au bout
  } else l.push(P(pilule(0.012, 0.09, 5, 1).rotateZ(PI / 2), '#71efe0', p, ou(0, 0.095, 0.1), { lueur: 1 }));
  return l;
}
