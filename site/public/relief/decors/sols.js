// PLATEAU : la planche de jeu. Une seule image peinte par le code (cases épaisses, marques au sol, cadre en bois, lettres)
// collée sur une seule forme (cases, biseau du cadre, côtés). Le sol reste clair et calme : les cases colorées du jeu passent dessus.
import { T, M, matiereJouet, borne } from '../style.js';
import { hasard, lire } from './outils.js';

export const BORD = 0.62, EPAIS = 0.5; // largeur du cadre, épaisseur de la planche
const LUMIERE = 0.72; // au soleil, une couleur écrite ici se voit telle quelle

const mixer = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), [u, v] = [p(a), p(b)]; return '#' + u.map((x, i) => Math.round(borne(x + (v[i] - x) * t, 0, 255)).toString(16).padStart(2, '0')).join(''); };
const teinter = (c, k) => mixer(c, k > 0 ? '#ffffff' : '#5a3418', Math.abs(k));
export const lettre = i => (i > 25 ? 'A' : '') + String.fromCharCode(65 + (i % 26));

// ---------- une case, selon la matière. (0, 0) = son coin ----------
function rr(g, x, y, l, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, l, h, r) : g.rect(x, y, l, h); }
function dalle(g, x, y, l, h, c, r = 0.05, e = 0.022) { // arête claire en haut à gauche, sombre en bas à droite : de l'épaisseur
  rr(g, x, y, l, h, r); g.fillStyle = teinter(c, -0.2); g.fill();
  rr(g, x, y, l - e, h - e, r); g.fillStyle = teinter(c, 0.5); g.fill();
  rr(g, x + e, y + e, l - 2 * e, h - 2 * e, r * 0.8); g.fillStyle = c; g.fill();
}
const J = 0.014; // joint
const CASES = {
  beton(g, c, h) { dalle(g, J, J, 1 - 2 * J, 1 - 2 * J, c); g.fillStyle = teinter(c, -0.1); for (let i = 0; i < 5; i++) g.fillRect(0.1 + h(i) * 0.8, 0.1 + h(i + 9) * 0.8, 0.03, 0.03); if (h(3) > 0.86) { g.strokeStyle = teinter(c, -0.2); g.lineWidth = 0.018; g.beginPath(); g.moveTo(0.1, 0.2 + h(4) * 0.3); g.lineTo(0.35, 0.4); g.lineTo(0.45, 0.38); g.lineTo(0.62, 0.62); g.stroke(); } },
  dalles(g, c, h) { dalle(g, J, J, 1 - 2 * J, 1 - 2 * J, c, 0.06, 0.026); if (h(1) > 0.55) { g.fillStyle = teinter(c, h(2) > 0.5 ? -0.07 : 0.3); rr(g, 0.14, 0.14, 0.72, 0.72, 0.05); g.fill(); } },
  planches(g, c, h, p) { g.save(); if (p) { g.translate(1, 0); g.rotate(Math.PI / 2); } for (let i = 0; i < 3; i++) { const q = teinter(c, (h(i) - 0.55) * 0.16); dalle(g, J, i / 3 + J * 0.7, 1 - 2 * J, 1 / 3 - J * 1.4, q, 0.03, 0.02); g.strokeStyle = teinter(c, -0.1); g.lineWidth = 0.012; g.beginPath(); g.moveTo(0.14, i / 3 + 0.12 + h(i + 5) * 0.08); g.bezierCurveTo(0.4, i / 3 + 0.08, 0.6, i / 3 + 0.24, 0.88, i / 3 + 0.17); g.stroke(); g.fillStyle = teinter(c, -0.28); for (const x of [0.07, 0.93]) { g.beginPath(); g.arc(x, i / 3 + 0.165, 0.015, 0, 7); g.fill(); } } g.restore(); },
  paves(g, c, h) { for (let i = 0; i < 4; i++) dalle(g, (i & 1) / 2 + J, (i >> 1) / 2 + J, 0.5 - 2 * J, 0.5 - 2 * J, teinter(c, (h(i) - 0.5) * 0.14), 0.1, 0.024); },
  carrelage(g, c, h) { for (let i = 0; i < 4; i++) dalle(g, (i & 1) / 2 + (i & 1 ? 0.006 : J), (i >> 1) / 2 + (i >> 1 ? 0.006 : J), 0.5 - J - 0.006, 0.5 - J - 0.006, teinter(c, (h(i) - 0.5) * 0.07), 0.03, 0.018); },
  marbre(g, c, h, p) { dalle(g, J, J, 1 - 2 * J, 1 - 2 * J, c, 0.03, 0.022); g.strokeStyle = teinter(c, p ? 0.45 : -0.09); g.lineWidth = 0.025; g.beginPath(); g.moveTo(0.05, 0.2 + h(1) * 0.5); g.bezierCurveTo(0.3, h(2), 0.55, 0.9 * h(3), 0.95, 0.2 + h(4) * 0.6); g.stroke(); },
  moquette(g, c, h) { rr(g, J * 0.6, J * 0.6, 1 - 1.2 * J, 1 - 1.2 * J, 0.03); g.fillStyle = c; g.fill(); for (let i = 0; i < 16; i++) { g.fillStyle = teinter(c, h(i) > 0.5 ? 0.35 : -0.09); g.fillRect(0.06 + h(i + 20) * 0.84, 0.06 + h(i + 40) * 0.84, 0.045, 0.022); } },
  gravier(g, c, h) { dalle(g, J, J, 1 - 2 * J, 1 - 2 * J, c, 0.08, 0.018); for (let i = 0; i < 13; i++) { g.fillStyle = teinter(c, h(i) > 0.5 ? 0.42 : -0.13); g.beginPath(); g.ellipse(0.1 + h(i + 20) * 0.8, 0.1 + h(i + 40) * 0.8, 0.035 + h(i + 3) * 0.02, 0.028, h(i) * 3, 0, 7); g.fill(); } },
  terre(g, c, h) { dalle(g, J, J, 1 - 2 * J, 1 - 2 * J, c, 0.12, 0.02); g.fillStyle = teinter(c, -0.07); g.beginPath(); g.ellipse(0.3 + h(1) * 0.4, 0.3 + h(2) * 0.4, 0.2 + h(3) * 0.14, 0.12 + h(4) * 0.1, h(5) * 3, 0, 7); g.fill(); for (let i = 0; i < 3; i++) { g.fillStyle = teinter(c, i ? 0.4 : -0.18); g.beginPath(); g.arc(0.12 + h(i + 20) * 0.76, 0.12 + h(i + 40) * 0.76, 0.022, 0, 7); g.fill(); } },
  papier(g, c) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); g.fillStyle = '#cfe4e2'; for (const k of [0.25, 0.5, 0.75]) { g.fillRect(k - 0.006, 0, 0.012, 1); g.fillRect(0, k - 0.006, 1, 0.012); } g.fillStyle = '#93c2c4'; g.fillRect(0, 0, 1, 0.026); g.fillRect(0, 0, 0.026, 1); }
};

// ---------- marques propres à chaque lieu ----------
const trait = (g, c, l, a = 1, tirets = []) => { g.strokeStyle = c; g.lineWidth = l; g.globalAlpha = a; g.setLineDash(tirets); g.lineCap = tirets.length ? 'butt' : 'round'; g.lineJoin = 'round'; };
const ligne = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const cercle = (g, x, y, r, a = 0, b = 6.2832) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const mot = (g, t, x, y, h, c, a = 1, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a; g.fillStyle = c; g.font = `900 ${h}px "JB Titre","Arial Black",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, h * 0.04); g.restore(); };
const hachures = (g, x, y, l, h, c, c2, a = 1, pas = 0.24) => { g.save(); g.globalAlpha = a; g.beginPath(); g.rect(x, y, l, h); g.clip(); g.fillStyle = c; g.fillRect(x, y, l, h); g.fillStyle = c2; for (let i = -h - 1; i < l + 1; i += pas * 2) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + pas, y + h); g.lineTo(x + i + pas + h, y); g.lineTo(x + i + h, y); g.fill(); } g.restore(); };
const parking = (g, t, c) => { trait(g, t.sol.trait, 0.07, 0.8); for (const v of c.vehicules || []) { const e = 0.03; g.beginPath(); rr(g, v.x - e, v.y - e, v.w + 2 * e, v.h + 2 * e, 0.08); g.stroke(); } };
const etoile = (g, x, y, r1, r2, n, rot = 0) => { g.beginPath(); for (let i = 0; i < 2 * n; i++) { const a = rot + i * Math.PI / n, r = i % 2 ? r2 : r1; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.closePath(); };
const rails = (g, x0, y0, l, vertical, c = '#a88f78') => { g.save(); g.translate(x0, y0); if (vertical) { g.rotate(Math.PI / 2); g.scale(1, -1); } g.globalAlpha = 0.5; g.fillStyle = '#b98f5e'; for (let i = 0.12; i < l; i += 0.25) { rr(g, i - 0.055, -0.4, 0.11, 0.8, 0.03); g.fill(); } g.globalAlpha = 0.75; for (const s of [-0.26, 0.26]) { g.fillStyle = c; g.fillRect(0, s - 0.035, l, 0.07); g.fillStyle = '#fff4dc'; g.fillRect(0, s - 0.035, l, 0.022); } g.restore(); };
// passages : trou d'une ou deux cases entre deux murs alignés
function passages(c) {
  const S = new Set(c.murs), out = [];
  for (const k of c.murs) { const [s, x, y] = k.split(','), dx = s === 'h' ? 1 : 0, dy = 1 - dx; for (const n of [1, 2]) if (![...Array(n)].some((_, i) => S.has(`${s},${+x + dx * (i + 1)},${+y + dy * (i + 1)}`)) && S.has(`${s},${+x + dx * (n + 1)},${+y + dy * (n + 1)}`)) { out.push({ s, x: +x + dx, y: +y + dy, n }); break; } }
  return out;
}
const DECORS = {
  hangar(g, c, t) {
    const cx = c.x0 + c.w / 2, cy = c.y0 + c.h / 2;
    mot(g, '17', cx + 0.4, cy + 1.9, 2.6, t.sol.trait, 0.32);
    parking(g, t, c);
    for (const p of passages(c)) { const e = 0.17; p.s === 'h' ? hachures(g, p.x + 0.04, p.y - e, p.n - 0.08, 2 * e, t.sol.trait, '#6b6257', 0.6, 0.12) : hachures(g, p.x - e, p.y + 0.04, 2 * e, p.n - 0.08, t.sol.trait, '#6b6257', 0.6, 0.12); }
    trait(g, '#8d7c66', 0.15, 0.13); for (const d of [0, 0.62]) { g.beginPath(); g.moveTo(cx - 5 + d, cy + 0.6); g.bezierCurveTo(cx - 3 + d, cy + 2.6, cx - 1, cy + 1.7 + d, cx + 2.5, cy + 2.2 + d); g.stroke(); }
    g.fillStyle = '#8d7c66'; for (const [x, y, r] of [[-1.4, -0.9, 0.42], [3.1, 0.4, 0.3], [-4.6, 3, 0.36]]) { g.globalAlpha = 0.13; g.beginPath(); g.ellipse(cx + x, cy + y, r, r * 0.7, 0.4, 0, 7); g.ellipse(cx + x + r, cy + y + 0.2, r * 0.4, r * 0.3, 0, 0, 7); g.fill(); }
  },
  entrepot(g, c, t) {
    trait(g, t.sol.trait, 0.09, 0.7); const y = c.y0 + c.h / 2; for (const d of [-0.98, 0.98]) ligne(g, [c.x0 + 0.1, y + d], [c.x0 + c.w - 0.1, y + d]);
    trait(g, t.sol.trait, 0.13, 0.55); for (let x = c.x0 + 2.5; x < c.x0 + c.w - 1; x += 4) ligne(g, [x - 0.3, y - 0.35], [x + 0.1, y], [x - 0.3, y + 0.35]);
    parking(g, t, c);
  },
  complexe(g, c, t) { // quatre quartiers : la cour pavée, le bâtiment, le hall, l'aile
    trait(g, t.sol.trait, 0.09, 0.6); for (const [a, b, d, e] of [[9.5, 11, 22.5, 11], [9.5, 19, 22.5, 19]]) ligne(g, [a, b], [d, e]);
    mot(g, '1', 18.5, 3.5, 2, t.sol.trait, 0.3); mot(g, '2', 15.5, 15, 2.6, t.sol.trait, 0.3); mot(g, '3', 19.5, 24.6, 2, t.sol.trait, 0.3); mot(g, '4', 31.5, 15.2, 2, t.sol.trait, 0.3); parking(g, t, c);
  },
  carrefour(g, c, t) {
    const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2, zebre = (a, b, l, h, v) => { g.globalAlpha = 0.85; g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { rr(g, a + (v ? 0.06 : 0.09 + i * 0.5), b + (v ? 0.09 + i * 0.5 : 0.06), v ? l - 0.12 : 0.3, v ? 0.3 : h - 0.12, 0.04); g.fill(); } };
    const loin = c.w > 11 ? 4 : 3;
    zebre(x - 1, y - loin - 1, 2, 1); zebre(x - 1, y + loin, 2, 1); zebre(x - loin - 1, y - 1, 1, 2, 1); zebre(x + loin, y - 1, 1, 2, 1);
    trait(g, '#ffffff', 0.08, 0.75, [0.42, 0.3]); ligne(g, [x, c.y0], [x, y - loin - 1.1]); ligne(g, [x, c.y0 + c.h], [x, y + loin + 1.1]); ligne(g, [c.x0, y], [x - loin - 1.1, y]); ligne(g, [c.x0 + c.w, y], [x + loin + 1.1, y]);
    trait(g, '#ffffff', 0.1, 0.55); cercle(g, x, y, 1.15);
  },
  voies(g, c, t) {
    const l = c.w / 3; for (let i = 0; i < 3; i++) rails(g, c.x0 + l * (i + 0.5), c.y0, c.h, true);
    trait(g, t.sol.trait, 0.09, 0.75, [0.36, 0.2]); for (const i of [1, 2]) for (const s of [-0.3, 0.3]) ligne(g, [c.x0 + l * i + s, c.y0 + 0.1], [c.x0 + l * i + s, c.y0 + c.h - 0.1]);
    for (let i = 0; i < 3; i++) for (const y of [2.5, c.h - 2.5]) { g.globalAlpha = 0.9; g.fillStyle = t.sol.a; g.beginPath(); g.arc(c.x0 + l * (i + 0.5), c.y0 + y, 0.4, 0, 7); g.fill(); mot(g, i + 1, c.x0 + l * (i + 0.5), c.y0 + y, 0.62, '#3c876e', 0.85); }
  },
  gare(g, c, t) { for (const y of [2.5, c.h - 2.5]) rails(g, c.x0, c.y0 + y, c.w); rails(g, c.x0, c.y0 + c.h / 2, c.w); trait(g, t.sol.trait, 0.09, 0.7, [0.36, 0.2]); for (const y of [3.6, c.h - 3.6]) ligne(g, [c.x0 + 0.1, c.y0 + y], [c.x0 + c.w - 0.1, c.y0 + y]); parking(g, t, c); },
  place(g, c, t) {
    const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2;
    trait(g, '#fffaf0', 0.2, 0.5); for (const r of [3.35, 5.2]) cercle(g, x, y, r); trait(g, t.sol.trait, 0.12, 0.45); for (const r of [2, 3.55, 5.4]) cercle(g, x, y, r);
    g.globalAlpha = 0.42; g.fillStyle = t.sol.trait; etoile(g, x, y, 1.9, 0.72, 8); g.fill(); g.globalAlpha = 0.75; g.fillStyle = '#fff3d6'; etoile(g, x, y, 1.45, 0.6, 8, Math.PI / 8); g.fill(); g.globalAlpha = 0.8; g.fillStyle = '#f6cd7a'; g.beginPath(); g.arc(x, y, 0.55, 0, 7); g.fill();
  },
  recre(g, c, t) {
    const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2, W = '#ffffff';
    trait(g, W, 0.09, 0.8); g.strokeRect(c.x0 + 0.5, c.y0 + 0.5, c.w - 1, c.h - 1); ligne(g, [c.x0 + 0.5, y], [x - 2.7, y]); ligne(g, [x + 2.7, y], [c.x0 + c.w - 0.5, y]); cercle(g, x, y, 2.9);
    // marelle, soleil et bonhomme à la craie
    trait(g, W, 0.06, 0.9); const mx = c.x0 + 5.55, my = c.y0 + c.h - 1; [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3]].forEach(([a, b], i) => { g.strokeRect(mx + a * 0.62, my - b * 0.62, 0.62, 0.62); mot(g, i + 1, mx + a * 0.62 + 0.31, my - b * 0.62 + 0.31, 0.36, W, 0.9); });
    const sx = c.x0 + 9.2, sy = c.y0 + 1.3; trait(g, '#ffd98a', 0.08, 0.95); cercle(g, sx, sy, 0.3); for (let i = 0; i < 8; i++) { const a = i * 0.785; ligne(g, [sx + Math.cos(a) * 0.42, sy + Math.sin(a) * 0.42], [sx + Math.cos(a) * 0.62, sy + Math.sin(a) * 0.62]); }
    trait(g, '#ffb9a0', 0.06, 0.9); const fx = c.x0 + 6.5, fy = c.y0 + 3.4; for (let i = 0; i < 5; i++) { const a = i * 1.257; cercle(g, fx + Math.cos(a) * 0.2, fy + Math.sin(a) * 0.2, 0.13); } parking(g, t, c);
  },
  colline(g, c, t) {
    const h = (i, j) => hasard(i, j, 7);
    for (let i = 0; i < c.w * c.h * 0.5; i++) { const x = c.x0 + h(i, 1) * c.w, y = c.y0 + h(i, 2) * c.h; g.globalAlpha = 0.75; if (i % 6) { trait(g, i % 2 ? '#9cc766' : '#b6d481', 0.04, 0.75); for (const d of [-0.07, 0, 0.07]) ligne(g, [x + d * 0.5, y], [x + d * 1.4, y - 0.13 + Math.abs(d)]); } else { g.fillStyle = ['#fff8e6', '#ffd675', '#ffb79a'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 0.055, y + Math.sin(k * 1.257) * 0.055, 0.04, 0, 7); g.fill(); } g.fillStyle = '#eba63a'; g.beginPath(); g.arc(x, y, 0.03, 0, 7); g.fill(); } }
    trait(g, '#fff6dc', 0.5, 0.35, [0.02, 0.8]); g.lineCap = 'round'; for (const k of c.escaliers || []) { const [x, y] = lire(k), dx = Math.sign(x + 0.5 - c.x0 - c.w / 2), dy = Math.abs(x + 0.5 - c.x0 - c.w / 2) > 1 ? 0 : Math.sign(y + 0.5 - c.y0 - c.h / 2); ligne(g, [x + 0.5 + (dy ? 0 : dx), y + 0.5 + dy], [x + 0.5 + (dy ? 0 : dx * 3.6), y + 0.5 + dy * 3.6]); }
  },
  chantier(g, c, t) {
    trait(g, '#b98a4c', 0.16, 0.16, [0.12, 0.07]); const x = c.x0 + c.w / 2; for (const d of [0, 0.7]) { g.beginPath(); g.moveTo(c.x0 + 1 + d, c.y0 + c.h); g.bezierCurveTo(c.x0 + 2 + d, c.y0 + 10, c.x0 + 4, c.y0 + 11 + d, c.x0 + 5.4, c.y0 + 11.2 + d); g.bezierCurveTo(x + 2, c.y0 + 12 + d, x + 3 + d, c.y0 + 6, x + 3.2 + d, c.y0); g.stroke(); }
    trait(g, '#ffffff', 0.07, 0.65, [0.3, 0.2]); g.strokeRect(c.x0 + 4.5, c.y0 + 5.5, 6, 4);
  },
  dessin(g, c, t) {
    trait(g, '#e59a5c', 0.05, 0.55); ligne(g, [c.x0 + 0.65, c.y0], [c.x0 + 0.65, c.y0 + c.h]); trait(g, t.sol.trait, 0.045, 0.45);
    const x = c.x0 + c.w * 0.5, y = c.y0 + c.h * 0.5; cercle(g, x, y, 1.4); ligne(g, [x - 1.7, y], [x + 1.7, y]); ligne(g, [x, y - 1.7], [x, y + 1.7]); etoile(g, c.x0 + c.w - 1.6, c.y0 + c.h - 1.5, 0.42, 0.17, 5); g.stroke(); g.beginPath(); for (let i = 0; i < 26; i++) g.lineTo(c.x0 + 1.7 + Math.cos(i * 0.6) * i * 0.022, c.y0 + 1.6 + Math.sin(i * 0.6) * i * 0.022); g.stroke();
    ligne(g, [c.x0 + 2.4, c.y0 + c.h - 1.3], [c.x0 + 4.1, c.y0 + c.h - 1.9]); ligne(g, [c.x0 + 3.75, c.y0 + c.h - 2.05], [c.x0 + 4.1, c.y0 + c.h - 1.9], [c.x0 + 3.85, c.y0 + c.h - 1.6]);
  },
  quais(g, c, t) { trait(g, '#ffffff', 0.1, 0.7, [0.5, 0.3]); ligne(g, [c.x0 + 0.25, c.y0 + 0.25], [c.x0 + c.w - 0.25, c.y0 + 0.25], [c.x0 + c.w - 0.25, c.y0 + c.h - 0.25], [c.x0 + 0.25, c.y0 + c.h - 0.25], [c.x0 + 0.25, c.y0 + 0.25]); g.globalAlpha = 0.13; g.fillStyle = '#3f9fa6'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(c.x0 + hasard(i, 1) * c.w, c.y0 + hasard(i, 2) * c.h, 0.7, 0.4, i, 0, 7); g.fill(); } parking(g, t, c); },
  bureaux(g, c, t) { const y = c.y0 + c.h / 2; g.globalAlpha = 0.5; g.fillStyle = t.sol.trait; g.fillRect(c.x0, y - 0.62, c.w, 0.07); g.fillRect(c.x0, y + 0.55, c.w, 0.07); g.globalAlpha = 0.22; g.fillRect(c.x0, y - 0.5, c.w, 1); },
  labo(g, c, t) { trait(g, t.sol.trait, 0.1, 0.65); const x = c.x0 + 11, y = c.y0 + 7; cercle(g, x, y, 1.5); g.globalAlpha = 0.4; g.fillStyle = t.sol.trait; for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.57; g.beginPath(); g.moveTo(x + Math.cos(a - 0.5) * 0.4, y + Math.sin(a - 0.5) * 0.4); g.arc(x, y, 1.25, a - 0.5, a + 0.5); g.arc(x, y, 0.4, a + 0.5, a - 0.5, true); g.fill(); } g.beginPath(); g.arc(x, y, 0.24, 0, 7); g.fill(); trait(g, t.sol.trait, 0.08, 0.6); ligne(g, [c.x0, y - 0.95], [c.x0 + 8.9, y - 0.95]); ligne(g, [c.x0, y + 0.95], [c.x0 + 8.9, y + 0.95]); },
  infirmerie(g, c, t) { const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2; g.globalAlpha = 0.3; g.fillStyle = t.sol.trait; rr(g, x - 0.45, y - 1.35, 0.9, 2.7, 0.12); g.fill(); rr(g, x - 1.35, y - 0.45, 2.7, 0.9, 0.12); g.fill(); trait(g, t.sol.trait, 0.09, 0.55); g.strokeRect(c.x0 + 0.5, c.y0 + 0.5, c.w - 1, c.h - 1); },
  securite(g, c, t) { const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2; trait(g, t.sol.trait, 0.1, 0.55); for (const r of [1, 1.7]) cercle(g, x, y, r); for (let i = 0; i < 4; i++) { const a = i * 1.571; ligne(g, [x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4], [x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2]); } hachures(g, c.x0 + 0.06, c.y0 + 0.06, c.w - 0.12, 0.2, t.sol.trait, '#66745f', 0.55); hachures(g, c.x0 + 0.06, c.y0 + c.h - 0.26, c.w - 0.12, 0.2, t.sol.trait, '#66745f', 0.55); },
  cour(g, c, t) { const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2; trait(g, t.sol.trait, 0.14, 0.75); cercle(g, x, y, 1.6); mot(g, 'H', x, y, 2, t.sol.trait, 0.7); parking(g, t, c); },
  hall(g, c, t) { const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2; g.globalAlpha = 0.33; g.fillStyle = '#c98642'; rr(g, x - 1, c.y0, 2, c.h, 0.05); g.fill(); rr(g, c.x0, y - 1, c.w, 2, 0.05); g.fill(); trait(g, '#f7cf7f', 0.07, 0.95); for (const s of [-0.84, 0.84]) { ligne(g, [x + s, c.y0], [x + s, y - 0.84], [s < 0 ? c.x0 : c.x0 + c.w, y - 0.84]); ligne(g, [x + s, c.y0 + c.h], [x + s, y + 0.84], [s < 0 ? c.x0 : c.x0 + c.w, y + 0.84]); } g.globalAlpha = 0.9; g.fillStyle = '#f7cf7f'; etoile(g, x, y, 0.8, 0.34, 5); g.fill(); },
  serveurs(g, c, t) { trait(g, t.sol.trait, 0.07, 0.6); const x = c.x0 + c.w / 2, y = c.y0 + c.h / 2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const d of [0, 0.3]) { ligne(g, [x + a * (1.4 + d), y + b * 0.6], [x + a * (2.2 + d), y + b * 1.6], [x + a * (2.2 + d), y + b * 3.2], [x + a * (3.4 + d), y + b * 4.4]); cercle(g, x + a * (3.4 + d) + a * 0.08, y + b * 4.4 + b * 0.08, 0.09); } }
};

// ---------- l'image du plateau ----------
export function peindrePlateau(c, t, finesse = 2048) {
  const L = c.w + 2 * BORD, H = c.h + 2 * BORD, P = Math.min(128, finesse / Math.max(L, H)), cv = document.createElement('canvas');
  cv.width = Math.round(L * P); cv.height = Math.round(H * P);
  const g = cv.getContext('2d'), S = t.sol, { x0, y0, w, h } = c;
  g.setTransform(cv.width / L, 0, 0, cv.height / H, 0, 0);
  // cadre : bois veiné, coupe d'onglet, filet clair
  g.fillStyle = t.cadre.bois; g.fillRect(0, 0, L, H);
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate(k % 2 ? (k === 1 ? L : 0) : 0, k % 2 ? 0 : k ? H : 0); if (k % 2) g.rotate(Math.PI / 2), k === 3 && g.scale(1, -1); else if (k) g.scale(1, -1);
    const l = k % 2 ? H : L; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.lineTo(l - BORD, BORD); g.lineTo(BORD, BORD); g.clip();
    for (let i = 0; i < 7; i++) { g.strokeStyle = teinter(t.cadre.bois, i % 2 ? 0.16 : -0.16); g.lineWidth = 0.012 + hasard(i, k) * 0.02; g.beginPath(); const y = 0.05 + i * 0.09; g.moveTo(0, y); for (let x = 0; x < l; x += 2) g.bezierCurveTo(x + 0.6, y + hasard(i, x) * 0.05, x + 1.4, y - hasard(x, i) * 0.05, x + 2, y); g.stroke(); }
    g.strokeStyle = t.cadre.clair; g.lineWidth = 0.05; g.globalAlpha = 0.9; ligne(g, [0.06, 0.06], [l - 0.06, 0.06]); g.globalAlpha = 0.75; g.lineWidth = 0.035; ligne(g, [BORD - 0.09, BORD - 0.09], [l - BORD + 0.09, BORD - 0.09]); g.restore();
  }
  g.strokeStyle = teinter(t.cadre.bois, -0.35); g.lineWidth = 0.02; for (const [x, y, a, b] of [[0, 0, 1, 1], [L, 0, -1, 1], [0, H, 1, -1], [L, H, -1, -1]]) ligne(g, [x, y], [x + a * BORD, y + b * BORD]);
  // lettres et numéros, creusés puis peints
  const F = 0.47; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${F}px "JB Titre","Arial Black",sans-serif`;
  const grave = (q, x, y) => { g.fillStyle = teinter(t.cadre.bois, -0.5); g.fillText(q, x + 0.018, y + 0.042); g.fillStyle = '#fff6e0'; g.fillText(q, x, y + 0.012); };
  for (let i = 0; i < w; i++) for (const y of [BORD / 2, H - BORD / 2]) grave(lettre(i), BORD + i + 0.5, y);
  for (let i = 0; i < h; i++) for (const x of [BORD / 2, L - BORD / 2]) grave(i + 1, x, BORD + i + 0.5);
  // cases
  g.save(); g.beginPath(); g.rect(BORD, BORD, w, h); g.clip(); g.translate(BORD - x0, BORD - y0);
  g.fillStyle = S.joint; g.fillRect(x0, y0, w, h);
  const quartier = c.mission?.id === 'grande' || (w === 36 && h === 30) ? (x, y) => x < 9 ? ['paves', '#efe3c8', '#e6d6b2'] : x >= 23 ? (y < 10 ? ['dalles', '#ece6d2', '#e0d9c0'] : y < 20 ? ['carrelage', '#eff3e9', '#e2ece0'] : ['planches', '#f0dcb4', '#e6cea0']) : y < 10 ? null : y < 20 ? ['marbre', '#f7efe0', '#ecd9b8'] : ['moquette', '#e9e6cd', '#dfdcbd'] : () => null;
  const route = S.decor === 'carrefour' ? (x, y) => { const a = Math.abs(x + 0.5 - x0 - w / 2) < 1, b = Math.abs(y + 0.5 - y0 - h / 2) < 1; return a || b; } : () => false, piece = S.decor === 'recre' ? (x, y) => x - x0 > 5 && x - x0 < 10 && y - y0 > 4 && y - y0 < 9 : () => false;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const p = (x + y) & 1, r = route(x, y), q = quartier(x, y), n = i => hasard(x, y, i), cl = r ? (p ? S.route2 : S.route) : piece(x, y) ? (p ? '#eec896' : '#f5d6a8') : q ? q[1 + p] : p ? S.b : S.a;
    g.save(); g.translate(x, y); g.globalAlpha = 1; CASES[r ? 'gravier' : piece(x, y) ? 'planches' : q ? q[0] : S.type](g, teinter(cl, (n(99) - 0.5) * 0.05), n, p); g.restore();
  }
  g.save(); DECORS[S.decor]?.(g, c, t); g.restore(); g.globalAlpha = 1; g.setLineDash([]);
  // bords des trous : bande de danger, on la voit de loin
  if (c.trous) for (const k of c.trous) { const [x, y] = lire(k), e = 0.13; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!c.trous.has(x + dx + ',' + (y + dy))) dx ? hachures(g, dx > 0 ? x + 1 : x - e, y - 0.02, e, 1.04, '#ffc62e', '#4a4453', 0.95, 0.1) : hachures(g, x - 0.02, dy > 0 ? y + 1 : y - e, 1.04, e, '#ffc62e', '#4a4453', 0.95, 0.1); }
  // terre foulée et mousse au pied des buttes
  if (c.hauteurs) for (const k of c.hauteurs) { const [x, y] = lire(k); g.globalAlpha = 0.35; g.fillStyle = '#8fbf5e'; rr(g, x - 0.12, y - 0.12, 1.24, 1.24, 0.2); g.fill(); g.globalAlpha = 1; }
  // départs : un tapis clair en tirets, avec des semelles
  for (const z of Object.values(c.zones || {}).flat()) { trait(g, '#ffffff', 0.09, 0.95, [0.24, 0.14]); rr(g, z.x + 0.12, z.y + 0.12, z.w - 0.24, z.h - 0.24, 0.16); g.stroke(); g.globalAlpha = 0.4; g.fillStyle = '#ffffff'; g.fill(); g.setLineDash([]); }
  for (const [nom, z] of Object.entries(c.sites || {})) site(g, nom, z);
  // l'ombre du cadre sur les cases du bord
  g.globalAlpha = 1; for (const [a, b, l, k, d, e] of [[x0, y0, w, 0.3, 0, 1], [x0, y0, 0.22, h, 1, 0], [x0 + w - 0.12, y0, 0.12, h, -1, 0], [x0, y0 + h - 0.2, w, 0.2, 0, -1]]) { const q = d ? g.createLinearGradient(d > 0 ? a : a + l, 0, d > 0 ? a + l : a, 0) : g.createLinearGradient(0, e > 0 ? b : b + k, 0, e > 0 ? b + k : b); q.addColorStop(0, 'rgba(92,52,20,.3)'); q.addColorStop(1, 'rgba(92,52,20,0)'); g.fillStyle = q; g.fillRect(a, b, l, k); }
  g.restore();
  return cv;
}
// site de la bombe : pourtour rayé (c'est là qu'on peut la poser) et grande lettre au pochoir
function site(g, nom, z) {
  const c = '#e0702a', e = 0.15, m = 0.05, x = z.x + m, y = z.y + m, l = z.w - 2 * m, h = z.h - 2 * m;
  g.save(); g.globalAlpha = 0.18; g.fillStyle = '#ffb45e'; g.fillRect(x, y, l, h);
  hachures(g, x, y, l, e, c, '#fff1d6', 0.92, 0.13); hachures(g, x, y + h - e, l, e, c, '#fff1d6', 0.92, 0.13); hachures(g, x, y, e, h, c, '#fff1d6', 0.92, 0.13); hachures(g, x + l - e, y, e, h, c, '#fff1d6', 0.92, 0.13);
  const r = Math.min(z.w, z.h) * 0.36, cx = z.x + z.w / 2, cy = z.y + z.h / 2;
  trait(g, c, r * 0.17, 0.88); for (let i = 0; i < 4; i++) cercle(g, cx, cy, r, i * 1.571 + 0.13, i * 1.571 + 1.44);
  g.lineCap = 'butt'; mot(g, nom, cx, cy + r * 0.02, r * 1.35, c, 0.92); g.restore();
}

// ---------- la forme : cases (sans les trous ni la boue), biseau du cadre, côtés ----------
export function formePlateau(c) {
  const { x0, y0, w, h, trous, boues } = c, P = [], N = [], U = [], K = [], L = w + 2 * BORD, H = h + 2 * BORD;
  const v = (x, y, z, n, k) => { P.push(x, y, z); N.push(...n); U.push((x - x0 + BORD) / L, 1 - (z - y0 + BORD) / H); K.push(k, k, k); };
  const quad = (a, b, d, e, na, nb, k = 1) => { for (const [q, n] of [[a, na], [b, na], [d, nb], [a, na], [d, nb], [e, nb]]) v(...q, n, k); }, haut = [0, 1, 0];
  for (let y = y0; y < y0 + h; y++) for (let x = x0, a = x0; x <= x0 + w; x++) { const k = x + ',' + y; if (x === x0 + w || trous?.has(k) || boues?.has(k)) { if (x > a) quad([a, 0, y + 1], [x, 0, y + 1], [x, 0, y], [a, 0, y], haut, haut); a = x + 1; } }
  const prof = [[0, 0], [0.025, 0.07], [0.085, 0.1], [BORD - 0.09, 0.1], [BORD - 0.025, 0.07], [BORD, 0], [BORD, -EPAIS]], nor = prof.map((_, i) => { const [a, b] = [prof[Math.max(0, i - 1)], prof[Math.min(prof.length - 1, i + 1)]], u = b[0] - a[0], t = b[1] - a[1], l = Math.hypot(u, t); return [-t / l, u / l]; });
  nor[2] = [-0.2, 0.98]; nor[3] = [0.2, 0.98]; nor[5] = [0.9, 0.44];
  for (let s = 0; s < 4; s++) for (let i = 0; i < prof.length - 1; i++) {
    const [o, y] = prof[i], [o2, y2] = prof[i + 1], pt = (o, y, f) => s === 0 ? [f ? x0 + w + o : x0 - o, y, y0 + h + o] : s === 1 ? [f ? x0 - o : x0 + w + o, y, y0 - o] : s === 2 ? [x0 + w + o, y, f ? y0 - o : y0 + h + o] : [x0 - o, y, f ? y0 + h + o : y0 - o];
    const nn = ([a, b]) => s === 0 ? [0, b, a] : s === 1 ? [0, b, -a] : s === 2 ? [a, b, 0] : [-a, b, 0], cote = i === prof.length - 2;
    quad(pt(o2, y2, 0), pt(o2, y2, 1), pt(o, y, 1), pt(o, y, 0), nn(cote ? [1, 0] : nor[i + 1]), nn(cote ? [1, 0] : nor[i]), cote ? 0.72 : 1);
  }
  const g = new T.BufferGeometry(), n = P.length / 3;
  for (const [nom, l, k] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3], ['matiere', Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 0 : 0.12)), 2]]) g.setAttribute(nom, new T.Float32BufferAttribute(l, k));
  return g;
}
export function plateau(c, t, finesse) {
  const image = new T.CanvasTexture(peindrePlateau(c, t, finesse));
  image.colorSpace = T.SRGBColorSpace; image.anisotropy = 8;
  const m = new T.Mesh(formePlateau(c), matiereJouet({ map: image, lisere: 0.1, color: new T.Color(LUMIERE, LUMIERE, LUMIERE) }));
  m.receiveShadow = true;
  // les lettres attendent la police du jeu : on repeint une fois quand elle arrive
  const police = '900 20px "JB Titre"';
  if (document.fonts && !document.fonts.check(police)) document.fonts.load(police).then(() => { if (m.userData.fini) return; image.image = peindrePlateau(c, t, finesse); image.needsUpdate = true; }, () => {});
  m.userData.liberer = () => { m.userData.fini = true; image.dispose(); m.material.dispose(); };
  return m;
}
