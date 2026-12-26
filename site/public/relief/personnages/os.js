// SQUELETTE : toutes les pièces d'un personnage tiennent dans une seule forme (un dessin, une ombre). Chaque sommet suit
// de 1 à 4 « os », et les os sont des matrices écrites à chaque image dans une petite texture lue par la carte graphique.
// three.js sait déjà dessiner un `SkinnedMesh` : on lui donne juste ce qu'il attend, sans la hiérarchie d'os dont on n'a pas besoin.
import { T, C, ou } from '../style.js';

export const MAX_OS = 64;
const FLOTTANT = 1015, ID = new T.Matrix4();

export class Squelette {
  constructor() {
    this.boneMatrices = new Float32Array(16 * MAX_OS);
    for (let i = 0; i < MAX_OS; i++) ID.toArray(this.boneMatrices, i * 16);
    this.boneTexture = new T.DataTexture(this.boneMatrices, 16, 16, T.RGBAFormat, FLOTTANT);
    this.boneTexture.needsUpdate = true;
  }
  poser(i, m) { m.toArray(this.boneMatrices, i * 16); }
  update() { this.boneTexture.needsUpdate = true; }
  computeBoneTexture() {}
  dispose() { this.boneTexture.dispose(); }
}
// l'ombre a sa propre matière, commune à tous : la carte graphique ne change pas de programme entre deux personnages
const OMBRE = new T.MeshDepthMaterial({ depthPacking: 3201 });
export function mailleOs(geometrie, matiere, squelette) {
  const m = new T.Mesh(geometrie, matiere);
  m.isSkinnedMesh = true; m.skeleton = squelette; m.bindMatrix = ID; m.bindMatrixInverse = ID;
  m.castShadow = m.receiveShadow = true;
  m.customDepthMaterial = OMBRE;
  // les petites pièces ne font pas d'ombre, et les grosses y sont remplacées par des formes simples
  m.onBeforeShadow = (r, o, c, sc, g) => { const p = g.userData.plages; if (p) g.setDrawRange(p.a, p.c - p.a); };
  m.onAfterShadow = (r, o, c, sc, g) => { const p = g.userData.plages; if (p) g.setDrawRange(0, p.b); };
  return m;
}

// ---------- pièces ----------
// finesse : 1 dans le jeu, davantage pour un grand portrait
let D = 1;
export const finesse = d => { D = d; };
export const detaille = () => D > 1; // petits détails réservés aux grands portraits
export const nb = (n, mini = 3) => Math.max(mini, Math.round(n * D));

const _n = new T.Matrix3(), _v = new T.Vector3(), _k = new T.Color();
// pièce(géométrie, couleur, os, place, options) — couleur : texte ou (x, y, z) → texte ; os : numéro ou (x, y, z) → [os, poids, …]
// options : brillant, lueur, haut (dégradé), vu: false = seulement dans l'ombre, ombre: true = aussi dans l'ombre
export const P = (g, couleur, os = 0, place = null, options = {}) => ({ g, couleur, os, place, ...options });
export const miroir = m => new T.Matrix4().makeScale(-1, 1, 1).multiply(m);

export function assembler(pieces) {
  const l = pieces.flat(Infinity).filter(Boolean), rang = p => (p.vu === false ? 2 : p.ombre ? 1 : 0);
  l.sort((a, b) => rang(a) - rang(b));
  let nv = 0, ni = 0;
  for (const p of l) { if (!p.g.index) p.g.setIndex([...Array(p.g.attributes.position.count).keys()]); nv += p.g.attributes.position.count; ni += p.g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), mat = new Float32Array(nv * 2), so = new Uint8Array(nv * 4), sp = new Float32Array(nv * 4), idx = new Uint16Array(ni), fins = [0, 0, 0];
  let v = 0, i = 0;
  const teintes = new Map(), teinte = c => { let t = teintes.get(c); if (!t) teintes.set(c, t = _k.set(c).toArray()); return t; };
  for (const p of l) {
    const g = p.g, a = g.attributes.position, b = g.attributes.normal, n = a.count, m = p.place || ID, inverse = m.determinant() < 0;
    _n.getNormalMatrix(m);
    let y0 = Infinity, y1 = -Infinity;
    if (p.haut) for (let j = 0; j < n; j++) { const y = a.getY(j); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let j = 0; j < n; j++) {
      const k = v + j, x = a.getX(j), y = a.getY(j), z = a.getZ(j);
      _v.set(x, y, p.aplat ? 0 : z).applyMatrix4(m).toArray(pos, k * 3);
      let c = teinte(typeof p.couleur === 'function' ? p.couleur(_v.x, _v.y, _v.z, x, y, z) : p.couleur);
      const w = typeof p.os === 'function' ? p.os(_v.x, _v.y, _v.z, x, y, z) : null;
      if (w) for (let q = 0; q < 4; q++) { so[k * 4 + q] = w[q * 2] || 0; sp[k * 4 + q] = w[q * 2 + 1] || 0; }
      else { so[k * 4] = p.os; sp[k * 4] = 1; }
      _v.fromBufferAttribute(b, j).applyMatrix3(_n).normalize().toArray(nor, k * 3);
      if (p.haut) { const h = teinte(p.haut), t = (y - y0) / (y1 - y0 || 1); c = c.map((e, q) => e + (h[q] - e) * t); }
      col.set(c, k * 3);
      mat[k * 2] = p.brillant ?? 0.25; mat[k * 2 + 1] = p.lueur ?? 0;
    }
    const s = g.index;
    for (let j = 0; j < s.count; j += 3) { idx[i + j] = v + s.getX(j); idx[i + j + 1] = v + s.getX(j + (inverse ? 2 : 1)); idx[i + j + 2] = v + s.getX(j + (inverse ? 1 : 2)); }
    v += n; i += s.count; fins[rang(p)] = i;
    g.dispose();
  }
  const g = new T.BufferGeometry(), a = fins[0], b = Math.max(a, fins[1]), c = Math.max(b, fins[2]);
  g.setIndex(new T.BufferAttribute(idx, 1));
  for (const [nom, t, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['matiere', mat, 2], ['skinIndex', so, 4], ['skinWeight', sp, 4]]) g.setAttribute(nom, new T.BufferAttribute(t, k));
  g.userData.plages = { a, b, c };
  g.setDrawRange(0, b);
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.7, 0), 1.3);
  return g;
}

// une surface lisse : f(u, v) → [x, y, z], u fait le tour (fermé), v va d'un bord à l'autre. poleA / poleB : le bord est un point
// vers : côté visible. Rien = vers l'extérieur ; [x, y, z] = de ce côté ; 'axe' ou '-axe' = en s'éloignant de l'axe vertical, ou l'inverse
export function nappe(f, nu, nv, { ferme = true, poleA = false, poleB = false, vers = null } = {}) {
  const p = [], idx = [], debut = [], large = ferme ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) {
    debut.push(p.length / 3);
    const pole = (j === 0 && poleA) || (j === nv && poleB);
    for (let i = 0; i < (pole ? 1 : large); i++) p.push(...f(i / nu, j / nv));
  }
  const s = (i, j) => debut[j] + ((j === 0 && poleA) || (j === nv && poleB) ? 0 : ferme ? i % nu : i);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = s(i, j), b = s(i + 1, j), c = s(i + 1, j + 1), d = s(i, j + 1);
    if (a !== b) idx.push(a, b, c);
    if (c !== d) idx.push(a, c, d);
  }
  const g = new T.BufferGeometry(), n = p.length / 3, m = [0, 0, 0];
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx);
  g.computeVertexNormals();
  for (let i = 0; i < p.length; i++) m[i % 3] += p[i] / n;
  let sens = 0;
  for (let i = 0; i < n; i++) { const q = i * 3, N = g.attributes.normal.array, d = Array.isArray(vers) ? vers : vers ? [p[q], 0, p[q + 2]] : [p[q] - m[0], p[q + 1] - m[1], p[q + 2] - m[2]]; sens += N[q] * d[0] + N[q + 1] * d[1] + N[q + 2] * d[2]; }
  if (vers === '-axe') sens = -sens;
  if (sens < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
// un tube le long de points [x, y, z] ; r : rayon, ou (u) → rayon ; plat : écrasement de la section ; ferme : en boucle
export function cordon(points, r, { n = 12, m = 6, ferme = false, plat = 1 } = {}) {
  const courbe = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), ferme), N = nb(n), F = courbe.computeFrenetFrames(N, ferme), pt = Array.from({ length: N + 1 }, (_, i) => courbe.getPointAt(i / N));
  const g = nappe((v, u) => {
    const i = Math.round(u * N), a = v * 6.28319, rr = typeof r === 'function' ? r(u) : r, x = Math.cos(a) * rr, y = Math.sin(a) * rr * plat, A = F.normals[i], B = F.binormals[i], c = pt[i];
    return [c.x + A.x * x + B.x * y, c.y + A.y * x + B.y * y, c.z + A.z * x + B.z * y];
  }, nb(m), N);
  // le sens se lit au milieu du tube : la normale doit s'éloigner de son centre
  const k = Math.floor(N / 2) * nb(m), a = g.attributes.position.array, c = pt[Math.floor(N / 2)], b = g.attributes.normal.array, q = k * 3;
  if ((a[q] - c.x) * b[q] + (a[q + 1] - c.y) * b[q + 1] + (a[q + 2] - c.z) * b[q + 2] < 0) retourner(g);
  return g;
}
export function retourner(g) { const i = g.index; for (let j = 0; j < i.count; j += 3) { const a = i.getX(j + 1); i.setX(j + 1, i.getX(j + 2)); i.setX(j + 2, a); } g.computeVertexNormals(); }
// boules et pilules légères
export const bille = (r = 0.1, n = 8, m = 6) => new T.SphereGeometry(r, nb(n, 5), nb(m, 4));
export const pilule = (r, l, n = 7, m = 2) => new T.CapsuleGeometry(r, l, nb(m, 1), nb(n, 5), 1);
export const profil = (pts, n = 16) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), nb(n, 6));
// un pavé aux bords doux, pour les petites pièces : 44 triangles
export function pave(l, h, p, b = 0.25) {
  const c = Math.min(l, h, p) * b, X = l / 2, Y = h / 2, Z = p / 2, pts = [], idx = [], q = (x, y, z) => pts.push(x, y, z) / 3 - 1;
  const f = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) f[[sx, sy, sz]] = [q(sx * X, sy * (Y - c), sz * (Z - c)), q(sx * (X - c), sy * Y, sz * (Z - c)), q(sx * (X - c), sy * (Y - c), sz * Z)];
  const tri = (a, b2, d) => { const A = [a, b2, d].map(i => new T.Vector3(...pts.slice(i * 3, i * 3 + 3))), nn = A[1].clone().sub(A[0]).cross(A[2].clone().sub(A[0])); idx.push(...(nn.dot(A[0].clone().add(A[1]).add(A[2])) >= 0 ? [a, b2, d] : [a, d, b2])); }, quad = (a, b2, d, e) => { tri(a, b2, d); tri(a, d, e); };
  for (const k of [0, 1, 2]) for (const s of [-1, 1]) { // faces
    const o = [(k + 1) % 3, (k + 2) % 3], v = (a, b2) => { const t = [0, 0, 0]; t[k] = s; t[o[0]] = a; t[o[1]] = b2; return f[t][k]; };
    quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1));
    for (const s2 of [-1, 1]) { const w = (a, kk) => { const t = [0, 0, 0]; t[k] = s; t[o[0]] = s2; t[o[1]] = a; return f[t][kk]; }; quad(w(-1, k), w(1, k), w(1, o[0]), w(-1, o[0])); } // arêtes
  }
  for (const t of Object.values(f)) tri(...t); // coins
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pts), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// un contour fermé [[x, y], …] épaissi, à deux faces : tissu, plaque, étoile
export function feuille(contour, e = 0.02, { courbe = 0 } = {}) {
  const n = contour.length, p = [], idx = [], cx = contour.reduce((t, q) => t + q[0], 0) / n, cy = contour.reduce((t, q) => t + q[1], 0) / n, z = x => -courbe * x * x;
  for (const s of [1, -1]) { p.push(cx, cy, z(cx) + s * e / 2); for (const [x, y] of contour) p.push(x, y, z(x) + s * e / 2); }
  for (const s of [1, -1]) for (const [x, y] of contour) p.push(x, y, z(x) + s * e / 2);
  const aire = contour.reduce((t, [x, y], i) => { const [a, b] = contour[(i + 1) % n]; return t + x * b - a * y; }, 0) > 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = 1 + i, B = 1 + j, C2 = n + 2 + i, D2 = n + 2 + j, E = 2 * n + 2 + i, F = 2 * n + 2 + j, G = 3 * n + 2 + i, H = 3 * n + 2 + j;
    idx.push(...(aire ? [0, A, B, n + 1, D2, C2, E, G, H, E, H, F] : [0, B, A, n + 1, C2, D2, E, H, G, E, F, H]));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- membres ----------
// un membre est une suite d'anneaux-os ; une pièce y est décrite par (longueur 0-1, tour) → rayon, ou `section` → [côté, dessus]
const LONG = 0.3; // longueur supposée, pour la pente des normales
export const surMembre = (base, n) => (x, y, z, x0, y0, z0) => { const q = Math.max(0, Math.min(n - 1, z0 / LONG * (n - 1))), i = Math.min(n - 2, Math.floor(q)), f = q - i; return [base + i, 1 - f, base + i + 1, f]; };
export const membre = (rayon, base, n, couleur, { m = 9, k = 10, de = 0, a = 1, section = null, ...o } = {}) => P(
  nappe((u, v) => { const t = de + (a - de) * v, w = u * 6.28319, r = rayon(t, w), [x, y] = section ? section(t, w, r) : [Math.cos(w) * r, Math.sin(w) * r]; return [x, y, t * LONG]; }, nb(m), nb(k, 1)), couleur, surMembre(base, n), null, { aplat: true, ...o });
// une pièce posée à un endroit d'un membre : t = où sur la longueur, z = décalage le long
export const surAnneau = (g, couleur, base, n, t, place = null, o = {}) => P(g, couleur, base + Math.round(t * (n - 1)), place, o);

// numéros des os
export const O = { BAS: 0, HAUT: 1, TETE: 2, MAIN: 3, DOIGTS: 5, PIED: 7, PUPILLE: 9, HAUTL: 11, BASL: 13, SOURCIL: 15, COIN: 19, LEVRE: 21, DENTS: 23, LANGUE: 24, PAN: 25, CROIX: 29, POUCE: 31, BRAS: 33, JAMBE: 47, NB: 7, NJ: 5, MOU: 57, PLAQUE: 58, MOUSTACHE: 60, MENTON: 61 };
export { T, C, ou };
