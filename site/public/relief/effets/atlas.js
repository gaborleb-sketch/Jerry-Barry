// PLANCHE DES IMAGES D'EFFETS : étoiles, traits, croissants, âme… tout est dessiné ici, une seule fois, dans une seule texture.
// Chaque image a deux couleurs choisies au moment de l'afficher : le rouge du dessin dit où l'on va de la 1re (bord) à la 2e (cœur), le bleu met de l'encre.
import { T, alea } from '../style.js';

const P = 192, COL = 8, LIG = 4, TAU = Math.PI * 2;
export const GRILLE = [COL, LIG];
const ton = (r, a = 1, encre = 0) => `rgba(${Math.round(r * 255)},0,${Math.round(encre * 255)},${a})`;

// ---------- outils de dessin : repère de -1 à 1, y vers le haut ----------
const rond = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const chemin = (g, pts, ferme = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (ferme) g.closePath(); };
// étoile de dessin animé : pointes longues et courtes, creux arrondis
function pointes(g, n, grand, petit, creux, graine = 1, tourne = 0) {
  const r = alea(graine);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = tourne + (i / n) * TAU, b = tourne + ((i + 0.5) / n) * TAU, l = (i % 2 ? petit : grand) * (0.88 + r() * 0.12), c = tourne + ((i - 0.5) / n) * TAU;
    if (!i) g.moveTo(Math.cos(c) * creux, Math.sin(c) * creux);
    g.quadraticCurveTo(Math.cos(a - 0.1) * creux, Math.sin(a - 0.1) * creux, Math.cos(a) * l, Math.sin(a) * l);
    g.quadraticCurveTo(Math.cos(a + 0.1) * creux, Math.sin(a + 0.1) * creux, Math.cos(b) * creux, Math.sin(b) * creux);
  }
  g.closePath();
}
function branche5(g, r, creux = 0.56, y = 0) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * TAU / 10, l = i % 2 ? r * creux : r; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l + y); } g.closePath(); }
const arrondi = (g, e, c) => { g.lineJoin = g.lineCap = 'round'; g.lineWidth = e; g.strokeStyle = c; g.stroke(); };
const degrade = (g, r, ...s) => { const d = g.createRadialGradient(0, 0, 0, 0, 0, r); s.forEach(([u, c]) => d.addColorStop(u, c)); return d; };

const DESSINS = {
  halo(g) { g.fillStyle = degrade(g, 1, [0, ton(1, 1)], [0.3, ton(0.8, 0.7)], [0.65, ton(0.3, 0.22)], [1, ton(0, 0)]); g.fillRect(-1, -1, 2, 2); },
  disque(g) { g.fillStyle = ton(0); rond(g, 0, 0, 0.92); g.fillStyle = ton(0.55); rond(g, 0, 0, 0.76); g.fillStyle = ton(1); rond(g, 0, 0, 0.56); },
  eclat(g) { // départ de coup, choc : trois étoiles emboîtées
    g.fillStyle = ton(0); pointes(g, 10, 1.02, 0.72, 0.5, 7); g.fill();
    g.fillStyle = ton(0.5); pointes(g, 10, 0.78, 0.55, 0.41, 7); g.fill();
    g.fillStyle = ton(1); pointes(g, 10, 0.55, 0.4, 0.31, 7); g.fill();
  },
  croisee(g) { // quatre longues pointes : reflet, coup de fusil
    for (const [k, t] of [[1, 0], [0.72, 0.55], [0.46, 1]]) { g.fillStyle = ton(t); g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4, b = a + TAU / 8, c = 0.13 * k, l = (i % 2 ? 0.72 : 0.98) * k; if (!i) g.moveTo(Math.cos(-TAU / 8) * c, Math.sin(-TAU / 8) * c); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(b) * c, Math.sin(b) * c); } g.fill(); arrondi(g, 0.05 * k, ton(t)); }
  },
  etoile(g) { // celle qui tourne autour de la tête
    g.fillStyle = ton(0); branche5(g, 0.74); g.fill(); arrondi(g, 0.34, ton(0));
    g.fillStyle = ton(0.62); branche5(g, 0.66); g.fill(); arrondi(g, 0.14, ton(0.62));
    g.fillStyle = ton(1); g.save(); g.translate(-0.12, 0.2); g.rotate(0.6); g.scale(1, 0.55); rond(g, 0, 0, 0.18); g.restore();
  },
  trait(g) { // balle et sa traînée : tête à droite
    for (const [e, t, x0] of [[0.5, 0, -0.97], [0.34, 0.55, -0.62], [0.17, 1, -0.2]]) { const c = 0.95 - e * 1.1; g.fillStyle = ton(t); g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(c - 0.5, e * 0.95, c, e); g.arc(c, 0, e, Math.PI / 2, -Math.PI / 2, true); g.quadraticCurveTo(c - 0.5, -e * 0.95, x0, 0); g.fill(); }
  },
  volute(g) { // petite spirale
    g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * TAU * 1.55 + 0.4, r = 0.12 + u * 0.66; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } arrondi(g, 0.24, ton(0)); arrondi(g, 0.11, ton(1));
  },
  croix(g) { for (const [e, t] of [[0.62, 0], [0.4, 0.85]]) { g.beginPath(); g.moveTo(-0.56, 0); g.lineTo(0.56, 0); g.moveTo(0, -0.56); g.lineTo(0, 0.56); arrondi(g, e, ton(t)); } g.beginPath(); g.moveTo(-0.5, 0.08); g.lineTo(-0.2, 0.08); arrondi(g, 0.09, ton(1)); },
  coeur(g) { const c = k => { g.beginPath(); g.moveTo(0, -0.72 * k); g.bezierCurveTo(-1.15 * k, 0.05 * k, -0.72 * k, 0.95 * k, 0, 0.4 * k); g.bezierCurveTo(0.72 * k, 0.95 * k, 1.15 * k, 0.05 * k, 0, -0.72 * k); g.fill(); }; g.fillStyle = ton(0); c(1.06); g.fillStyle = ton(0.6); c(0.84); g.fillStyle = ton(1); g.save(); g.translate(-0.32, 0.3); g.rotate(0.6); g.scale(1, 0.6); rond(g, 0, 0, 0.15); g.restore(); },
  brulure(g) { // marque au sol
    const r = alea(23);
    g.fillStyle = ton(0, 0.42); pointes(g, 17, 0.98, 0.72, 0.6, 5); g.fill();
    g.fillStyle = ton(0.1, 0.62); pointes(g, 13, 0.78, 0.6, 0.48, 9, 0.2); g.fill();
    g.fillStyle = degrade(g, 0.62, [0, ton(1, 0.8)], [0.55, ton(0.45, 0.8)], [1, ton(0.1, 0)]); rond(g, 0, 0, 0.62);
    for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 0.55 + r() * 0.4; g.fillStyle = ton(0, 0.5); rond(g, Math.cos(a) * d, Math.sin(a) * d, 0.02 + r() * 0.04); }
  },
  plume(g) { // bourre de tissu
    g.fillStyle = ton(0); g.beginPath(); g.moveTo(-0.9, -0.3); g.quadraticCurveTo(-0.2, 0.75, 0.9, 0.35); g.quadraticCurveTo(0.35, 0.1, 0.4, -0.15); g.quadraticCurveTo(0.05, -0.1, -0.05, -0.4); g.quadraticCurveTo(-0.45, -0.1, -0.9, -0.3); g.fill();
    g.beginPath(); g.moveTo(-0.8, -0.25); g.quadraticCurveTo(-0.1, 0.4, 0.75, 0.32); arrondi(g, 0.09, ton(1));
  },
  ame(g) { // petite âme qui s'envole, les yeux clos, une mèche sur la tête
    const c = k => { g.beginPath(); g.moveTo(0.1 * k, 0.98 * k - 0.02); g.quadraticCurveTo(-0.05, 0.72 * k, 0.1, 0.66 * k); g.bezierCurveTo(0.62 * k, 0.6 * k, 0.62 * k, 0.05, 0.42 * k, -0.35 * k); g.quadraticCurveTo(0.3 * k, -0.7 * k, 0.5 * k, -0.95 * k); g.quadraticCurveTo(0.05, -0.92 * k, -0.12 * k, -0.62 * k); g.bezierCurveTo(-0.55 * k, -0.35 * k, -0.72 * k, 0.45 * k, -0.16 * k, 0.64 * k); g.quadraticCurveTo(-0.16 * k, 0.86 * k, 0.1 * k, 0.98 * k - 0.02); g.fill(); };
    g.fillStyle = ton(0); c(1); g.fillStyle = ton(1); c(0.82);
    for (const x of [-0.24, 0.18]) { g.beginPath(); g.arc(x, 0.24, 0.11, 0, Math.PI); arrondi(g, 0.07, ton(1, 1, 1)); }
    g.fillStyle = ton(1, 1, 1); g.save(); g.translate(-0.03, -0.02); g.scale(1, 1.2); rond(g, 0, 0, 0.08); g.restore();
  },
  alerte(g) { for (const [e, t] of [[0.62, 0], [0.4, 0.75]]) { g.beginPath(); g.moveTo(0, 0.6); g.lineTo(0, -0.05); arrondi(g, e, ton(t)); g.fillStyle = ton(t); rond(g, 0, -0.62, e * 0.56); } g.beginPath(); g.moveTo(-0.07, 0.6); g.lineTo(-0.07, 0.3); arrondi(g, 0.1, ton(1)); },
  croissant(g) { // coup de lame
    for (const [k, t] of [[0, 0], [0.09, 0.55], [0.17, 1]]) { g.fillStyle = ton(t); g.beginPath(); g.moveTo(-0.95 + k * 1.6, -0.55 + k * 0.8); g.quadraticCurveTo(-0.15 + k * 0.4, 0.95 - k * 1.6, 0.96 - k * 1.4, 0.32); g.quadraticCurveTo(-0.05, 0.42 + k * 0.6, -0.95 + k * 1.6, -0.55 + k * 0.8); g.fill(); }
  },
  crocs(g) { // mâchoire du haut ; celle du bas est la même, retournée
    g.fillStyle = ton(0); g.beginPath(); g.moveTo(-0.95, 0.35); g.quadraticCurveTo(0, 1.05, 0.95, 0.35); g.lineTo(0.9, 0.02); g.lineTo(-0.9, 0.02); g.closePath(); g.fill();
    g.fillStyle = ton(1); for (const [x, l, e] of [[-0.68, 0.55, 0.16], [-0.36, 0.4, 0.15], [-0.06, 0.4, 0.15], [0.24, 0.4, 0.15], [0.62, 0.55, 0.17]]) { g.beginPath(); g.moveTo(x - e, 0.2); g.quadraticCurveTo(x - e * 0.8, -0.1, x, 0.15 - l * 1.4); g.quadraticCurveTo(x + e * 0.8, -0.1, x + e, 0.2); g.quadraticCurveTo(x, 0.34, x - e, 0.2); g.fill(); }
  },
  tache(g) { // boue, liquide renversé
    const r = alea(41); g.fillStyle = ton(0.15); pointes(g, 9, 0.8, 0.62, 0.5, 3); g.fill(); arrondi(g, 0.16, ton(0.15));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(), d = 0.78 + r() * 0.12; rond(g, Math.cos(a) * d, Math.sin(a) * d, 0.05 + r() * 0.05); }
    g.fillStyle = ton(1, 0.75); g.save(); g.translate(-0.16, 0.24); g.rotate(0.5); g.scale(1, 0.4); rond(g, 0, 0, 0.24); g.restore();
  },
  rayons(g) { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, l = i % 2 ? 0.72 : 0.98, e = i % 2 ? 0.05 : 0.085, d = g.createLinearGradient(Math.cos(a) * 0.2, Math.sin(a) * 0.2, Math.cos(a) * l, Math.sin(a) * l); d.addColorStop(0, ton(1)); d.addColorStop(1, ton(0, 0.2)); g.fillStyle = d; g.beginPath(); g.moveTo(Math.cos(a - e) * 0.24, Math.sin(a - e) * 0.24); g.lineTo(Math.cos(a - e) * l, Math.sin(a - e) * l); g.lineTo(Math.cos(a + e) * l, Math.sin(a + e) * l); g.lineTo(Math.cos(a + e) * 0.24, Math.sin(a + e) * 0.24); g.fill(); } },
  chevron(g) { for (const [e, t] of [[0.5, 0], [0.28, 0.9]]) for (const y of [-0.34, 0.2]) { g.beginPath(); g.moveTo(-0.5, y - 0.12); g.lineTo(0, y + 0.34); g.lineTo(0.5, y - 0.12); arrondi(g, e * 0.62, ton(t)); } },
  coche(g) { for (const [e, t] of [[0.56, 0], [0.34, 0.9]]) { g.beginPath(); g.moveTo(-0.6, 0.02); g.lineTo(-0.16, -0.44); g.lineTo(0.62, 0.48); arrondi(g, e, ton(t)); } },
  rate(g) { for (const [e, t] of [[0.5, 0], [0.28, 0.9]]) { g.beginPath(); g.moveTo(-0.5, -0.5); g.lineTo(0.5, 0.5); g.moveTo(-0.5, 0.5); g.lineTo(0.5, -0.5); arrondi(g, e, ton(t)); } },
  viseur(g) { for (const [e, t] of [[0.22, 0], [0.1, 1]]) { g.beginPath(); g.arc(0, 0, 0.6, 0, TAU); arrondi(g, e, ton(t)); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; g.beginPath(); g.moveTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42); g.lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86); arrondi(g, e, ton(t)); } } g.fillStyle = ton(1); rond(g, 0, 0, 0.09); },
  onde(g) { // trois arcs qui s'éloignent vers la droite
    [[0.35, 0.16, 1], [0.62, 0.14, 0.6], [0.88, 0.12, 0.1]].forEach(([r, e, t]) => { g.beginPath(); g.arc(-0.05, 0, r, -0.85, 0.85); arrondi(g, e, ton(t)); });
  },
  fissure(g) { const r = alea(88); for (let i = 0; i < 9; i++) { let a = i / 9 * TAU + r() * 0.4, x = Math.cos(a) * 0.08, y = Math.sin(a) * 0.08; const pts = [[x, y]]; for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 0.9; const l = 0.13 + r() * 0.12; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); } pts.forEach((q, k) => { if (!k) return; g.beginPath(); g.moveTo(...pts[k - 1]); g.lineTo(...q); arrondi(g, 0.1 - k * 0.018, ton(1 - k * 0.22)); }); } },
  foudre(g) { const d = [[0.18, 0.92], [-0.5, -0.02], [-0.06, 0.04], [-0.22, -0.92], [0.52, 0.18], [0.06, 0.14]]; g.fillStyle = ton(0); chemin(g, d); g.fill(); arrondi(g, 0.2, ton(0)); g.fillStyle = ton(1); chemin(g, d.map(([x, y]) => [x * 0.86, y * 0.86])); g.fill(); },
  goutte(g) { for (const [k, t] of [[1, 0], [0.74, 0.6]]) { g.fillStyle = ton(t); g.beginPath(); g.moveTo(0, 0.95 * k); g.bezierCurveTo(0.15 * k, 0.4 * k, 0.62 * k, 0.1 * k, 0.6 * k, -0.32 * k); g.arc(0, -0.32 * k, 0.6 * k, 0, Math.PI, true); g.bezierCurveTo(-0.62 * k, 0.1 * k, -0.15 * k, 0.4 * k, 0, 0.95 * k); g.fill(); } g.fillStyle = ton(1); rond(g, -0.2, -0.3, 0.12); },
  bulle(g) { g.beginPath(); g.arc(0, 0, 0.8, 0, TAU); arrondi(g, 0.16, ton(0)); g.fillStyle = ton(0.5, 0.25); rond(g, 0, 0, 0.78); g.beginPath(); g.arc(0, 0, 0.56, 1.9, 2.9); arrondi(g, 0.14, ton(1)); },
  verre(g) { g.fillStyle = ton(0.2); chemin(g, [[-0.7, -0.5], [-0.1, 0.9], [0.75, -0.2]]); g.fill(); arrondi(g, 0.1, ton(0.2)); g.fillStyle = ton(1); chemin(g, [[-0.42, -0.36], [-0.1, 0.55], [0.05, -0.28]]); g.fill(); },
  flammeche(g) { for (const [k, t, y] of [[1, 0, 0], [0.68, 0.55, -0.14], [0.4, 1, -0.26]]) { g.fillStyle = ton(t); g.beginPath(); g.moveTo(0.12 * k, 0.95 * k + y); g.bezierCurveTo(0.1 * k, 0.45 * k + y, 0.72 * k, 0.2 * k + y, 0.58 * k, -0.4 * k + y); g.bezierCurveTo(0.45 * k, -0.98 * k + y, -0.45 * k, -0.98 * k + y, -0.58 * k, -0.4 * k + y); g.bezierCurveTo(-0.66 * k, 0.02 * k + y, -0.3 * k, 0.12 * k + y, -0.28 * k, 0.5 * k + y); g.bezierCurveTo(-0.1 * k, 0.36 * k + y, 0.02 * k, 0.6 * k + y, 0.12 * k, 0.95 * k + y); g.fill(); } }
};
export const IMAGE = Object.fromEntries(Object.keys(DESSINS).map((k, i) => [k, i]));

let texture = null;
export function atlas() {
  if (texture) return texture;
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = P * COL; cv.height = P * LIG;
  Object.values(DESSINS).forEach((f, i) => {
    g.save();
    g.beginPath(); g.rect((i % COL) * P, Math.floor(i / COL) * P, P, P); g.clip();
    g.translate((i % COL + 0.5) * P, (Math.floor(i / COL) + 0.5) * P); g.scale(P * 0.47, -P * 0.47);
    f(g); g.restore();
  });
  texture = new T.CanvasTexture(cv);
  texture.flipY = false; texture.generateMipmaps = true; texture.minFilter = T.LinearMipmapLinearFilter; texture.anisotropy = 4;
  return texture;
}
