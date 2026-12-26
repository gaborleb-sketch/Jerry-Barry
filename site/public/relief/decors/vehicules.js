// VÉHICULES : des jouets ramassés, gros pneus et grands yeux. L'avant est vers −x, le dessous sur y = 0, un mètre de large au plus.
import { T, C, piece, ou, boule } from '../style.js';
import { bloc, cub, cyl, rond, poser, forme } from './outils.js';

// carrosserie : un profil (vu de côté) épaissi, coins et flancs arrondis, lissée comme du plastique moulé
export function galbe(dessin, large, r = 0.07, n = 5) {
  const s = new T.Shape(); dessin(s);
  let q = s.getPoints(n); if (q[0].distanceTo(q.at(-1)) < 1e-4) q.pop();
  q = q.filter((p, i) => p.distanceTo(q[(i + 1) % q.length]) > 1e-4);
  if (T.ShapeGeometry && q.reduce((a, p, i) => a + p.x * q[(i + 1) % q.length].y - q[(i + 1) % q.length].x * p.y, 0) < 0) q.reverse();
  const m = q.length, nor = q.map((p, i) => { const a = q[(i + m - 1) % m], b = q[(i + 1) % m]; const u = [p.y - a.y, a.x - p.x], v = [b.y - p.y, p.x - b.x], lu = Math.hypot(...u), lv = Math.hypot(...v), x = u[0] / lu + v[0] / lv, y = u[1] / lu + v[1] / lv, l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  const Z = large / 2, A = [[-r, Z, 0, 1], [-r * 0.3, Z - r * 0.3, 0.71, 0.71], [0, Z - r, 1, 0], [0, r - Z, 1, 0], [-r * 0.3, r * 0.3 - Z, 0.71, -0.71], [-r, -Z, 0, -1]], P = [], N = [];
  const v = (i, k) => { const p = q[i], o = nor[i], a = A[k]; P.push(p.x + o[0] * a[0], p.y + o[1] * a[0], a[1]); N.push(o[0] * a[2], o[1] * a[2], a[3]); };
  for (let i = 0; i < m; i++) for (let k = 0; k < A.length - 1; k++) { const j = (i + 1) % m; for (const [x, y] of [[i, k], [i, k + 1], [j, k], [j, k], [i, k + 1], [j, k + 1]]) v(x, y); }
  const fond = new T.ShapeGeometry(new T.Shape(q.map((p, i) => new T.Vector2(p.x - nor[i][0] * r, p.y - nor[i][1] * r)))).toNonIndexed(), a = fond.attributes.position;
  for (const sens of [1, -1]) for (let i = 0; i < a.count; i += 3) for (const j of sens > 0 ? [0, 1, 2] : [0, 2, 1]) { P.push(a.getX(i + j), a.getY(i + j), sens * Z); N.push(0, 0, sens); }
  fond.dispose();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  return g;
}
const PNEU = '#3b3f52', CHROME = '#f3e9d6', VITRE = '#a9dfe8';
const roue = (x, z, r = 0.2, e = 0.17, c = CHROME) => { const s = Math.sign(z); return poser([rond(r, e, PNEU, 0, -e / 2, 0, { n: 16, r: 0.045, brillant: 0.25 }), rond(r * 0.58, 0.03, c, 0, e / 2 - 0.01, 0, { n: 12, r: 0.012, brillant: 0.8 }), rond(r * 0.22, 0.03, '#ffc62e', 0, e / 2 + 0.012, 0, { n: 8, r: 0.01, brillant: 0.8 })], ou(x, r, z, s * Math.PI / 2)); };
const phare = (x, y, z, r = 0.085) => [rond(r + 0.02, 0.05, CHROME, x + 0.01, y - 0.025, z, { rz: Math.PI / 2, n: 14, brillant: 0.7 }), piece(boule(r, 9), '#fff3b8', ou(x - 0.015, y, z, 0, 0, 0, [0.45, 1, 1]), { lueur: 0.75, brillant: 1 })];
const arche = (s, x, r, y) => { s.lineTo(x + r, y); s.absarc(x, y, r, 0, Math.PI, false); };
const retro = (x, y, z, c) => [1, -1].flatMap(s => [cub(0.05, 0.03, 0.1, c, x, y, s * z, { r: 0.012 }), cub(0.05, 0.1, 0.05, c, x, y - 0.01, s * (z + 0.05), { r: 0.02, brillant: 0.6 })]);
const clair = (c, k) => '#' + new T.Color(c).lerp(new T.Color('#ffffff'), k).getHexString(), fonce = (c, k) => '#' + new T.Color(c).lerp(new T.Color('#4a3020'), k).getHexString();

const MODELES = {
  // citadine ronde, coffre et capot courts, galerie avec une valise
  voiture(c) {
    const f = fonce(c, 0.28), l = clair(c, 0.35);
    return [
      piece(galbe(s => { s.moveTo(-0.9, 0.2); s.quadraticCurveTo(-0.93, 0.4, -0.78, 0.43); s.quadraticCurveTo(-0.55, 0.49, -0.42, 0.5); s.lineTo(0.62, 0.5); s.quadraticCurveTo(0.88, 0.48, 0.9, 0.36); s.lineTo(0.9, 0.2); s.quadraticCurveTo(0.89, 0.13, 0.8, 0.13); arche(s, 0.53, 0.235, 0.13); arche(s, -0.54, 0.235, 0.13); s.lineTo(-0.82, 0.13); s.quadraticCurveTo(-0.89, 0.13, -0.9, 0.2); }, 0.84, 0.09), c, null, { brillant: 0.95 }),
      piece(galbe(s => { s.moveTo(-0.47, 0.47); s.quadraticCurveTo(-0.33, 0.74, -0.17, 0.75); s.lineTo(0.36, 0.75); s.quadraticCurveTo(0.56, 0.73, 0.64, 0.47); }, 0.68, 0.07), VITRE, null, { brillant: 1 }),
      cub(0.68, 0.07, 0.64, l, 0.1, 0.725, 0, { r: 0.034, brillant: 0.95 }), ...[1, -1].flatMap(s => [cub(0.06, 0.29, 0.05, c, 0.11, 0.47, s * 0.325, { r: 0.018, brillant: 0.7 }), cub(0.07, 0.31, 0.06, c, 0.5, 0.46, s * 0.3, { r: 0.02, rz: 0.32, brillant: 0.7 }), cub(0.05, 0.32, 0.05, c, -0.33, 0.45, s * 0.3, { r: 0.018, rz: -0.55, brillant: 0.7 })]),
      ...[1, -1].flatMap(s => [cub(1.28, 0.055, 0.035, l, 0, 0.35, s * 0.42, { r: 0.015, brillant: 0.6 }), cub(0.12, 0.03, 0.03, CHROME, 0.02, 0.42, s * 0.425, { r: 0.012, brillant: 1 }), rond(0.105, 0.02, '#fff6e2', 0.12, 0.255, s * 0.425, { rx: Math.PI / 2, n: 16, r: 0.008 })]),
      cub(0.1, 0.1, 0.8, CHROME, -0.9, 0.15, 0, { r: 0.045, brillant: 0.8 }), cub(0.1, 0.1, 0.8, CHROME, 0.9, 0.15, 0, { r: 0.045, brillant: 0.8 }), cub(0.03, 0.09, 0.3, '#59606f', -0.9, 0.28, 0, { r: 0.014 }), ...[1, -1].flatMap(s => phare(-0.87, 0.37, s * 0.27, 0.09)), ...[1, -1].map(s => cub(0.04, 0.09, 0.14, '#ff8a4a', 0.89, 0.34, s * 0.28, { r: 0.018, lueur: 0.35 })), cub(0.015, 0.08, 0.22, '#fff6e2', 0.955, 0.17, 0, { r: 0.006 }),
      ...[-0.06, 0.26].map(x => cub(0.035, 0.05, 0.6, f, x, 0.79, 0, { r: 0.014 })), cub(0.38, 0.13, 0.42, '#b8763f', 0.1, 0.83, 0.02, { r: 0.04, brillant: 0.3, ry: 0.08 }), ...[-0.02, 0.22].map(x => cub(0.045, 0.138, 0.43, '#f7dfae', x, 0.827, 0.02, { r: 0.015, ry: 0.08 })),
      ...retro(-0.33, 0.55, 0.38, c), ...[[-0.54, 0.37], [0.53, 0.37], [-0.54, -0.37], [0.53, -0.37]].flatMap(([x, z]) => roue(x, z, 0.2, 0.16))
    ];
  },
  // camionnette de livraison : cabine ronde, caisse claire avec un colis peint dessus
  camion(c) {
    const f = fonce(c, 0.25), B = '#fbeed2', B2 = '#ecd9b0';
    return [
      cub(2.6, 0.13, 0.62, '#5a5f70', 0.04, 0.17, 0, { r: 0.04 }),
      piece(galbe(s => { s.moveTo(-1.42, 0.24); s.quadraticCurveTo(-1.46, 0.5, -1.36, 0.53); s.lineTo(-1.27, 0.55); s.quadraticCurveTo(-1.17, 0.85, -1.05, 0.88); s.lineTo(-0.63, 0.9); s.quadraticCurveTo(-0.56, 0.89, -0.56, 0.8); s.lineTo(-0.56, 0.16); s.lineTo(-0.68, 0.16); arche(s, -0.95, 0.24, 0.16); s.lineTo(-1.34, 0.16); s.quadraticCurveTo(-1.42, 0.17, -1.42, 0.24); }, 0.84, 0.09), c, null, { brillant: 0.9 }),
      piece(galbe(s => { s.moveTo(-1.275, 0.55); s.quadraticCurveTo(-1.18, 0.82, -1.07, 0.835); s.lineTo(-1.02, 0.835); s.lineTo(-1.1, 0.55); }, 0.7, 0.03), VITRE, ou(-0.028, 0.012, 0), { brillant: 1 }), ...[1, -1].map(s => piece(galbe(p => { p.moveTo(-1.06, 0.56); p.lineTo(-0.98, 0.8); p.lineTo(-0.72, 0.8); p.lineTo(-0.72, 0.56); }, 0.05, 0.02), VITRE, ou(0, 0, s * 0.41), { brillant: 1 })),
      cub(0.34, 0.08, 0.6, clair(c, 0.35), -0.8, 0.88, 0, { r: 0.036, brillant: 0.9 }),
      cub(1.86, 0.72, 0.92, B, 0.46, 0.27, 0, { r: 0.07, brillant: 0.35 }), cub(1.88, 0.13, 0.94, c, 0.46, 0.36, 0, { r: 0.03, brillant: 0.6 }), ...[-0.44, 1.36].map(x => cub(0.07, 0.75, 0.96, B2, x, 0.255, 0, { r: 0.03 })), ...[0.155, 0.76].map(x => cub(0.045, 0.03, 0.88, B2, x, 0.975, 0, { r: 0.012 })),
      // colis peint sur le toit et les flancs
      cub(0.46, 0.022, 0.46, f, 0.46, 0.983, 0, { r: 0.01 }), cub(0.38, 0.03, 0.38, c, 0.46, 0.983, 0, { r: 0.012 }), cub(0.38, 0.034, 0.08, B, 0.46, 0.983, 0, { r: 0.012 }), cub(0.08, 0.036, 0.38, B, 0.46, 0.983, 0, { r: 0.012 }),
      ...[1, -1].flatMap(s => [cub(0.26, 0.26, 0.02, c, 0.46, 0.585, s * 0.462, { r: 0.008 }), cub(0.26, 0.05, 0.026, B, 0.46, 0.69, s * 0.462, { r: 0.008 }), cub(0.05, 0.26, 0.026, B, 0.46, 0.585, s * 0.462, { r: 0.008 })]),
      ...[1, -1].flatMap(s => [cub(0.02, 0.6, 0.4, '#fff8e8', 1.4, 0.32, s * 0.215, { r: 0.008 }), cub(0.03, 0.05, 0.14, '#8d93a5', 1.415, 0.55, s * 0.1, { r: 0.012, brillant: 1 }), cub(0.04, 0.1, 0.1, '#ff8a4a', 1.4, 0.23, s * 0.36, { r: 0.018, lueur: 0.35 })]),
      cub(0.12, 0.12, 0.86, CHROME, -1.42, 0.15, 0, { r: 0.05, brillant: 0.8 }), cub(0.1, 0.09, 0.84, CHROME, 1.4, 0.14, 0, { r: 0.04, brillant: 0.8 }), cub(0.03, 0.11, 0.34, '#59606f', -1.425, 0.32, 0, { r: 0.014 }), ...[1, -1].flatMap(s => phare(-1.4, 0.42, s * 0.3, 0.085)), ...retro(-1.13, 0.6, 0.45, c),
      ...[1, -1].flatMap(s => [cub(0.11, 0.03, 0.03, CHROME, -0.68, 0.47, s * 0.425, { r: 0.012, brillant: 1 }), cub(0.4, 0.05, 0.1, '#5a5f70', -0.3, 0.2, s * 0.36, { r: 0.02 })]), ...[[-0.95, 0.37], [0.92, 0.38], [-0.95, -0.37], [0.92, -0.38]].flatMap(([x, z]) => roue(x, z, 0.21, 0.18))
    ];
  },
  // fourgon de maintenance : un seul volume, échelle et gyrophare sur le toit
  fourgon(c) {
    const l = clair(c, 0.45), f = fonce(c, 0.25);
    return [
      piece(galbe(s => { s.moveTo(-1.4, 0.24); s.quadraticCurveTo(-1.45, 0.47, -1.34, 0.5); s.quadraticCurveTo(-1.18, 0.54, -1.12, 0.6); s.quadraticCurveTo(-0.95, 0.9, -0.78, 0.92); s.lineTo(1.26, 0.94); s.quadraticCurveTo(1.38, 0.93, 1.39, 0.8); s.lineTo(1.4, 0.24); s.quadraticCurveTo(1.39, 0.16, 1.3, 0.16); arche(s, 0.92, 0.24, 0.16); arche(s, -0.93, 0.24, 0.16); s.lineTo(-1.32, 0.16); s.quadraticCurveTo(-1.4, 0.17, -1.4, 0.24); }, 0.88, 0.1), c, null, { brillant: 0.9 }),
      piece(galbe(s => { s.moveTo(-1.16, 0.58); s.quadraticCurveTo(-1, 0.86, -0.85, 0.875); s.lineTo(-0.78, 0.875); s.lineTo(-0.98, 0.58); }, 0.72, 0.03), VITRE, ou(-0.035, 0.02, 0), { brillant: 1 }), ...[1, -1].map(s => piece(galbe(p => { p.moveTo(-0.88, 0.56); p.lineTo(-0.74, 0.82); p.lineTo(-0.42, 0.82); p.lineTo(-0.42, 0.56); }, 0.05, 0.02), VITRE, ou(0, 0, s * 0.43), { brillant: 1 })),
      ...[1, -1].flatMap(s => [cub(1.72, 0.12, 0.03, '#fff3d6', 0.46, 0.4, s * 0.435, { r: 0.012 }), cub(1.72, 0.04, 0.034, '#ffc62e', 0.46, 0.44, s * 0.435, { r: 0.012 }), ...[-0.33, 0.62].map(x => cub(0.022, 0.6, 0.02, f, x, 0.24, s * 0.436, { r: 0.008 })), cub(0.14, 0.035, 0.03, CHROME, -0.16, 0.6, s * 0.44, { r: 0.012, brillant: 1 }),
        // clé plate peinte sur le flanc
        cub(0.3, 0.06, 0.02, '#fff3d6', 0.5, 0.67, s * 0.44, { rz: 0.5, r: 0.008 }), ...[-1, 1].map(k => rond(0.065, 0.02, '#fff3d6', 0.5 + k * 0.145, 0.69 + k * 0.078, s * 0.44, { rx: Math.PI / 2, n: 10, r: 0.008 }))]),
      // galerie, échelle, gyrophare
      ...[-0.45, 0.35, 1.1].map(x => cub(0.05, 0.05, 0.78, '#5a5f70', x, 0.935, 0, { r: 0.018 })), ...[0.08, 0.34].map(z => cub(1.9, 0.055, 0.055, '#ffc62e', 0.34, 0.98, z, { r: 0.02, brillant: 0.5 })), ...[-0.42, -0.1, 0.22, 0.54, 0.86, 1.14].map(x => cub(0.05, 0.045, 0.24, '#ffd968', x, 0.985, 0.21, { r: 0.016, brillant: 0.5 })), cub(0.62, 0.15, 0.3, '#ff9d2e', 0.62, 0.97, -0.2, { r: 0.04, brillant: 0.5 }), cub(0.2, 0.04, 0.05, '#5a5f70', 0.62, 1.11, -0.2, { r: 0.016 }),
      rond(0.1, 0.05, '#5a5f70', -0.62, 0.92, 0, { n: 12 }), piece(boule(0.09, 9), '#ffb52e', ou(-0.62, 0.98, 0, 0, 0, 0, [1, 1, 1]), { brillant: 1, lueur: 0.55 }),
      cub(0.12, 0.12, 0.88, CHROME, -1.41, 0.15, 0, { r: 0.05, brillant: 0.8 }), cub(0.1, 0.09, 0.86, CHROME, 1.41, 0.15, 0, { r: 0.04, brillant: 0.8 }), cub(0.03, 0.1, 0.36, '#59606f', -1.415, 0.3, 0, { r: 0.014 }), ...[1, -1].flatMap(s => phare(-1.38, 0.41, s * 0.31, 0.085)), ...retro(-1.0, 0.6, 0.47, l),
      ...[1, -1].flatMap(s => [cub(0.025, 0.24, 0.3, VITRE, 1.395, 0.6, s * 0.19, { r: 0.012, brillant: 1 }), cub(0.04, 0.12, 0.09, '#ff8a4a', 1.4, 0.36, s * 0.36, { r: 0.018, lueur: 0.35 })]), cub(0.03, 0.6, 0.02, f, 1.4, 0.25, 0, { r: 0.008 }), ...[[-0.93, 0.38], [0.92, 0.38], [-0.93, -0.38], [0.92, -0.38]].flatMap(([x, z]) => roue(x, z, 0.21, 0.17, l))
    ];
  },
  // laboratoire : cuve de verre remplie d'un liquide vert qui brille
  cuve() {
    return [cub(1.76, 0.12, 0.72, '#7f9a98', 0, 0.16, 0, { r: 0.04, brillant: 0.5 }), ...[-0.7, 0.7].flatMap(x => [-0.28, 0.28].flatMap(z => [rond(0.1, 0.08, PNEU, x, 0.06, z - 0.0, { rx: Math.PI / 2, n: 12 }), cub(0.07, 0.1, 0.12, '#c5d6d2', x, 0.12, z, { r: 0.02 })])),
      rond(0.31, 1.24, '#8df0a8', 0, 0.56 - 0.62, 0, { rz: Math.PI / 2, n: 20, r: 0.06, brillant: 1, lueur: 0.3 }).translate(0, 0, 0), ...[-0.62, 0.62].map(x => rond(0.35, 0.13, '#eef4ee', x, 0.56 - 0.065, 0, { rz: Math.PI / 2, n: 20, brillant: 0.6 })), ...[-0.2, 0.2].map(x => rond(0.325, 0.05, '#c5d6d2', x, 0.56 - 0.025, 0, { rz: Math.PI / 2, n: 20, brillant: 0.7 })),
      ...[-0.45, 0.45].map(x => cub(0.12, 0.2, 0.6, '#9fb8b3', x, 0.25, 0, { r: 0.03 })), ...[[-0.35, 0.74, 0.13, 0.05], [0.05, 0.8, 0.08, 0.07], [0.34, 0.76, -0.1, 0.045], [-0.08, 0.72, 0.2, 0.04]].map(([x, y, z, r]) => piece(boule(r, 6), '#e4ffe0', ou(x, y, z), { lueur: 0.6 })), cyl(0.07, 0.07, 0.14, '#ffc62e', 0.0, 0.86, -0.05, { brillant: 0.6 }), rond(0.11, 0.05, '#ff9d2e', 0, 0.98, -0.05, { n: 8, brillant: 0.5 }), cub(0.1, 0.34, 0.06, '#eef4ee', -0.8, 0.3, 0.2, { r: 0.02 }), rond(0.09, 0.03, '#fff6e2', -0.75, 0.66, 0.2, { rx: Math.PI / 2, n: 14 }), cub(0.012, 0.06, 0.035, '#ff6a3a', -0.75, 0.655, 0.225, { r: 0.004, rz: 0.6 })];
  },
  // gare : draisine à bras sur ses rails, lanterne et caisse à outils
  draisine(c) {
    return [...[-0.28, 0.28].map(z => cub(2.9, 0.06, 0.08, '#8b7f7a', 0, 0.02, z, { r: 0.02, brillant: 0.8 })), ...[-1.2, -0.6, 0, 0.6, 1.2].map(x => cub(0.16, 0.035, 0.86, '#a06f3e', x, 0, 0, { r: 0.012 })),
      cub(2.3, 0.1, 0.8, '#c98f4f', 0, 0.3, 0, { r: 0.03 }), ...[-0.9, -0.45, 0, 0.45, 0.9].map((x, i) => cub(0.43, 0.04, 0.84, i % 2 ? '#e0ab69' : '#d59c5a', x, 0.385, 0, { r: 0.014 })), ...[1, -1].map(s => cub(2.4, 0.12, 0.06, c, 0, 0.29, s * 0.41, { r: 0.025, brillant: 0.6 })),
      ...[-0.72, 0.72].flatMap(x => [-0.3, 0.3].flatMap(z => poser([rond(0.18, 0.09, '#5a5f70', 0, -0.045, 0, { n: 16, brillant: 0.6 }), rond(0.08, 0.03, '#ffc62e', 0, 0.04, 0, { n: 10, brillant: 0.7 })], ou(x, 0.23, z, Math.sign(z) * Math.PI / 2)))),
      ...[1, -1].map(s => cub(0.12, 0.42, 0.07, '#4f8f7a', 0, 0.42, s * 0.14, { r: 0.025, rz: 0 })), cub(1.5, 0.08, 0.1, '#ffc62e', 0, 0.8, 0, { r: 0.035, rz: 0.16, brillant: 0.6 }), ...[-1, 1].map(s => cyl(0.045, 0.045, 0.6, '#8a5230', s * 0.73, 0.54 + s * 0.12, 0, { rx: Math.PI / 2 })), rond(0.08, 0.36, '#e8d3a8', 0, 0.62, 0, { rx: Math.PI / 2, n: 12 }),
      cub(0.36, 0.24, 0.5, '#5aa588', 0.88, 0.42, 0, { r: 0.04, brillant: 0.4 }), cub(0.38, 0.05, 0.52, '#f3dcae', 0.88, 0.6, 0, { r: 0.02 }), cyl(0.09, 0.1, 0.05, '#5a5f70', -1.0, 0.42, 0.22), cyl(0.07, 0.07, 0.13, '#ffe08a', -1.0, 0.47, 0.22, { lueur: 0.7 }), rond(0.095, 0.05, '#5a5f70', -1.0, 0.6, 0.22, { n: 12 })];
  }
};
// `nom` : celui des règles ou de la mission ; `w`, `h` : cases occupées
export function vehicule(nom, w, h, peinture) {
  const long = Math.max(w, h) > 2, m = /cuve/i.test(nom) ? 'cuve' : /draisine/i.test(nom) ? 'draisine' : long ? (/fourgon/i.test(nom) ? 'fourgon' : 'camion') : 'voiture', c = peinture[m] || peinture.camion;
  const g = forme(`veh${m}${c}${h > w}`, () => { const l = MODELES[m](c).flat(9).filter(Boolean); return h > w ? poser(l, ou(0, 0, 0, 0, -Math.PI / 2)) : l; });
  return { g, eclats: m === 'cuve' ? ['#8df0a8', '#eef4ee', '#7f9a98'] : [c, C.creme, PNEU, '#8d93a5'], long: Math.max(w, h) };
}
