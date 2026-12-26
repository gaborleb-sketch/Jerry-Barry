// TÊTES : forme de la cagoule, visage, yeux, bouche, bandana de Jerry, crête de Barry, et tout le visage des agents de
// l'histoire (coupe, moustache, barbe, lunettes, marque, implants). Repère : centre de la tête, le visage regarde vers +z.
import { T, C, ou, P, O, nb, nappe, cordon, bille, pilule, pave, feuille, retourner } from './os.js';

const PI = Math.PI, { cos, sin, sqrt, abs, max, min, sign } = Math, mix = (a, b, t) => a + (b - a) * t;
const melange = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();

export const FORMES = {
  J: { R: [0.292, 0.3, 0.287], large: y => 1 + 0.16 * y, avant: () => 0, face: { y: -0.01, z: 0.032, R: [0.255, 0.265, 0.262] }, peau: '#ffd3a6',
    ouvre: [[0, 0.168], [0.095, 0.2], [0.178, 0.165], [0.212, 0.06], [0.196, -0.06], [0.15, -0.16], [0.07, -0.205], [0, -0.212]],
    oeil: { x: 0.095, y: 0.062, z: 0.226, R: [0.101, 0.13, 0.1], pupille: 0.46 }, nez: { p: [0, -0.052, 0.31], r: 0.043, s: [1, 0.92, 1], c: '#ff9f78' },
    bouche: { y: -0.13, l: 0.078 }, sourcil: { x: 0.1, y: 0.222, l: 0.066, r: 0.027, c: '#0b2350' }, paupiere: '#1c61c4' },
  B: { R: [0.316, 0.262, 0.3], large: y => 1 - 0.42 * y, avant: y => 0.3 * max(0, -y - 0.05), face: { y: -0.02, z: 0.04, R: [0.29, 0.235, 0.268] }, peau: '#f7c092',
    ouvre: [[0, 0.112], [0.1, 0.142], [0.196, 0.12], [0.25, 0.035], [0.262, -0.06], [0.225, -0.145], [0.12, -0.185], [0, -0.19]],
    oeil: { x: 0.098, y: 0.048, z: 0.236, R: [0.104, 0.104, 0.096], pupille: 0.4 }, nez: { p: [0, -0.042, 0.33], r: 0.05, s: [1.35, 0.95, 1], c: '#ef8a68' },
    bouche: { y: -0.122, l: 0.108 }, sourcil: { x: 0.106, y: 0.168, l: 0.078, r: 0.032, c: '#54101c' }, paupiere: '#c22a30' }
};
for (const f of Object.values(FORMES)) {
  const [X, Y, Z] = f.R, g = f.face;
  // point de la cagoule dans la direction d ; k = agrandissement (cheveux, bandeau)
  f.point = (dx, dy, dz, k = 1) => { const r = k / sqrt((dx / X) ** 2 + (dy / Y) ** 2 + (dz / Z) ** 2), y = dy * r, z = dz * r; return [dx * r * f.large(y), y, z + f.avant(y) * max(0, z / Z)]; };
  f.zCagoule = (x, y) => { const z = Z * sqrt(max(0, 1 - (x / f.large(y) / X) ** 2 - (y / Y) ** 2)); return z + f.avant(y) * z / Z; };
  f.zFace = (x, y) => { const z = sqrt(max(0, 1 - (x / g.R[0]) ** 2 - ((y - g.y) / g.R[1]) ** 2)); return g.z + g.R[2] * z + f.avant(y) * 0.8 * z; };
  f.zOeil = (x, y) => { const o = f.oeil, q = 1 - ((abs(x) - o.x) / o.R[0]) ** 2 - ((y - o.y) / o.R[1]) ** 2; return q > 0 ? o.z + o.R[2] * sqrt(q) : 0; };
  f.zDevant = (x, y) => max(f.zFace(x, y), f.zOeil(x, y), y > f.ouvre[1][1] - 0.02 ? f.zCagoule(x, y) + 0.015 : 0);
}
// contour fermé et lissé de l'ouverture : n points [x, y]
function contour(f, n) {
  const d = f.ouvre, l = [...d, ...d.slice(1, -1).reverse().map(([x, y]) => [-x, y])], c = new T.CatmullRomCurve3(l.map(([x, y]) => new T.Vector3(x, y, 0)), true);
  return Array.from({ length: n }, (_, i) => { const p = c.getPointAt(i / n); return [p.x, p.y]; });
}

const teteOs = O.TETE;
function cagoule(t, col, { haut, tissu = 0.2 } = {}) {
  const f = FORMES[t], n = nb(24), k = contour(f, n), [X, Y, Z] = f.R;
  // de l'ouverture jusqu'à l'arrière du crâne
  const dirs = k.map(([x, y]) => new T.Vector3(x / f.large(y), y, Z * sqrt(max(0, 1 - (x / f.large(y) / X) ** 2 - (y / Y) ** 2))).normalize()), fond = new T.Vector3(0, 0.12, -1).normalize(), q = new T.Vector3();
  const coque = nappe((u, v) => { const a = dirs[Math.round(u * n) % n], w = a.angleTo(fond), s = sin(w); q.copy(a).multiplyScalar(sin((1 - v) * w) / s).addScaledVector(fond, sin(v * w) / s); return f.point(q.x, q.y, q.z); }, n, nb(8), { poleB: true });
  const visage = nappe((u, v) => { const [x, y] = k[Math.round(u * n) % n], a = x * (1 - v), b = mix(y, f.face.y, v); return [a, b, f.zFace(a, b)]; }, n, nb(3), { poleB: true, vers: [0, 0, 1] });
  const bord = cordon(k.filter((_, i) => i % 2 === 0).map(([x, y]) => [x, y, f.zCagoule(x, y) + 0.004]), 0.021, { n: 24, m: 4, ferme: true });
  const barbeNaissante = t === 'B' ? (x, y) => melange(f.peau, '#b98a78', max(0, min(1, (-y - 0.075) * 14))) : f.peau;
  return [
    P(coque, col.base, teteOs, null, { haut: haut || melange(col.base, col.clair, 0.35), brillant: tissu }),
    P(visage, barbeNaissante, teteOs, null, { brillant: 0.12, lueur: 0.1 }),
    P(bord, col.ombre, teteOs, null, { brillant: 0.1 })
  ];
}
// yeux, paupières, sourcils, nez, bouche : tout ce qui bouge a son os
function visage(t, { sourcil = null, oeil = {}, mono = false, poil = null, robot = false } = {}) {
  const f = FORMES[t], o = f.oeil, l = [], s = f.sourcil, b = f.bouche, peauSombre = melange(f.peau, '#c9774f', 0.45);
  for (const i of [0, 1]) {
    const k = i ? 1 : -1, metal = robot && i;
    // blanc de l'œil : l'avant seulement
    l.push(P(new T.SphereGeometry(1, nb(12), nb(5), 0, 2 * PI, 0, PI * 0.56), metal ? '#5b6a80' : '#ffffff', teteOs, ou(k * o.x, o.y, o.z, PI / 2, 0, 0, [o.R[0], o.R[2], o.R[1]]), { brillant: 0.8, lueur: metal ? 0 : 0.34 }));
    const cap = (a, e, n = 11) => new T.SphereGeometry(1 + e, nb(n), nb(2, 2), 0, 2 * PI, 0, a).rotateX(PI / 2);
    // pupille posée sur une boule de rayon 1 : elle glisse sans jamais s'enfoncer
    if (metal) l.push(P(cap(0.42, 0.09), '#ff4a3d', O.PUPILLE + i, null, { lueur: 0.9 }), P(new T.TorusGeometry(1, 0.17, 5, nb(14)), C.acier, teteOs, ou(k * o.x, o.y, o.z + 0.035, 0, 0, 0, [o.R[0], o.R[1], 0.12]), { brillant: 0.8 }));
    else l.push(P(cap(oeil.pupille || o.pupille, 0.03), oeil.iris || (t === 'J' ? '#2f6fe0' : '#8a4a26'), O.PUPILLE + i, null, { brillant: 0.9, lueur: 0.22 }), P(cap((oeil.pupille || o.pupille) * 0.72, 0.05), '#0b0d18', O.PUPILLE + i, null, { brillant: 0.9, lueur: 0.22 }));
    l.push(P(cap(0.15, 0.07, 7), '#ffffff', O.PUPILLE + i, ou(0, 0, 0, -0.24, -0.22), { lueur: 0.8 }));
    // paupières : deux demi-coques qui tournent autour de l'œil
    const coque = new T.SphereGeometry(1.13, nb(12), nb(4), 0, 2 * PI, 0, PI / 2);
    l.push(P(coque, poil ? peauSombre : f.paupiere, O.HAUTL + i, null, { brillant: 0.12 }), P(new T.SphereGeometry(1.11, nb(12), nb(3), 0, 2 * PI, 0, PI * 0.42), poil ? melange(f.peau, '#c9774f', 0.2) : melange(f.peau, '#e08a5c', 0.3), O.BASL + i, ou(0, 0, 0, PI), { brillant: 0.12 }));
    l.push(P(new T.TorusGeometry(1.12, 0.05, 3, nb(10), PI).rotateX(PI / 2), poil ? '#5a2f22' : melange(f.paupiere, '#101830', 0.62), O.HAUTL + i)); // le bord des cils : un œil fermé reste lisible
    // sourcil : un boudin tendu entre deux os
    const r = s.r * ({ epais: 1.5, normaux: 0.95, fronces: 1.1, hauts: 0.8, mono: 1.2 }[sourcil] || 1), a = O.SOURCIL + i * 2, g = pilule(1, 2, 6).rotateZ(PI / 2), n = g.attributes.position;
    for (let j = 0; j < n.count; j++) { const u = (n.getX(j) + 2) / 4, e = r * (t === 'B' ? mix(1.1, 0.85, u) : mix(1.15, 0.6, u)); n.setXYZ(j, k * mix(-s.l, s.l, u) + (u < 0.1 || u > 0.9 ? 0 : 0), n.getY(j) * e + sin(u * PI) * 0.016, n.getZ(j) * e * 0.8); }
    n.needsUpdate = true;
    if (k < 0) retourner(g); else g.computeVertexNormals();
    l.push(P(g, poil || s.c, (x, y, z, x0) => { const u = max(0, min(1, (k * x0 + s.l) / (2 * s.l))); return [a, 1 - u, a + 1, u]; }, null, { brillant: 0.1 }));
    // yeux en croix quand il est assommé (cachés sinon)
    for (const q of [-1, 1]) l.push(P(new T.BoxGeometry(0.036, 0.16, 0.022), C.encre, O.CROIX + i, ou(0, 0, 0, 0, 0, q * 0.8)));
  }
  if (mono) l.push(P(pilule(s.r * 1.15, 0.07, 6).rotateZ(PI / 2), poil || s.c, () => [O.SOURCIL, 0.5, O.SOURCIL + 2, 0.5], null, { brillant: 0.1 }));
  l.push(P(bille(f.nez.r, 9, 7), f.nez.c, teteOs, ou(...f.nez.p, 0, 0, 0, f.nez.s), { brillant: 0.5, lueur: 0.08 }));
  // bouche : la lèvre du haut, celle du bas et les deux coins ont chacun un os ; tout le reste suit
  const coin = (q, v) => { const w = abs(q) ** 2.6, h = (1 + v) / 2, c = O.COIN + (q > 0 ? 1 : 0); return [c, w, O.LEVRE, (1 - w) * h, O.LEVRE + 1, (1 - w) * (1 - h)]; };
  const patch = (x0, x1, v0, v1, z, nx, ny, coul, o2 = {}, epais = 0.009) => { const g = nappe((u, v) => { const q = mix(x0, x1, u), w = mix(v0, v1, v); return [q, w, 0]; }, nx, ny, { ferme: false, vers: [0, 0, 1] }), a = g.attributes.position, os = []; for (let j = 0; j < a.count; j++) { const q = a.getX(j), v = a.getY(j); os.push(coin(q, v)); a.setXYZ(j, q * b.l, v * epais * (1 - q ** 4), z + 0.012 * (1 - v * v) * (1 - q * q)); } g.computeVertexNormals(); let i = 0; const m = P(g, coul, () => os[i++], null, { brillant: 0.1, ...o2 }); return m; };
  l.push(patch(-1, 1, -1, 1, 0.004, nb(10), nb(3), '#4a1022', { lueur: 0.06 }), patch(-0.62, 0.62, -0.94, -0.25, 0.008, nb(6), 2, '#ff7384', { lueur: 0.2 }));
  // dents : du haut de la bouche jusqu'à l'os DENTS (serrées = elles remplissent la bouche)
  const dents = patch(-0.8, 0.8, 1, -1, 0.013, nb(8), 1, '#ffffff', { lueur: 0.3, brillant: 0.5 }, 0.002), dg = dents.g.attributes.position, dos = [];
  for (let j = 0; j < dg.count; j++) { const q = dg.getX(j) / b.l, bas = j >= dg.count / 2, w = abs(q) ** 2.6; dos.push([O.COIN + (q > 0 ? 1 : 0), w, bas ? O.DENTS : O.LEVRE, 1 - w]); }
  { let i = 0; dents.os = () => dos[i++]; }
  l.push(dents);
  if (t === 'B') for (const k of [-1, 1]) l.push(P(pilule(0.0145, 0.016, 6), '#ffffff', O.LEVRE + 1, ou(k * 0.056, 0.014, 0.012, 0, 0, k * 0.14, [1.05, 1.15, 0.7]), { lueur: 0.3, brillant: 0.5 })); // deux crocs du bas
  l.push(P(bille(1, 8, 5), '#ff6478', O.LANGUE, null, { lueur: 0.12, brillant: 0.5 }));
  return l;
}
// une bande qui fait le tour de la tête, à la hauteur donnée par h(angle)
function bande(f, h, larg, k, coul, os = teteOs) {
  return P(nappe((u, v) => { const a = u * 2 * PI, y = h(a) + (v - 0.5) * larg, e = k + 0.045 * sin(v * PI) ** 0.6, r = sqrt(max(0.02, 1 - (y / f.R[1]) ** 2)); return [sin(a) * f.R[0] * r * f.large(y) * e, y, cos(a) * f.R[2] * r * e]; }, nb(22), 4), coul, os, null, { brillant: 0.04 });
}
function bandana(col) { // Jerry : bandeau noué derrière, deux grands pans qui flottent
  const f = FORMES.J, c = '#123674', l = [bande(f, a => mix(0.066, 0.19, (1 + cos(a)) / 2), 0.082, 1.0, (x, y, z) => c)];
  l.push(P(bille(0.05, 8, 6), c, teteOs, ou(0, 0.068, -0.31, 0, 0, 0, [1.25, 0.95, 0.8])));
  for (const i of [0, 1]) {
    const a = O.PAN + i * 2, g = feuille([[-0.03, 0], [-0.055, 0.12], [-0.062, 0.25], [-0.066, 0.36], [0, 0.31], [0.066, 0.36], [0.062, 0.25], [0.055, 0.12], [0.03, 0]], 0.022);
    l.push(P(g, c, (x, y, z, x0, y0) => { const u = max(0, min(1, (y0 - 0.05) / 0.2)); return [a, 1 - u, a + 1, u]; }, null, { brillant: 0.05 }));
  }
  return l;
}
function crete() { // Barry : une grosse crête de tissu, du front à la nuque
  const l = [], n = 5;
  for (let i = 0; i < n; i++) {
    const a = mix(0.62, -1.5, i / (n - 1)), h = [0.095, 0.135, 0.14, 0.115, 0.08][i], q = FORMES.B.point(0, cos(a), sin(a), 0.97), g = new T.ConeGeometry(0.06, 1, nb(8), nb(5), true).translate(0, 0.42, 0), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const y = max(0, p.getY(j) + 0.08), e = sqrt(max(0, sin(min(1, y) * PI * 0.94 + 0.12))) * 1.1; const r = Math.hypot(p.getX(j), p.getZ(j)) || 1, w = Math.atan2(p.getX(j), p.getZ(j)); p.setXYZ(j, r > 0.0001 ? sin(w) * 0.042 * e : 0, y * h * 1.25, cos(w) * 0.078 * e - y * y * 0.05); }
    g.computeVertexNormals();
    l.push(P(g, i % 2 ? '#ffb21c' : C.jaune, (x, y, z, x0, y0) => { const u = min(1, max(0, y0 / 0.15)), b = O.PAN + (i > 2 ? 1 : 0); return [teteOs, 1 - u, b, u]; }, ou(...q, a, 0, 0), { haut: '#ffe27a', brillant: 0.3 }));
  }
  return l;
}

// ---------- agents de l'histoire ----------
// calotte autour du sommet du crâne : k = épaisseur, a = ouverture (radians), penche = vers l'arrière
function calotte(f, k, a, { penche = 0.12, bosse = null, n = 18, m = 5 } = {}) {
  const axe = new T.Vector3(0, cos(penche), -sin(penche)), X = new T.Vector3(1, 0, 0), Zz = new T.Vector3().crossVectors(X, axe), d = new T.Vector3();
  return nappe((u, v) => { const w = u * 2 * PI, aa = v * (typeof a === 'function' ? a(w) : a), e = typeof k === 'function' ? k(w, v) : k; d.copy(axe).multiplyScalar(cos(aa)).addScaledVector(X, sin(aa) * sin(w)).addScaledVector(Zz, sin(aa) * cos(w)); const p = f.point(d.x, d.y, d.z, e); return bosse ? bosse(p, w, v) : p; }, nb(n), nb(m), { poleA: true });
}
const surCrane = (f, a, cote, k = 1) => f.point(sin(cote) * cos(a), sin(a), cos(cote) * cos(a), k); // a = hauteur, cote = tour (0 = devant)

// une mèche : passe par des points [hauteur, tour, décollement] du crâne, grosse au milieu, pointue au bout
const tige = (f, c, pts, r, o = {}) => P(cordon(pts.map(([a, q, k]) => surCrane(f, a, q, k)), u => r * (o.r?.(u) ?? (0.55 + 0.75 * sin(min(1, u * 1.25) * PI * 0.8)) * (1 - u ** 5) + 0.06), { n: o.n || 6, m: o.m || 6, plat: o.plat || 0.6 }), c, o.os || teteOs, null, { brillant: o.brillant ?? 0.35 });
const crane = (f, brillant = 0.4) => P(calotte(f, 1.012, 1.02), f.peau, teteOs, null, { brillant });
const tour = (n, d = 0) => Array.from({ length: n }, (_, i) => d + i / n * 2 * PI);
const CHEVEUX = {
  chauve: f => [crane(f, 0.95)],
  ras: (f, c) => [P(calotte(f, 1.035, w => 1.0 + 0.05 * cos(w * 2)), melange(c, f.peau, 0.16), teteOs, null, { brillant: 0.05 })],
  court: (f, c) => [P(calotte(f, 1.07, 1.02), c, teteOs, null, { brillant: 0.3 }), ...[-0.95, -0.5, -0.05, 0.42, 0.9].map((q, i) => tige(f, c, [[1.35, q * 0.6, 1.08], [1.08, q, 1.17], [0.76 - 0.05 * (i % 2), q + 0.2, 1.2]], 0.056)), ...tour(8, 1.5).filter(q => cos(q) < 0.55).map((q, i) => tige(f, c, [[1.05, q, 1.06], [0.72, q + 0.1, 1.13], [0.42, q + 0.25, 1.17]], 0.058, { n: 4 }))],
  brosse: (f, c) => [P(calotte(f, 1.06, 1.02), melange(c, '#000000', 0.18), teteOs), ...[[1.5, 0, 1.42], ...tour(6, 0.3).map(q => [1.1, q, 1.42]), ...tour(9, 0).map(q => [0.76, q, 1.36])].map(([a, q, k]) => { const A = new T.Vector3(...surCrane(f, a, q, 1.0)), B = new T.Vector3(...surCrane(f, a, q, k)); B.y = mix(B.y, 0.4, 0.5); return P(cordon([A.toArray(), A.clone().lerp(B, 0.5).toArray(), B.toArray()], u => 0.062 * (1 - u) + 0.012, { n: 3, m: 5 }), c, teteOs, null, { brillant: 0.25 }); })],
  raie: (f, c) => [P(calotte(f, 1.06, 1.03), c, teteOs, null, { brillant: 0.6 }), ...[0, 1, 2, 3, 4].map(i => { const q = mix(0.75, 2.5, i / 4), h = [0.78, 1.0, 1.08, 0.98, 0.72][i]; return tige(f, c, [[h, q, 1.07], [1.35, mix(0.1, 2.9, i / 4), 1.17], [0.95, -mix(0.75, 2.3, i / 4), 1.15], [0.42, -mix(0.95, 2.3, i / 4), 1.1]], 0.076, { n: 8, brillant: 0.6 }); }), ...[1.05, 1.7, 2.35].map(q => tige(f, c, [[0.92, q, 1.07], [0.66, q + 0.05, 1.11], [0.36, q + 0.1, 1.08]], 0.07, { n: 4, brillant: 0.6 }))],
  long: (f, c) => [P(calotte(f, 1.07, 1.04), c, teteOs, null, { brillant: 0.5 }), ...[-1, 1].flatMap(k => [tige(f, c, [[1.45, k * 0.3, 1.08], [1.0, k * 0.85, 1.14], [0.45, k * 1.25, 1.12]], 0.075, { brillant: 0.5 })]), ...[-3, -2, -1, 0, 1, 2, 3].map(i => { const q = PI + i * 0.46, l = 0.4 - abs(i) * 0.035; return P(cordon([surCrane(f, 0.95, q, 1.06), surCrane(f, 0.3, q, 1.13), surCrane(f, -0.35, q, 1.12), [surCrane(f, -0.5, q, 1.02)[0] * 1.05, -l, surCrane(f, -0.5, q, 1.02)[2] - 0.03]], u => 0.066 * (1 - u ** 4) + 0.008, { n: 7, m: 6, plat: 0.75 }), i % 2 ? c : melange(c, '#ffffff', 0.05), meche(0.1, -0.4), null, { brillant: 0.45 }); })],
  crete: (f, c) => [crane(f), ...[0.62, 0.22, -0.18, -0.58, -1.0].map((a, i) => P(bille(0.085, 8, 6), c, teteOs, ou(...f.point(0, cos(a), sin(a), 1.05), a - 0.25, 0, 0, [0.7, 1.35 - 0.12 * abs(i - 1), 1]), { haut: melange(c, '#ffffff', 0.12), brillant: 0.2 }))],
  iroquois: (f, c) => [crane(f), ...[0.68, 0.36, 0.04, -0.28, -0.62, -0.98, -1.36].map((a, i) => P(new T.ConeGeometry(0.085, [0.24, 0.32, 0.37, 0.37, 0.33, 0.27, 0.2][i], nb(7), 2).translate(0, 0.08, 0), i % 2 ? c : melange(c, '#ffffff', 0.12), (x, y, z, x0, y0) => { const u = max(0, min(1, y0 / 0.24)); return [teteOs, 1 - u * 0.7, O.MOU, u * 0.7]; }, ou(...f.point(0, cos(a), sin(a), 1), a, 0, 0, [0.5, 1, 1.1]), { brillant: 0.3 }))],
  couronne: (f, c) => [crane(f, 0.95), P(nappe((u, v) => { const a = mix(1.15, 2 * PI - 1.15, u), w = v * 2 * PI, y = 0.12 + 0.09 * cos(w), e = 1.03 + (0.1 + 0.025 * sin(u * 44)) * max(0, sin(w)) * (0.35 + 0.65 * sin(u * PI)), r = sqrt(max(0.02, 1 - (y / f.R[1]) ** 2)); return [sin(a) * f.R[0] * r * f.large(y) * e, y, cos(a) * f.R[2] * r * e]; }, nb(20), 6, { ferme: false, vers: 'axe' }), c, teteOs, null, { brillant: 0.1 })],
  queue: (f, c) => [P(calotte(f, 1.06, 1.04), c, teteOs, null, { brillant: 0.6 }), ...[-0.9, -0.45, 0, 0.45, 0.9].map(q => tige(f, c, [[0.62, q, 1.08], [1.1, q * 1.2, 1.12], [1.2, PI - q * 0.5, 1.12], [0.75, PI - q * 0.2, 1.1]], 0.07, { n: 6, brillant: 0.6 })), P(new T.TorusGeometry(0.036, 0.02, 5, nb(9)), C.jaune, teteOs, ou(...surCrane(f, 0.72, PI, 1.16), -0.75), { brillant: 0.5 }), P(cordon([[0, 0, 0], [0, 0.07, -0.09], [0, 0.0, -0.2], [0, -0.16, -0.24], [0, -0.28, -0.2]], u => 0.026 + 0.055 * sin(min(1, u * 1.15) ** 0.8 * PI) * (1 - u * 0.3), { n: 10, m: 7 }), c, (x, y, z, x0, y0, z0) => { const u = min(1, -z0 / 0.18); return [teteOs, 1 - u, O.MOU, u]; }, ou(...surCrane(f, 0.72, PI, 1.12)), { haut: melange(c, '#ffffff', 0.08), brillant: 0.55 })],
  bol: (f, c) => [P(calotte(f, (w, v) => 1.09 + 0.07 * v * v, w => mix(1.35, 1.12, (1 + cos(w)) / 2), { n: 24, m: 6 }), c, teteOs, null, { brillant: 0.7 }), P(calotte(f, (w, v) => 1.1 - 0.03 * v, w => mix(1.36, 1.13, (1 + cos(w)) / 2), { n: 24, m: 1 }), melange(c, '#000000', 0.4), teteOs)],
  boucles: (f, c) => [P(calotte(f, 1.06, 1.05), melange(c, '#000000', 0.2), teteOs), ...[[1.35, 0], [0.85, 0.5], [0.85, -0.5], [0.8, 1.5], [0.8, -1.5], [0.8, 2.6], [0.8, -2.6], [0.5, 0], [0.42, 1], [0.42, -1], [0.38, 2.05], [0.38, -2.05], [0.4, PI]].map(([a, b], i) => P(bille(0.088 + 0.012 * (i % 3), 8, 6), i % 2 ? c : melange(c, '#ffffff', 0.09), teteOs, ou(...surCrane(f, a, b, 1.07)), { brillant: 0.25 }))],
  banane: (f, c) => [P(calotte(f, 1.06, 1.03), c, teteOs, null, { brillant: 0.7 }), ...[-0.62, -0.3, 0, 0.3, 0.62].map((q, i) => tige(f, c, [[0.6, q, 1.05], [0.72, q * 1.05, 1.4 - abs(q) * 0.25], [1.0, q * 0.95, 1.55 - abs(q) * 0.35], [1.45, q * 0.7, 1.3], [1.2, PI - q, 1.09]], 0.085, { n: 9, m: 7, plat: 0.85, brillant: 0.8, r: u => 0.8 + 0.5 * sin(min(1, u * 1.4) * PI) - 0.5 * u })), ...[-1.35, 1.35].flatMap(q => [tige(f, c, [[0.6, q * 0.85, 1.07], [0.72, q * 1.25, 1.12], [0.55, q * 1.7, 1.09]], 0.07, { n: 4, brillant: 0.7 })])],
  meche: (f, c) => [P(calotte(f, 1.07, 1.04), c, teteOs, null, { brillant: 0.5 }), ...[[1.42, -0.2, 0.34, 0.95, 0.088], [1.2, -0.75, 0.5, 0.42, 0.075], [1.0, -1.15, 0.45, -0.35, 0.066]].map(([a, q, h, q2, r]) => tige(f, c, [[a, q, 1.08], [1.12 - (1.42 - a) * 0.5, mix(q, q2, 0.55), 1.2], [0.86, mix(q, q2, 0.85), 1.22], [h + 0.18, q2, 1.17]], r, { n: 7, brillant: 0.5 })), ...tour(7, 1.7).filter(q => cos(q) < 0.4).map(q => tige(f, c, [[1.0, q, 1.06], [0.66, q + 0.1, 1.12], [0.36, q + 0.2, 1.1]], 0.062, { n: 4 }))]
};
const meche = (y0, y1) => (x, y) => { const u = max(0, min(1, (y0 - y) / (y0 - y1))); return [teteOs, 1 - u * 0.8, O.MOU, u * 0.8]; };

// moustaches : suivent un peu la lèvre du haut
const levre = O.MOUSTACHE, menton = O.MENTON, menton2 = (x, y, z) => { const u = max(0, min(1, (-y - 0.22) / 0.2)); return [O.MENTON, 1 - 0.8 * u, O.MOU, 0.8 * u]; };
const MOUSTACHE = {
  fine: (q, c) => [-1, 1].map(k => P(cordon([q(0.01 * k, 0), q(0.06 * k, 0.008), q(0.12 * k, -0.02)], u => 0.013 * (1.15 - u), { n: 5, m: 5 }), c, levre)),
  epaisse: (q, c) => [-1, 1].map(k => P(cordon([q(0.0, 0.004), q(0.055 * k, 0.004), q(0.125 * k, -0.034)], u => 0.038 * (1.1 - u * u), { n: 6, m: 7, plat: 0.8 }), c, levre, null, { brillant: 0.25 })),
  guidon: (q, c) => [-1, 1].map(k => P(cordon([q(0.0, 0), q(0.06 * k, -0.014), q(0.135 * k, -0.012), q(0.175 * k, 0.045), q(0.15 * k, 0.075)], u => 0.027 * (1.12 - u), { n: 9, m: 6 }), c, levre, null, { brillant: 0.6 })),
  crayon: (q, c) => [-1, 1].map(k => P(cordon([q(0.014 * k, 0.004), q(0.055 * k, 0), q(0.09 * k, -0.012)], 0.0085, { n: 4, m: 4 }), c, levre)),
  morse: (q, c) => [-1, 1].map(k => P(cordon([q(0.012 * k, 0.012), q(0.06 * k, 0), q(0.098 * k, -0.06), q(0.1 * k, -0.135)], u => 0.046 * (1.12 - u * u * 0.85), { n: 8, m: 7, plat: 0.8 }), c, levre, null, { brillant: 0.25 })),
  chevron: (q, c) => [-1, 1].map(k => P(cordon([q(0, 0.012), q(0.05 * k, -0.006), q(0.105 * k, -0.042)], u => 0.03 * (1.05 - u * 0.45), { n: 5, m: 5, plat: 0.7 }), c, levre)),
  brosse: (q, c) => [-2, -1, 0, 1, 2].map(i => P(pilule(0.02, 0.03, 6), c, levre, ou(...q(i * 0.032, -0.006), 0.2, 0, i * 0.08), { brillant: 0.1 })) // large et drue, comme un balai
};
const BARBE = {
  bouc: (f, c) => [P(new T.ConeGeometry(0.052, 0.14, nb(8), nb(3)).rotateX(PI), c, menton2, ou(0, f.bouche.y - 0.12, f.zFace(0, -0.17) + 0.02, -0.18, 0, 0, [1.1, 1, 0.8]), { brillant: 0.2 }), P(bille(0.05, 8, 5), c, menton, ou(0, f.bouche.y - 0.062, f.zFace(0, -0.17) + 0.012, 0, 0, 0, [1.15, 0.7, 0.7]))],
  courte: (f, c) => [barbe(f, c, 0.05, 0.05)],
  longue: (f, c) => [barbe(f, c, 0.06, 0.24)],
  favoris: (f, c) => [-1, 1].map(k => P(cordon([[k * 0.225, 0.08], [k * 0.232, -0.03], [k * 0.19, -0.115]].map(([x, y]) => [x * (f.R[0] / 0.292), y, f.zCagoule(x, y) + 0.012]), u => 0.03 + 0.024 * u - 0.03 * u ** 6, { n: 6, m: 6, plat: 0.7 }), c, teteOs, null, { brillant: 0.15 })),
  collier: (f, c) => [P(cordon(tourMenton(f, 9), 0.03, { n: 16, m: 6 }), c, menton, null, { brillant: 0.15 })],
  troisJours: (f, c) => [P(nappe((u, v) => { const a = mix(-0.95, 0.95, u), y = mix(f.bouche.y + 0.012, f.bouche.y - 0.075, v), x = sin(a) * (f.R[0] * 0.72) * (1 - v * 0.42); return [x, y, max(f.zFace(x, y), 0) + 0.007]; }, 10, 3, { ferme: false, vers: [0, 0, 1] }), melange(f.peau, c, 0.42), menton, null, { brillant: 0 })],
  tresse: (f, c) => [P(bille(0.055, 8, 5), c, menton, ou(0, f.bouche.y - 0.075, f.zFace(0, -0.17) + 0.015, 0, 0, 0, [1.3, 0.8, 0.8])), ...[0, 1, 2].map(i => P(bille(0.046 - i * 0.006, 7, 5), i % 2 ? melange(c, '#ffffff', 0.12) : c, () => [O.MENTON, 0.6 - i * 0.25, O.MOU, 0.4 + i * 0.25], ou(0, f.bouche.y - 0.125 - i * 0.058, f.zFace(0, -0.17) + 0.04, 0, 0, 0, [1.05, 0.9, 0.9]))), P(new T.TorusGeometry(0.026, 0.012, 5, nb(8)), C.jaune, O.MOU, ou(0, f.bouche.y - 0.282, f.zFace(0, -0.17) + 0.04, PI / 2), { brillant: 0.8 })]
};
const tourMenton = (f, n) => Array.from({ length: n }, (_, i) => { const a = mix(-1.95, 1.95, i / (n - 1)), y = -0.035 - 0.19 * cos(a / 1.24), x = sin(a / 1.24) * f.R[0] * 0.79; return [x, y, f.zCagoule(x, y) + 0.012]; });
function barbe(f, c, e, longue) { // une bavette de poils autour de la bouche, qui descend plus ou moins bas
  return P(nappe((u, v) => {
    const a = mix(-1.45, 1.45, u), g = cos(a / 1.45 * PI / 2), haut = mix(0.02, f.bouche.y - 0.014, sqrt(g)), bas = mix(-0.1, -0.215 - longue, g), y = mix(haut, bas, v), x = sin(a) * f.R[0] * mix(0.8, longue > 0.1 ? 0.35 : 0.68, v * g), yy = max(y, -0.21);
    return [x, y, f.zFace(min(abs(x), 0.2) * sign(x), yy) * (abs(x) > 0.19 ? 0.96 : 1) + e * sin(min(1, v * 1.5 + 0.12) * PI / 2) * (0.4 + g * 0.6) + 0.008 * sin(u * 34) * v];
  }, nb(18), nb(5), { ferme: false, vers: [0, 0, 1] }), c, longue > 0.1 ? menton2 : menton, null, { brillant: 0.15 });
}
const rond = (r, e, x, y, z, c, s = [1, 1, 1], o = {}) => P(new T.TorusGeometry(r, e, 5, nb(16)), c, teteOs, ou(x, y, z, 0, 0, 0, s), { brillant: 0.7, ...o });
const LUNETTES = {
  rondes: f => { const o = f.oeil; return [...[-1, 1].map(k => rond(0.098, 0.014, k * 0.106, o.y - 0.004, o.z + o.R[2] - 0.002, '#1c2230')), P(pilule(0.012, 0.02, 5).rotateZ(PI / 2), '#1c2230', teteOs, ou(0, o.y + 0.01, o.z + o.R[2])), ...branches(f, '#1c2230')]; },
  carrees: f => { const o = f.oeil; return [...[-1, 1].map(k => P(new T.TorusGeometry(0.108, 0.02, 5, 4).rotateZ(PI / 4), '#1c2230', teteOs, ou(k * 0.106, o.y - 0.004, o.z + o.R[2] - 0.004, 0, 0, 0, [1.28, 1.08, 1]), { brillant: 0.7 })), P(pilule(0.014, 0.02, 5).rotateZ(PI / 2), '#1c2230', teteOs, ou(0, o.y + 0.02, o.z + o.R[2])), ...branches(f, '#1c2230')]; },
  aviateur: f => { const o = f.oeil; return [...[-1, 1].flatMap(k => [P(feuille([[-0.095, 0.05], [0, 0.07], [0.1, 0.055], [0.1, -0.01], [0.055, -0.082], [-0.02, -0.088], [-0.08, -0.03]].map(([x, y]) => [x * k, y]), 0.02, { courbe: 0.8 }), (x, y) => (y > o.y + 0.02 ? '#46566c' : '#151a26'), teteOs, ou(k * 0.106, o.y - 0.012, o.z + o.R[2] + 0.02), { brillant: 1 }), P(cordon([[-0.1, 0.055], [0.1, 0.06], [0.105, -0.01], [0.055, -0.088], [-0.025, -0.094], [-0.088, -0.03]].map(([x, y]) => [k * (0.106 + x), o.y - 0.012 + y, o.z + o.R[2] + 0.018]), 0.01, { n: 14, m: 4, ferme: true }), '#e9b63f', teteOs, null, { brillant: 1 })]), ...branches(f, '#e9b63f')]; },
  monocle: f => { const o = f.oeil; return [rond(0.108, 0.015, o.x + 0.012, o.y - 0.004, o.z + o.R[2] - 0.004, '#e0b04a', [1, 1, 1], { brillant: 1 }), P(cordon([[0.205, -0.03, 0.25], [0.235, -0.15, 0.24], [0.2, -0.26, 0.2]], 0.007, { n: 6, m: 4 }), '#e0b04a', teteOs, null, { brillant: 1 })]; }
};
const branches = (f, c) => [-1, 1].map(k => P(cordon([[k * 0.205, f.oeil.y + 0.02, f.oeil.z + 0.075], [k * f.R[0] * 1.0, f.oeil.y + 0.025, 0.13], [k * f.R[0] * 1.03, f.oeil.y + 0.01, 0]], 0.011, { n: 4, m: 4 }), c, teteOs, null, { brillant: 0.6 }));
const MARQUE = {
  cicatriceJoue: (f, z) => [trait3(f, [[-0.205, -0.03], [-0.17, -0.065], [-0.135, -0.11]]), trait3(f, [[-0.195, -0.085], [-0.15, -0.05]], 0.007)],
  cicatriceOeil: f => [P(cordon([[f.oeil.x + 0.035, f.oeil.y + f.oeil.R[1] + 0.045], [f.oeil.x + 0.02, f.oeil.y + f.oeil.R[1] - 0.012]].map(([x, y]) => [x, y, f.zDevant(x, y) + 0.02]), 0.012, { n: 3, m: 5 }), '#ffb0a0', teteOs), trait3(f, [[f.oeil.x + 0.03, f.oeil.y - f.oeil.R[1] - 0.005], [f.oeil.x + 0.01, f.oeil.y - f.oeil.R[1] - 0.07]], 0.011)],
  pansement: f => [P(pave(0.105, 0.042, 0.016, 0.3), '#f5dcae', teteOs, ou(-0.155, -0.072, f.zFace(-0.155, -0.072) + 0.005, 0, -0.62, 0.42), { brillant: 0.1, lueur: 0.15 }), P(pave(0.036, 0.034, 0.02, 0.2), '#e2b983', teteOs, ou(-0.155, -0.072, f.zFace(-0.155, -0.072) + 0.007, 0, -0.62, 0.42))],
  grain: f => [P(bille(0.014, 7, 5), '#4a2a1c', teteOs, ou(0.115, f.bouche.y + 0.03, f.zFace(0.115, f.bouche.y + 0.03) + 0.004))],
  rougeur: f => [-1, 1].map(k => P(bille(0.05, 10, 5), '#ff9a90', teteOs, ou(k * 0.15, -0.062, f.zFace(0.15, -0.062) - 0.006, 0, k * 0.6, 0, [1.05, 0.72, 0.35]), { brillant: 0.05, lueur: 0.15 })),
  dentOr: f => [P(pave(0.034, 0.032, 0.014, 0.3), '#ffc53d', () => [O.LEVRE, 0.6, O.DENTS, 0.4], ou(0.03, -0.004, 0.022), { brillant: 1, lueur: 0.3 })]
};
const trait3 = (f, l, r = 0.0095) => P(cordon(l.map(([x, y]) => [x, y, f.zFace(x, y) + 0.004]), r, { n: 5, m: 5 }), '#ffb0a0', teteOs, null, { brillant: 0.1, lueur: 0.1 });
const cernes = f => [-1, 1].map(k => P(cordon([-0.075, -0.03, 0.025, 0.075].map(x => { const X = k * f.oeil.x + x, y = f.oeil.y - f.oeil.R[1] * (1.12 - (x / 0.105) ** 2 * 0.45); return [X, y, f.zFace(X, y) + 0.006]; }), u => 0.016 * (0.5 + sin(u * PI)), { n: 6, m: 5, plat: 0.6 }), '#a9738c', teteOs));
const plaqueCrane = f => { const p = surCrane(f, 0.78, -1.05, 1.03), q = surCrane(f, 0.5, -0.95, 1.08); return [P(pave(0.17, 0.05, 0.15, 0.4), C.acier, teteOs, ou(p[0], p[1], p[2], 0.42, -0.3, 0.62), { brillant: 0.85 }), P(bille(0.03, 8, 5), '#71efe0', teteOs, ou(q[0] - 0.008, q[1] + 0.02, q[2]), { lueur: 1 }), P(cordon([p, surCrane(f, 0.3, -1.5, 1.05), surCrane(f, -0.1, -1.75, 1.05)], 0.014, { n: 6, m: 5 }), '#5b6a80', teteOs, null, { brillant: 0.7 })]; };

// réglages de repos tirés du visage choisi : ils s'ajoutent à toutes les mimiques
export const TRAITS = {
  yeux: { points: { yt: -0.12 }, plisses: { pa: 0.3, pb: 0.3 }, ronds: { yt: -0.1, sy: 0.1 }, cernes: { pa: 0.16 }, clin: { pd: -0.85 } },
  bouche: { neutre: {}, sourire: { bc: 0.55, bl: 0.12 }, rictus: { bc: 0.22, ba: 0.6 }, moue: { bc: -0.55, bl: -0.1 }, serre: { bd: 0.9, bo: 0.24, bl: 0.05 } },
  sourcils: { normaux: {}, epais: {}, fronces: { so: 0.32 }, hauts: { sy: 0.55, so: -0.12 }, mono: { so: 0.08 } }
};
export function geoTete(t, look = null, implants = null, dope = false) {
  const col = C[t], f = FORMES[t];
  const ombre = P(new T.SphereGeometry(1, 9, 7), '#000', teteOs, ou(0, 0, 0, 0, 0, 0, f.R.map(r => r * 0.97)), { vu: false });
  if (!look) return [ombre, cagoule(t, col), visage(t, { robot: implants?.has('yeux') }), t === 'J' ? bandana(col) : crete(), implants?.has('cerveau') ? plaqueCrane(f) : null];
  const c = look.poil || '#5a3820', y = look.yeux;
  const l = [ombre, cagoule(t, col), visage(t, { poil: c, sourcil: look.sourcils, mono: look.sourcils === 'mono', robot: implants?.has('yeux'), oeil: y === 'points' ? { pupille: 0.66, iris: '#10131f' } : y === 'ronds' ? { pupille: 0.36 } : {} })];
  l.push((CHEVEUX[look.cheveux] || CHEVEUX.court)(f, c));
  // le bandana reste à Jerry ; Barry garde un ourlet rouge à la place de la crête
  if (t === 'J') l.push(bandana(col)); else l.push(bande(f, a => mix(0.1, 0.17, (1 + cos(a)) / 2), 0.055, 1.0, () => col.ombre));
  const q = (x, dy) => { const y0 = f.bouche.y + 0.038 + dy, X = x * (t === 'B' ? 1.15 : 1); return [X, y0, max(f.zFace(X, y0), abs(X) < 0.05 ? 0 : 0) + 0.022]; };
  l.push(MOUSTACHE[look.moustache]?.(q, c), BARBE[look.barbe]?.(f, c), LUNETTES[look.lunettes]?.(f), MARQUE[look.marque]?.(f), y === 'cernes' ? cernes(f) : null, implants?.has('cerveau') ? plaqueCrane(f) : null);
  return l;
}
export const reposVisage = look => { const r = {}; if (look) for (const k of ['yeux', 'bouche', 'sourcils']) for (const [n, v] of Object.entries(TRAITS[k][look[k]] || {})) r[n] = (r[n] || 0) + v; return r; };
export { melange };
