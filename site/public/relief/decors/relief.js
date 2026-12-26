// TERRAIN : trous profonds, boue brillante, buttes et escaliers. Tout est fixe : ces pièces rejoignent le dessin commun du plateau.
import { T, piece, ou, doux, borne } from '../style.js';
import { bloc, cub, hasard, lire } from './outils.js';

export const HAUT_BUTTE = 0.42, FOND = 1.45;
const COTES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const faces = (P, K, nor) => { const g = new T.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('matiere', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; };
const rvb = c => new T.Color(c).toArray();

// parois en couches qui s'assombrissent, cailloux pris dans la terre ; deux trous voisins n'en font qu'un
export function trous(c, t) {
  if (!c.trous?.size) return [];
  const T0 = c.cle === 'perso', couches = [[0, T0 ? '#d8a468' : '#f3dcae'], [-0.09, T0 ? '#b27e45' : '#cf9a58'], [-0.1, T0 ? '#8f6136' : '#a86f3f'], [-0.42, T0 ? '#744b2c' : '#8a5636'], [-0.44, '#74462f'], [-0.85, '#54324a'], [-FOND, '#2a2042']], P = [], K = [], l = [];
  const quad = (a, b, d, e, ca, cb) => { for (const [p, q] of [[a, ca], [b, ca], [d, cb], [a, ca], [d, cb], [e, cb]]) { P.push(...p); K.push(...q); } };
  for (const k of c.trous) {
    const [x, y] = lire(k), n = i => hasard(x, y, i);
    quad([x, -FOND, y + 1], [x + 1, -FOND, y + 1], [x + 1, -FOND, y], [x, -FOND, y], rvb('#241b3a'), rvb('#2d2348'));
    for (const [dx, dy] of COTES) {
      if (c.trous.has(x + dx + ',' + (y + dy))) continue;
      const m = [x + 0.5 + dx / 2, y + 0.5 + dy / 2], u = [dy, -dx], a = [m[0] - u[0] / 2, m[1] - u[1] / 2], b = [m[0] + u[0] / 2, m[1] + u[1] / 2];
      for (let i = 0; i < couches.length - 1; i++) { const [h1, c1] = couches[i], [h2, c2] = couches[i + 1], r = i > 1 ? 0.05 : 0; quad([a[0] + dx * r, h2, a[1] + dy * r], [b[0] + dx * r, h2, b[1] + dy * r], [b[0] + dx * r, h1, b[1] + dy * r], [a[0] + dx * r, h1, a[1] + dy * r], rvb(c2), rvb(c1)); }
      for (let i = 0; i < 3; i++) { const v = (n(i + dx * 3 + dy * 5) - 0.5) * 0.76, h = -0.2 - i * 0.2 - n(i + 7) * 0.1, s = 0.1 + n(i + 11) * 0.09; l.push(piece(bloc(s * 1.3, s, s * 1.3, 0.035, 0.85), ['#d9c3a0', '#b89a78', '#8d6f72'][i], ou(m[0] + u[0] * v + dx * 0.02, h, m[1] + u[1] * v + dy * 0.02, n(i), n(i + 1) * 3, 0))); }
    }
    for (let i = 0; i < 3; i++) l.push(piece(bloc(0.22 + n(i) * 0.14, 0.16, 0.2, 0.05, 0.7), '#46355e', ou(x + 0.2 + n(i + 4) * 0.6, -FOND + 0.06, y + 0.2 + n(i + 5) * 0.6, 0, n(i) * 6)));
  }
  return [faces(P, K), ...l];
}
// boue : une cuvette lisse aux bords mangés, ridée pour accrocher la lumière
export function boues(c) {
  if (!c.boues?.size) return [];
  const B = c.boues, n = B.size > 60 ? 4 : B.size > 20 ? 7 : 11, sec = new T.Color('#cfa468'), mou = new T.Color('#7d4e2b'), creux = new T.Color('#6a3f22'), q = new T.Color();
  // distance au bord sec le plus proche (0 au bord, 1 au milieu)
  const large = (x, z) => { const i = Math.floor(x - 1e-6), j = Math.floor(z - 1e-6); let d = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (!B.has(i + a + ',' + (j + b))) { const dx = Math.max(i + a - x, 0, x - i - a - 1), dz = Math.max(j + b - z, 0, z - j - b - 1); d = Math.min(d, Math.hypot(dx, dz)); } return borne((d - 0.03 - 0.05 * Math.sin(x * 9 + z * 5) * Math.sin(z * 11)) / 0.16); };
  const haut = (x, z) => { const k = large(x, z); return -0.075 * doux(k) + 0.028 * Math.sin(Math.PI * borne(k * 1.4)) + k * (0.012 * Math.sin(x * 11 + z * 4) + 0.012 * Math.sin(z * 13 - x * 5)); };
  const P = [], N = [], K = [], M = [], l = [];
  const v = (x, z) => { const e = 0.012, h = haut(x, z), nx = (haut(x - e, z) - haut(x + e, z)) / (2 * e), nz = (haut(x, z - e) - haut(x, z + e)) / (2 * e), r = Math.hypot(nx, 1, nz), k = large(x, z); P.push(x, h, z); N.push(nx / r, 1 / r, nz / r); q.copy(sec).lerp(mou, doux(k * 1.7)).lerp(creux, k > 0.95 ? 0.5 + 0.5 * Math.sin(x * 7 + z * 9) * 0.6 : 0); K.push(q.r, q.g, q.b); M.push(borne(k * 1.4), 0); };
  for (const k of B) {
    const [x, y] = lire(k);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = x + i / n, b = x + (i + 1) / n, d = y + j / n, e = y + (j + 1) / n; v(a, e); v(b, e); v(b, d); v(a, e); v(b, d); v(a, d); }
    for (let i = 0; i < 3; i++) { const r = 0.05 + hasard(x, y, i) * 0.05; l.push(piece(new T.SphereGeometry(r, 9, 6), '#9a6538', ou(x + 0.25 + hasard(x, y, i + 3) * 0.5, -0.065, y + 0.25 + hasard(x, y, i + 6) * 0.5, 0, 0, 0, [1, 0.55, 1]), { brillant: 1 })); }
  }
  const g = new T.BufferGeometry();
  for (const [nom, a, k] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['matiere', M, 2]]) g.setAttribute(nom, new T.Float32BufferAttribute(a, k));
  return [g, ...l];
}
// butte : dessus en cases, flancs de pierre, herbe qui déborde ; en carton chez les joueurs
export function buttes(c) {
  const H = c.hauteurs; if (!H?.size) return [];
  const carton = c.cle === 'perso', l = [], P = [], K = [], h = HAUT_BUTTE, vert = carton ? ['#a9d18a', '#98c67a'] : ['#93cf62', '#82c152'], flanc = carton ? ['#d8a468', '#c08d52'] : ['#c7a877', '#a98455'];
  for (const k of H) {
    const [x, y] = lire(k), n = i => hasard(x, y, i), a = rvb(vert[(x + y) & 1]), e = 0.018, joint = rvb('#6fae45');
    const quad = (x1, z1, x2, z2, yy, col) => { for (const [u, w] of [[x1, z2], [x2, z2], [x2, z1], [x1, z2], [x2, z1], [x1, z1]]) { P.push(u, yy, w); K.push(...col); } };
    quad(x, y, x + 1, y + 1, h - 0.008, joint); quad(x + e, y + e, x + 1 - e, y + 1 - e, h, a);
    for (const [dx, dy] of COTES) {
      if (H.has(x + dx + ',' + (y + dy))) continue;
      const marche = c.escaliers?.has(x + dx + ',' + (y + dy)), m = [x + 0.5 + dx * 0.45, y + 0.5 + dy * 0.45], long = (a, b) => (dx ? [b, a] : [a, b]);
      const [L, D] = long(1, 0.1); l.push(cub(L, h - 0.05, D, flanc[1], m[0], 0, m[1], { r: 0.02, haut: flanc[0] }));
      if (marche) continue;
      if (carton) for (const hh of [0.09, 0.2, 0.31]) { const [a2, b2] = long(1, 0.13); l.push(cub(a2, 0.03, b2, hh > 0.15 && hh < 0.25 ? '#8f6136' : '#ecc48e', m[0], hh, m[1], { r: 0.012 })); }
      else for (let i = 0; i < 3; i++) { const v = (i - 1) * 0.32 + (n(i + dx + 3) - 0.5) * 0.08, [a2, b2] = long(0.27 + n(i + 2) * 0.07, 0.13); l.push(piece(bloc(a2, 0.15 + n(i + dy + 5) * 0.09, b2, 0.05, 0.92), ['#d9cbb0', '#c4b496', '#e4d8c0'][(i + (n(8) * 3 | 0)) % 3], ou(m[0] + (dx ? dx * 0.03 : v), 0.1 + (i % 2) * 0.05, m[1] + (dx ? v : dy * 0.03)))); }
      const F = carton ? 5 : 4; for (let i = 0; i < F; i++) { const v = (i + 0.5) / F - 0.5, r = 0.115 + n(i + dx * 2 + dy) * 0.035; l.push(carton ? cub(...(dx ? [0.05, 0.1, 0.17] : [0.17, 0.1, 0.05]), vert[i & 1], m[0] + (dx ? dx * 0.055 : v), h - 0.1, m[1] + (dx ? v : dy * 0.055), { r: 0.02 }) : piece(new T.IcosahedronGeometry(r, 1), vert[(i + 1) & 1], ou(m[0] + (dx ? dx * 0.015 : v), h - 0.068, m[1] + (dx ? v : dy * 0.015), 0, i, 0, [1.15, 0.52, 1.15]), { brillant: 0.05 })); }
      if (!carton && n(dx + 2 * dy + 9) > 0.45) for (let i = 0; i < 5; i++) { const w = i * 1.257, u = [m[0] - dx * 0.06 + (dx ? 0 : 0.3 * (n(4) - 0.5)), m[1] - dy * 0.06 + (dx ? 0.3 * (n(4) - 0.5) : 0)]; l.push(piece(new T.IcosahedronGeometry(0.03, 0), i ? '#fff6dd' : '#ffc93d', ou(u[0] + (i ? Math.cos(w) * 0.04 : 0), h + 0.012, u[1] + (i ? Math.sin(w) * 0.04 : 0)))); }
    }
  }
  return [faces(P, K), ...l];
}
// vers où monte l'escalier de cette case
export const pente = (c, x, y) => COTES.find(([dx, dy]) => c.hauteurs?.has(x + dx + ',' + (y + dy))) || [0, -1];
// trois marches larges : on se tient au milieu, à mi-hauteur
export function escaliers(c) {
  const l = [], carton = c.cle === 'perso', col = carton ? ['#e4b782', '#d8a468', '#c08d52'] : ['#f0e4ca', '#ddceb0', '#bfae8f'];
  for (const k of c.escaliers || []) {
    const [x, y] = lire(k), [dx, dy] = pente(c, x, y), q = [];
    for (const [d, p, h] of [[-0.35, 0.3, 0.11], [0, 0.44, 0.21], [0.35, 0.3, 0.32]]) q.push(cub(0.84, h, p, col[1], 0, 0, -d, { r: 0.022, haut: col[0] }), cub(0.84, 0.03, 0.05, '#fff8e6', 0, h - 0.028, -d + p / 2 - 0.02, { r: 0.012 }));
    for (const s of [-1, 1]) for (const [d, h] of [[-0.37, 0.17], [-0.06, 0.28], [0.25, 0.39]]) q.push(cub(0.12, h, 0.3, col[2], s * 0.43, 0, -d, { r: 0.03, haut: col[1] }));
    const m = ou(x + 0.5, 0, y + 0.5, 0, Math.atan2(-dx, -dy)); l.push(...q.map(g => g.applyMatrix4(m)));
  }
  return l;
}
