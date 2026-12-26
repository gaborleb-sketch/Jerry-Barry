// OUTILS DU DÉCOR : pièces légères, formes gardées en mémoire, pièces fondues en un seul dessin, ombres de contact, éclats.
import { T, M, piece, fondre, maille, ou, rouleau, tour, borne } from '../style.js';

const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
export const lire = k => k.split(',').map(Number);
// bloc aux arêtes adoucies en 44 triangles : les normales font croire à un arrondi. `pince` : le dessus est plus étroit
export function bloc(l, h, p, r = 0.035, pince = 1) {
  r = Math.min(r, l / 2.01, h / 2.01, p / 2.01);
  const d = [l / 2, h / 2, p / 2], P = [], N = [];
  const v = (a, s) => { const q = [0, 1, 2].map(i => s[i] * (i === a ? d[i] : d[i] - r)), n = [0, 0, 0]; n[a] = s[a]; if (pince !== 1) { const k = 1 + (pince - 1) * (q[1] / h + 0.5); q[0] *= k; q[2] *= k; } return [q, n]; };
  const tri = (a, b, c) => {
    const [u, w] = [b, c].map(x => x[0].map((t, i) => t - a[0][i])), n = a[1].map((t, i) => t + b[1][i] + c[1][i]);
    const s = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    for (const x of s > 0 ? [a, b, c] : [a, c, b]) { P.push(...x[0]); N.push(...x[1]); }
  };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); }, S = [-1, 1];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3, s = (x, y, z) => { const q = []; q[a] = x; q[b] = y; q[c] = z; return q; };
    for (const x of S) quad(v(a, s(x, -1, -1)), v(a, s(x, 1, -1)), v(a, s(x, 1, 1)), v(a, s(x, -1, 1)));
    for (const x of S) for (const y of S) quad(v(a, s(x, y, -1)), v(b, s(x, y, -1)), v(b, s(x, y, 1)), v(a, s(x, y, 1)));
  }
  for (const x of S) for (const y of S) for (const z of S) tri(v(0, [x, y, z]), v(1, [x, y, z]), v(2, [x, y, z]));
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3));
  return g;
}
// pièces peintes et placées, `y` = le dessous. Options : rx, ry, rz, r (arrondi), n (pans), brillant, lueur, haut (seconde couleur en haut)
export const cub = (l, h, p, c, x = 0, y = 0, z = 0, o = {}) => piece(bloc(l, h, p, o.r, o.pince), c, ou(x, y + h / 2, z, o.rx, o.ry, o.rz), o);
export const cyl = (r1, r2, h, c, x = 0, y = 0, z = 0, o = {}) => piece(rouleau(r1, r2, h, o.n ?? 12), c, ou(x, y + h / 2, z, o.rx, o.ry, o.rz), o);
// disque épais aux bords ronds ; r2 = rayon du haut
export const rond = (r, h, c, x = 0, y = 0, z = 0, o = {}) => { const b = Math.min(o.r ?? 0.03, h / 2, r / 2), R = o.r2 ?? r; return piece(tour([[0, 0], [r - b, 0], [r, b], [R, h - b], [R - b, h], [0, h]], o.n ?? 14).translate(0, -h / 2, 0), c, ou(x, y + h / 2, z, o.rx, o.ry, o.rz), o); };
// un groupe de pièces déplacé d'un bloc
export const poser = (l, m) => l.flat(Infinity).filter(Boolean).map(g => g.applyMatrix4(m));
export const hasard = (x, y, n = 1) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

// ---------- formes gardées : chacune n'est construite qu'une fois ----------
const memo = new Map();
export const PARTAGE = new Set();
// sur un très grand plateau (`leger`), les menus détails disparaissent : une case n'y fait que quelques pixels
export const reglage = { leger: false };
export function forme(cle, f) {
  const c = cle + (reglage.leger ? '~' : ''); let g = memo.get(c);
  if (!g) {
    // les grosses pièces d'abord : elles seules font l'ombre (`gros` : leurs sommets)
    const taille = q => { q.computeBoundingBox(); const t = q.boundingBox.getSize(_s); return [t.x, t.y, t.z].sort((a, b) => b - a); }, l = f().flat(Infinity).filter(Boolean).map(q => [q, taille(q)]).filter(([, v]) => !reglage.leger || (v[0] > 0.3 && v[1] > 0.09));
    const min = reglage.leger ? 0.5 : 0.24, gros = l.filter(([, v]) => v[0] > min && v[1] > 0.1).map(q => q[0]), fin = l.filter(([, v]) => !(v[0] > min && v[1] > 0.1)).map(q => q[0]);
    const u = alleger(fondre(gros)), w = alleger(fondre(fin)), n = u.attributes.position.count; g = n ? fondre([u, w]) : w; g.userData.gros = n; memo.set(c, g); PARTAGE.add(g);
  }
  return g;
}
// ôte les triangles plats (pointes des formes tournées) et ceux du dessous, posés au sol, que personne ne voit
function alleger(g) {
  const p = g.attributes.position.array, bon = [];
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, a = Math.hypot(x, y, z);
    if (a > 1e-7 && !(y < -0.9 * a && Math.max(p[i + 1], p[i + 4], p[i + 7]) < 0.1)) bon.push(i / 9);
  }
  for (const [nom, a] of Object.entries(g.attributes)) { const n = a.itemSize * 3, t = new Float32Array(bon.length * n); bon.forEach((b, i) => t.set(a.array.subarray(b * n, b * n + n), i * n)); g.setAttribute(nom, new T.BufferAttribute(t, a.itemSize)); }
  return g;
}

// ---------- des dizaines de pièces, un seul dessin. Refait seulement quand une pièce arrive ou s'en va ----------
export class Lot {
  constructor(racine) { this.racine = racine; this.l = new Map(); this.sale = false; }
  mettre(k, g, m) { this.l.set(k, { g, m }); this.sale = true; }
  oter(k) { if (this.l.delete(k)) this.sale = true; }
  refaire() {
    if (!this.sale) return;
    this.sale = false;
    let n = 0;
    for (const { g } of this.l.values()) n += g.attributes.position.count;
    if (!this.maille || n > this.place) {
      const g = new T.BufferGeometry(); this.place = Math.ceil(n * 1.15) + 600;
      for (const [nom, k] of [['position', 3], ['normal', 3], ['color', 3], ['matiere', 2]]) g.setAttribute(nom, new T.BufferAttribute(new Float32Array(this.place * k), k));
      this.maille?.geometry.dispose(); this.maille?.removeFromParent();
      this.maille = maille(g); this.maille.frustumCulled = false; this.racine.add(this.maille);
      this.maille.onBeforeShadow = () => g.setDrawRange(0, this.gros); this.maille.onAfterShadow = () => g.setDrawRange(0, this.n);
    }
    const a = this.maille.geometry.attributes, P = a.position.array, N = a.normal.array;
    let i = 0;
    for (const fin of [false, true]) {
      for (const { g, m } of this.l.values()) {
        const e = m.elements, p = g.attributes.position.array, q = g.attributes.normal.array, G = g.userData.gros ?? g.attributes.position.count, de = fin ? G : 0, a2 = fin ? g.attributes.position.count : G;
        for (let j = de * 3, o = i * 3; j < a2 * 3; j += 3, o += 3) {
          const x = p[j], y = p[j + 1], z = p[j + 2], u = q[j], v = q[j + 1], w = q[j + 2];
          P[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          N[o] = e[0] * u + e[4] * v + e[8] * w; N[o + 1] = e[1] * u + e[5] * v + e[9] * w; N[o + 2] = e[2] * u + e[6] * v + e[10] * w;
        }
        a.color.array.set(g.attributes.color.array.subarray(de * 3, a2 * 3), i * 3); a.matiere.array.set(g.attributes.matiere.array.subarray(de * 2, a2 * 2), i * 2);
        i += a2 - de;
      }
      if (!fin) this.gros = i;
    }
    this.n = n;
    for (const x of Object.values(a)) x.needsUpdate = true;
    this.maille.geometry.setDrawRange(0, n); this.maille.visible = n > 0;
  }
}

// ---------- ombres de contact : douces, sous chaque chose posée. Un seul dessin ----------
let encre = null;
function matiereOmbre() {
  if (encre) return encre;
  // à gauche une tache carrée aux bords flous, à droite une bande (sous les murs)
  const n = 64, d = new Uint8Array(n * 2 * n * 4), f = v => borne((1 - Math.abs(v)) / 0.62) ** 1.4;
  for (let y = 0; y < n; y++) for (let x = 0; x < 2 * n; x++) {
    const i = (y * 2 * n + x) * 4, v = (y + 0.5) / n * 2 - 1, u = ((x % n) + 0.5) / n * 2 - 1;
    d[i] = 74; d[i + 1] = 44; d[i + 2] = 40; d[i + 3] = 255 * (x < n ? f(u) * f(v) : f(v));
  }
  const t = new T.DataTexture(d, 2 * n, n, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  encre = new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return encre;
}
export class Contacts {
  constructor(racine) { this.racine = racine; this.l = new Map(); this.sale = false; }
  mettre(k, o) { this.l.set(k, o); this.sale = true; } // { x, y, z, l, p, a (angle), e (largeur du flou), bande }
  oter(k) { if (this.l.delete(k)) this.sale = true; }
  refaire() {
    if (!this.sale) return;
    this.sale = false;
    const P = [], U = [];
    for (const o of this.l.values()) {
      const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), y = (o.y || 0) + 0.006, L = o.l / 2, Q = o.p / 2, e = Math.min(o.e ?? 0.3, L, Q);
      // neuf morceaux : le flou garde la même largeur quelle que soit la taille
      const cx = o.bande ? [[-L, 0.51], [L, 0.99]] : [[-L, 0.004], [e - L, 0.155], [L - e, 0.345], [L, 0.496]], cz = o.bande ? [[-Q, 0.01], [Q, 0.99]] : [[-Q, 0.01], [e - Q, 0.31], [Q - e, 0.69], [Q, 0.99]];
      for (let i = 0; i < cx.length - 1; i++) for (let j = 0; j < cz.length - 1; j++) for (const [m, n] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const [x, u] = cx[i + m], [z, v] = cz[j + n]; P.push(o.x + c * x + s * z, y, o.z - s * x + c * z); U.push(u, v); }
    }
    this.m?.geometry.dispose();
    if (!this.m) { this.m = new T.Mesh(new T.BufferGeometry(), matiereOmbre()); this.m.renderOrder = 1; this.m.frustumCulled = false; this.racine.add(this.m); }
    const g = this.m.geometry = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    this.m.visible = P.length > 0;
  }
}

// ---------- éclats : ce qui casse saute en gros morceaux, rebondit, puis s'efface ----------
export class Eclats {
  constructor(racine, max = 90) {
    this.max = max; this.l = [];
    this.i = new T.InstancedMesh(piece(bloc(1, 1, 1, 0.12), '#ffffff', null, { brillant: 0.15 }), M.jouet, max);
    this.i.setColorAt(0, _c.set('#fff')); this.i.frustumCulled = false; this.i.castShadow = true; this.i.count = 0; this.i.visible = false; racine.add(this.i);
  }
  // autour de (x, y, z), dans une boîte l × h × p ; `tailles` : [longueur, épaisseur, largeur]
  jeter(x, y, z, [l, h, p], couleurs, n = 9, [a, b, c] = [0.42, 0.1, 0.16]) {
    const r = v => (Math.random() - 0.5) * v;
    for (let i = 0; i < n && this.l.length < this.max; i++) {
      const dx = r(l), dz = r(p);
      this.l.push({ x: x + dx, y: y + 0.1 + Math.random() * h, z: z + dz, vx: dx * 4 + r(1.6), vy: 2 + Math.random() * 2.6, vz: dz * 4 + r(1.6), rx: r(3), ry: r(6), rz: r(3), wx: r(16), wy: r(10), wz: r(16), s: [a * (0.6 + Math.random() * 0.7), b * (0.8 + Math.random() * 0.6), c * (0.7 + Math.random() * 0.7)], c: couleurs[i % couleurs.length], sol: y, t: 0, d: 1 + Math.random() * 0.5 });
    }
  }
  maj(dt) {
    if (!this.l.length && !this.i.visible) return;
    let n = 0;
    this.l = this.l.filter(o => {
      if ((o.t += dt) > o.d) return false;
      o.vy -= 12 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      const bas = o.sol + o.s[1] / 2;
      if (o.y < bas && o.vy < 0) { o.y = bas; o.vy *= -0.38; o.vx *= 0.55; o.vz *= 0.55; o.wx *= 0.4; o.wy *= 0.5; o.wz *= 0.4; if (Math.abs(o.vy) < 0.5) { o.vy = 0; o.rx *= 0.6; o.rz *= 0.6; } }
      o.rx += o.wx * dt; o.ry += o.wy * dt; o.rz += o.wz * dt;
      const k = 1 - borne((o.t - o.d + 0.25) / 0.25) ** 2;
      this.i.setMatrixAt(n, _m.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.rx, o.ry, o.rz)), _s.set(...o.s).multiplyScalar(Math.max(0.001, k))));
      this.i.setColorAt(n++, _c.set(o.c));
      return true;
    });
    this.i.count = n; this.i.visible = n > 0; this.i.instanceMatrix.needsUpdate = true; this.i.instanceColor.needsUpdate = true;
  }
}
