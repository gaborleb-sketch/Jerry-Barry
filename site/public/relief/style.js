// STYLE COMMUN DE LA VUE EN RELIEF : couleurs, matière « jouet », outils de modelage.
// Tout le monde passe par ici : une couleur ou une matière ne se réinvente pas ailleurs. Voir docs/GRAPHISMES.md.
// Unités : 1 = une case. x vers la droite, z vers le bas du plateau (le joueur), y vers le haut.
import * as T from './vendor/three.js';
export { T };

export const C = {
  // camps : base, clair, ombre
  J: { base: '#2b8cf0', clair: '#7fd0ff', ombre: '#1a57b0', fonce: '#123a78' },
  B: { base: '#f0453a', clair: '#ff9d7c', ombre: '#b02430', fonce: '#6f1626' },
  peau: '#ffd9b0', oeil: '#ffffff', encre: '#1d2238', creme: '#fff1d0', gant: '#fff4dc',
  jaune: '#ffc62e', orange: '#ff8a2a', vert: '#5cc94a', vertFonce: '#2f8f45', violet: '#8a5be0', rose: '#ff7fb0', turquoise: '#2fd0c0',
  bois: '#c98445', boisClair: '#e8ad68', boisFonce: '#8a5230', cuir: '#a4643a',
  acier: '#aebccb', acierClair: '#dfe8ef', acierFonce: '#5b6a80', canon: '#3b465e',
  pierre: '#d9cfb8', pierreOmbre: '#a89c86', terre: '#a9713f', boue: '#7a4b2b', herbe: '#7ccc4a', herbeFonce: '#4fa33c', sable: '#f2d58c', goudron: '#6b7690',
  feu: '#ff6a1f', feuClair: '#ffd84a', fumee: '#f4f1ea', ciel: '#8fd8ff'
};

// ---------- lumière et matière ----------
// Rampe douce, comme un jouet en plastique : pas de bandes dures, mais une ombre franche et colorée.
function rampe() {
  const n = 64, d = new Uint8Array(n);
  const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) { const x = i / (n - 1); d[i] = 255 * (0.8 * doux(0.4, 0.66, x) + 0.2 * doux(0.66, 1, x)); }
  const t = new T.DataTexture(d, n, 1, T.RedFormat);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const RAMPE = rampe();
// Une seule matière pour presque tout : couleur par sommet, `matiere` = (brillance, lueur).
// Reflet net sur les parties brillantes, liseré clair sur les bords, comme dans un dessin animé en 3D.
export function matiereJouet(options = {}) {
  const { lisere = 0.34, ...reste } = options;
  const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: RAMPE, ...reste });
  m.onBeforeCompile = p => {
    p.uniforms.uLisere = m.userData.uLisere;
    p.uniforms.uTeinte = m.userData.uTeinte;
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 matiere;varying vec2 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=matiere;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMat;uniform float uLisere;uniform vec4 uTeinte;')
      .replace('#include <opaque_fragment>', `
        vec3 V=normalize(vViewPosition);
        #if NUM_DIR_LIGHTS>0
          vec3 H=normalize(directionalLights[0].direction+V);
          float reflet=smoothstep(.0,.35,pow(max(dot(normal,H),0.),mix(18.,90.,vMat.x))-.35)*vMat.x;
          outgoingLight+=reflet*vec3(1.,.97,.9)*.75;
        #endif
        float bord=pow(1.-max(dot(normal,V),0.),3.)*uLisere*(.55+.45*normal.y);
        outgoingLight+=bord*(diffuseColor.rgb*.6+vec3(.35,.42,.5));
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.35,vMat.y);
        outgoingLight=mix(outgoingLight,uTeinte.rgb,uTeinte.a);
        #include <opaque_fragment>`);
  };
  m.userData.uLisere = { value: lisere };
  m.userData.uTeinte = { value: new T.Vector4(1, 1, 1, 0) }; // éclair blanc d'un coup reçu, etc.
  return m;
}
export const M = {
  jouet: matiereJouet(),                      // tout ce qui est plein
  double: matiereJouet({ side: T.DoubleSide }) // toiles, feuilles, tissus fins
};

// ---------- modelage ----------
const _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
export const ou = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s));
// peindre(geometrie, couleur, { brillant, lueur, haut }) : `haut` dégrade vers une seconde couleur de bas en haut
export function peindre(g, couleur, { brillant = 0.25, lueur = 0, haut = null } = {}) {
  if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, col = new Float32Array(n * 3), mat = new Float32Array(n * 2), a = _c.set(couleur).clone(), b = haut ? _c.set(haut).clone() : null, r = new T.Color();
  let y0 = 0, y1 = 1;
  if (b) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y - y0 || 1; }
  for (let i = 0; i < n; i++) {
    r.copy(a);
    if (b) r.lerp(b, (g.attributes.position.getY(i) - y0) / y1);
    col[3 * i] = r.r; col[3 * i + 1] = r.g; col[3 * i + 2] = r.b;
    mat[2 * i] = brillant; mat[2 * i + 1] = lueur;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.setAttribute('matiere', new T.BufferAttribute(mat, 2));
  return g;
}
// une pièce peinte et placée : piece(boule(.2), C.jaune, ou(0, 1, 0), { brillant: .6 })
export function piece(g, couleur, place = null, options = {}) {
  g = peindre(g, couleur, options);
  if (place) { g.applyMatrix4(place); if (place.determinant() < 0) retourner(g); }
  return g;
}
function retourner(g) { // un miroir inverse les faces
  for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
    const u = (i + 1) * a.itemSize + k, v = (i + 2) * a.itemSize + k, t = a.array[u]; a.array[u] = a.array[v]; a.array[v] = t;
  }
}
// plusieurs pièces deviennent une seule géométrie : un seul dessin pour la carte graphique
export function fondre(pieces) {
  const l = pieces.flat(Infinity).filter(Boolean), n = l.reduce((t, g) => t + g.attributes.position.count, 0), out = new T.BufferGeometry();
  for (const [nom, k] of [['position', 3], ['normal', 3], ['color', 3], ['matiere', 2]]) {
    const a = new Float32Array(n * k);
    let i = 0;
    for (const g of l) { a.set(g.attributes[nom].array, i); i += g.attributes[nom].array.length; }
    out.setAttribute(nom, new T.BufferAttribute(a, k));
  }
  for (const g of l) g.dispose();
  return out;
}
export const bouger = (g, m) => { g.applyMatrix4(m); if (m.determinant() < 0) retourner(g); return g; };
export function maille(geometrie, matiere = M.jouet, ombre = true) {
  const m = new T.Mesh(geometrie, matiere);
  m.castShadow = ombre; m.receiveShadow = true;
  return m;
}

// formes de base, toujours arrondies : rien de coupant dans ce monde
export function boite(l, h, p, r = 0.04, n = 2) {
  r = Math.min(r, l / 2, h / 2, p / 2);
  const g = new T.BoxGeometry(1, 1, 1, 2 * n + 1, 2 * n + 1, 2 * n + 1), a = g.attributes.position, m = [l / 2, h / 2, p / 2], s = 1 / (2 * n + 1);
  const nor = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < a.count; i++) {
    // les divisions du milieu couvrent la partie plate, les autres l'arrondi
    const q = [a.getX(i), a.getY(i), a.getZ(i)].map((x, k) => { const u = Math.abs(x), plat = m[k] - r; return Math.sign(x) * (u <= s / 2 + 1e-6 ? plat * u / (s / 2) : plat + r * (u - s / 2) / (0.5 - s / 2)); });
    v.set(...q);
    c.set(...q.map((x, k) => Math.max(-(m[k] - r), Math.min(m[k] - r, x))));
    v.sub(c);
    if (v.lengthSq() > 1e-12) { v.normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); } else v.add(c);
    a.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
export const boule = (r = 0.1, n = 14) => new T.SphereGeometry(r, n + 4, n);
export const capsule = (r, l, n = 10) => new T.CapsuleGeometry(r, l, 4, n);                 // debout, longueur l entre les deux bouts ronds
export const rouleau = (r1, r2, h, n = 14, ouvert = false) => new T.CylinderGeometry(r1, r2, h, n, 1, ouvert); // r1 en haut
export const cone = (r, h, n = 12) => new T.ConeGeometry(r, h, n);
export const anneau = (r, e, n = 18) => new T.TorusGeometry(r, e, 8, n);
export const tour = (points, n = 18) => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), n); // profil [rayon, hauteur], de bas en haut
export const tuyau = (points, r, n = 14, m = 7) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), n, r, m);
// forme découpée à plat puis épaissie, bords ronds. `dessin(s)` trace dans un T.Shape
export function plaque(dessin, epaisseur = 0.05, rond = 0.015, n = 8) {
  const s = new T.Shape();
  dessin(s);
  return new T.ExtrudeGeometry(s, { depth: Math.max(0.001, epaisseur - 2 * rond), bevelEnabled: rond > 0, bevelThickness: rond, bevelSize: rond, bevelSegments: 2, curveSegments: n }).translate(0, 0, rond - epaisseur / 2);
}

// Membre souple, façon dessin animé : un tube qui se plie entre deux points. Plusieurs membres dans une seule géométrie.
export class Membres {
  constructor(liste, { tours = 7, anneaux = 9, matiere = M.jouet } = {}) { // liste : [{ couleur, r1, r2, brillant }]
    this.l = liste; this.t = tours; this.a = anneaux;
    const n = liste.length * anneaux * (tours + 1), idx = [], col = new Float32Array(n * 3), mat = new Float32Array(n * 2);
    liste.forEach((m, k) => {
      const b = k * anneaux * (tours + 1);
      for (let i = 0; i < anneaux; i++) for (let j = 0; j <= tours; j++) {
        const u = b + i * (tours + 1) + j;
        _c.set(i / (anneaux - 1) > (m.manche ?? 2) ? m.couleur2 : m.couleur).toArray(col, u * 3);
        mat[u * 2] = m.brillant ?? 0.1;
        if (i < anneaux - 1 && j < tours) idx.push(u, u + tours + 1, u + 1, u + 1, u + tours + 1, u + tours + 2);
      }
    });
    const g = new T.BufferGeometry();
    g.setIndex(idx);
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    this.nor = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor);
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('matiere', new T.BufferAttribute(mat, 2));
    this.maille = maille(g, matiere);
    this.maille.frustumCulled = false;
  }
  // membre k, de a à b (Vector3) en passant par le coude c ; g = grosseur
  poser(k, a, b, c, g = 1) {
    const { t, a: n } = this, m = this.l[k], base = k * n * (t + 1), P = this.pos.array, N = this.nor.array;
    let hx = 0, hy = 0, hz = 1;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), v = 1 - u, x = v * v * a.x + 2 * v * u * c.x + u * u * b.x, y = v * v * a.y + 2 * v * u * c.y + u * u * b.y, z = v * v * a.z + 2 * v * u * c.z + u * u * b.z;
      let dx = 2 * v * (c.x - a.x) + 2 * u * (b.x - c.x), dy = 2 * v * (c.y - a.y) + 2 * u * (b.y - c.y), dz = 2 * v * (c.z - a.z) + 2 * u * (b.z - c.z), l = Math.hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      // repère transporté le long de la courbe
      let sx = dy * hz - dz * hy, sy = dz * hx - dx * hz, sz = dx * hy - dy * hx; l = Math.hypot(sx, sy, sz);
      if (l < 1e-3) { sx = dy * 0 - dz * 1; sy = dz * 0 - dx * 0; sz = dx * 1; l = Math.hypot(sx, sy, sz) || 1; }
      sx /= l; sy /= l; sz /= l;
      hx = sy * dz - sz * dy; hy = sz * dx - sx * dz; hz = sx * dy - sy * dx;
      const r = (m.r1 + (m.r2 - m.r1) * u) * g;
      for (let j = 0; j <= t; j++) {
        const w = (j / t) * 6.28319, co = Math.cos(w), si = Math.sin(w), q = 3 * (base + i * (t + 1) + j), nx = co * sx + si * hx, ny = co * sy + si * hy, nz = co * sz + si * hz;
        P[q] = x + nx * r; P[q + 1] = y + ny * r; P[q + 2] = z + nz * r; N[q] = nx; N[q + 1] = ny; N[q + 2] = nz;
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

// ---------- petits outils ----------
export const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mele = (a, b, t) => a + (b - a) * t;
export const doux = t => { t = borne(t); return t * t * (3 - 2 * t); };
export const elan = t => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;            // dépasse un peu puis revient
export const ressort = t => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-9 * t) * Math.sin((t * 9 - 0.75) * 2.0944) + 1); // rebondit
export const cloche = t => Math.sin(Math.PI * borne(t));
export const alea = graine => { let a = graine >>> 0 || 1; return () => ((a = Math.imul(a ^ (a >>> 15), a | 1), a ^= a + Math.imul(a ^ (a >>> 7), a | 61), ((a ^ (a >>> 14)) >>> 0) / 4294967296)); };
export const calme = matchMedia('(prefers-reduced-motion: reduce)');
