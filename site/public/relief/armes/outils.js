// OUTILS DE L'ARSENAL : quelques formes de plus que style.js, pour les armes et les objets (profils découpés, pièces tournées).
import { T, fondre } from '../style.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = Math.PI / 2, TAU = Math.PI * 2;
// couleurs propres aux armes (le bleu et le rouge restent réservés aux camps)
export const K = { laiton: '#f3ae35', cuivre: '#e07b39', olive: '#7f9a4a', noir: '#262c40', noyer: '#9a5a32', os: '#fff0cf', osOmbre: '#e3c48f', alerte: '#ff4433', braise: '#ff7a1f', kaki: '#5f8a3c', papier: '#fdf6e2', billet: '#58c56b', dose: '#a24bff' };

// une forme n'est construite qu'une fois, puis partagée par tout le plateau
const cache = new Map();
export const geo = (cle, f) => { let g = cache.get(cle); if (!g) cache.set(cle, g = fondre(f())); return g; };

// adoucit les arêtes peu marquées et garde les angles francs : un plastique moulé, pas du carton plié
const _a = V(), _b = V(), _c = V(), _n = V();
export function lisse(g, seuil = 0.62) {
  if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; }
  const p = g.attributes.position, n = p.count, F = new Float32Array(n), out = new Float32Array(n * 3), par = new Map(), cles = new Array(n);
  for (let i = 0; i < n; i += 3) {
    _a.fromBufferAttribute(p, i); _b.fromBufferAttribute(p, i + 1).sub(_a); _c.fromBufferAttribute(p, i + 2).sub(_a);
    _n.crossVectors(_b, _c); _n.toArray(F, i); // aire comprise : les grandes faces comptent plus
    for (let k = i; k < i + 3; k++) { const c = cles[k] = `${Math.round(p.getX(k) * 4e3)},${Math.round(p.getY(k) * 4e3)},${Math.round(p.getZ(k) * 4e3)}`, l = par.get(c); if (l) l.push(i); else par.set(c, [i]); }
  }
  for (let k = 0; k < n; k++) {
    const f = k - (k % 3), x = F[f], y = F[f + 1], z = F[f + 2], l = Math.hypot(x, y, z) || 1;
    let sx = 0, sy = 0, sz = 0;
    for (const i of par.get(cles[k])) { const a = F[i], b = F[i + 1], c = F[i + 2], m = Math.hypot(a, b, c); if (m && (a * x + b * y + c * z) / (m * l) > seuil) { sx += a; sy += b; sz += c; } }
    const m = Math.hypot(sx, sy, sz) || 1;
    out[k * 3] = sx / m; out[k * 3 + 1] = sy / m; out[k * 3 + 2] = sz / m;
  }
  g.setAttribute('normal', new T.BufferAttribute(out, 3));
  return g;
}
// contour à coins ronds : pts = [[x, y], …], r = rayon des coins
export const contour = (pts, r = 0.02) => s => {
  const n = pts.length;
  pts.forEach((q, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], v = c => { const l = Math.hypot(c[0] - q[0], c[1] - q[1]), k = Math.min(r, l * 0.45) / l; return [q[0] + (c[0] - q[0]) * k, q[1] + (c[1] - q[1]) * k]; }, d = v(a), e = v(b);
    if (i) s.lineTo(...d); else s.moveTo(...d);
    s.quadraticCurveTo(...q, ...e);
  });
  s.closePath();
};
// découpe épaissie, un seul biseau : `lisse` fait le reste
function decoupe(dessin, e, rond, n) {
  const s = new T.Shape(); dessin(s);
  return new T.ExtrudeGeometry(s, { depth: Math.max(0.001, e - 2 * rond), bevelEnabled: rond > 0, bevelThickness: rond, bevelSize: rond * 0.8, bevelSegments: 1, curveSegments: n }).translate(0, 0, rond - e / 2);
}
// silhouette vue de côté : pts en [z, y], découpée dans une plaque épaisse de `e` (dans le sens de x)
export const profil = (pts, e = 0.08, { rond = 0.018, coin = 0.03, trou = null, n = 2 } = {}) =>
  lisse(decoupe(s => { contour(pts, coin)(s); if (trou) { const h = new T.Path(); contour(trou, coin)(h); s.holes.push(h); } }, e, rond, n).rotateY(-Q));
export const plat = (pts, e = 0.03, { rond = 0.008, coin = 0.02, n = 2 } = {}) => lisse(decoupe(contour(pts, coin), e, rond, n)); // même chose vue de face
// pièce tournée autour de l'axe du canon : pts en [rayon, z], de l'arrière vers l'avant
export const tourne = (pts, n = 14) => lisse(new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(r, z)), n)).rotateX(Q);
export const rond = (pts, n = 14) => lisse(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n)); // debout, de bas en haut
export const bague = (r, e, n = 14, m = 4) => new T.TorusGeometry(r, e, m, n);                                 // anneau léger, à plat dans xy
export const fil = (pts, r, n = 10, m = 5, ferme = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p)), ferme), n, r, m, ferme);
export const pave = (l, h, p) => new T.BoxGeometry(l, h, p);                       // douze triangles : assez pour ce qui est tout petit
export const disque = (r, n = 14) => new T.CircleGeometry(r, n);                    // face vers +z
export const perle = r => new T.SphereGeometry(r, 6, 4);                            // boulon, bille, bout de fil
