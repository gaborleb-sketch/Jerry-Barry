// ANIMATIONS : chaque geste écrit une pose. Principes du dessin animé : on se ramasse avant (anticipation), on dépasse, on revient.
// p = pose à remplir, u = avancement de 0 à 1 (ou secondes pour les allures), o = le personnage, a = { angle, ... }
import { borne, mele, elan, cloche } from './style.js';
import { REPOS, melanger, place, etapes, poings } from './pose.js';
import { GESTES_ARMES } from './animations-armes.js';
export { REPOS, melanger };

export const DUREES = { choisi: 520, tir: 640, poing: 460, dopage: 700, couteau: 490, garde: 700, lancer: 720, touche: 460, armure: 620, aveugle: 1260, ramasse: 720, pose: 1150, desamorce: 1150, victoire: 1500, mort: 1050, souffle: 1050, brule: 1050, recharge: 800, soin: 800, taser: 700 };

export const ANIMS = {
  // ---------- allures (u en secondes) ----------
  repos(p, u, o) {
    const r = Math.sin(u * 2.6);
    if (o.arme) place(p, o.arme.tenue); else poings(p, 0.16, 0.12);
    p.ec = r * 0.025; p.by = r * 0.006; p.ay += r * 0.01; p.hz = Math.sin(u * 0.9) * 0.05; p.hx = r * 0.02;
    const k = (u * 0.37) % 1; p.yx = k < 0.3 ? 0 : k < 0.5 ? 0.8 : k < 0.72 ? -0.7 : 0; p.hy = p.yx * 0.25;
    if ((u % 3.1) < 0.13) p.pa = 1; // clignement
  },
  garde(p, u, o) { ANIMS.repos(p, u, o); if (o.arme) place(p, o.arme.visee); p.by = -0.04; p.pdz = -0.08; p.pgz = 0.1; p.pa = 0.42; p.so = 0.35; p.tx = 0.08; p.yx = Math.sin(u * 1.4) * 0.6; },
  marche(p, u, o) {
    const w = u * 11, s = Math.sin(w), c = Math.cos(w);
    if (o.arme) place(p, o.arme.tenue); else poings(p, 0.16, 0.12);
    p.pdz = s * 0.17; p.pgz = -s * 0.17; p.pdy = Math.max(0, c) * 0.13; p.pgy = Math.max(0, -c) * 0.13; p.pdr = s * -0.5; p.pgr = s * 0.5;
    p.by = Math.abs(c) * 0.05 - 0.02; p.ec = (Math.abs(c) - 0.5) * 0.1; p.rz = s * 0.09; p.tx = 0.14; p.hz = -s * 0.08; p.ry = s * 0.12; p.vent = 0.5;
    p.ay += Math.abs(c) * 0.03;
  },
  course(p, u, o) { ANIMS.marche(p, u * 1.35, o); p.pdz *= 1.45; p.pgz *= 1.45; p.tx = 0.3; p.hx = -0.2; p.vent = 1; p.bo = 0.5; p.bl = 0.7; p.pa = 0; p.sy = 1; },
  vol(p, u, o) { ANIMS.repos(p, u, o); p.rx = 0.5; p.pdz = -0.2; p.pgz = -0.12; p.pdy = 0.12; p.pgy = 0.06; p.pdr = p.pgr = 0.9; p.bo = 1; p.bl = 1; p.pa = 0; p.sy = 1.5; p.vent = 1; },
  tire(p, u, o) { poings(p, 0.5, 0.1); p.rz = Math.sin(u * 20) * 0.25; p.rx = -0.5; p.bo = 1; p.pa = 0; p.sy = 1.6; p.pdz = 0.2; p.pgz = 0.25; p.pdr = p.pgr = -0.7; }, // au bout du lasso
  aTerre(p, u, o) { poings(p, 0.05, 0.05); p.rx = -1.45; p.by = -0.12; p.pdz = 0.36; p.pgz = 0.36; p.pdr = p.pgr = -1.3; p.pdy = p.pgy = 0.07; p.pa = 0.75 + Math.sin(u * 4) * 0.08; p.bo = 0.3 + Math.sin(u * 4) * 0.1; p.ec = Math.sin(u * 4) * 0.03; },
  // ---------- gestes (u de 0 à 1) ----------
  choisi(p, u) { const h = cloche(u); p.by += h * 0.16; p.ec += etapes(u, [0, -0.18], [0.35, 0.16], [0.8, -0.14], [1, 0]); p.sy = 1.2 * h; p.bo = h * 0.8; p.pa = 0; p.pdy = p.pgy = h * 0.12; },
  poing(p, u) { const k = etapes(u, [0, 0], [0.3, -0.5], [0.48, 1], [0.7, 0.8], [1, 0]); poings(p); p.mdz = 0.16 + k * 0.42; p.mdy = 0.24; p.ry = -k * 0.55; p.tx = k * 0.25; p.bz = k * 0.12; p.pgz = 0.12; p.so = 0.6; p.bo = 0.7; p.pa = 0.3; },
  couteau(p, u) { ANIMS.poing(p, u); p.mdy = mele(0.5, 0.12, borne(u * 2)); },
  lancer(p, u) { const k = etapes(u, [0, 0], [0.38, -1], [0.56, 1], [1, 0]); poings(p); p.mdy = 0.35 + Math.abs(k) * 0.2; p.mdz = k * 0.35; p.mdx = -0.25; p.tx = k * 0.3; p.ry = -k * 0.4; p.pgz = 0.14; p.pdz = -0.1; p.bo = k > 0 ? 0.9 : 0.1; p.so = 0.3; },
  touche(p, u) { const c = Math.exp(-u * 5); p.eclat = u < 0.35 ? 1 - u / 0.35 : 0; p.tx = -0.55 * c; p.hx = -0.4 * c; p.ec = -0.2 * c; p.by += c * 0.08; p.pa = 0; p.sy = 1.6 * c; p.bo = c; p.bl = 0.9; p.rz = Math.sin(u * 30) * 0.12 * c; },
  armure(p, u) { ANIMS.touche(p, u); p.eclat *= 0.5; },
  aveugle(p, u) { poings(p, 0.52, 0.24); p.mdx = -0.09; p.mgx = 0.09; p.hz = Math.sin(u * 22) * 0.2; p.rz = Math.sin(u * 11) * 0.14; p.pa = 1; p.bo = 0.8; },
  ramasse(p, u) { const k = cloche(u); p.tx = k * 0.9; p.by -= k * 0.08; p.hx = -k * 0.3; p.cg = 0; p.mgy = mele(0.15, -0.1, k); p.mgz = 0.25; p.sy = 1; },
  pose(p, u) { const k = etapes(u, [0, 0], [0.2, 1], [0.85, 1], [1, 0]); poings(p, 0.12, 0.26); p.by -= k * 0.1; p.tx = k * 0.7; p.pgz = 0.15 * k; p.pdz = -0.15 * k; p.pdr = k * 0.8; p.mdy = 0.05 + Math.sin(u * 40) * 0.03 * k; p.mgy = 0.05 - Math.sin(u * 40) * 0.03 * k; p.yy = -0.6; p.pa = 0.3; p.bo = 0.2; },
  desamorce(p, u) { ANIMS.pose(p, u); p.sy = 1.4; p.yx = Math.sin(u * 16); },
  garde_(p, u) { p.sy = cloche(u); },
  dopage(p, u) { poings(p, 0.3, 0.1); const k = Math.sin(u * 40) * 0.05; p.rz = k; p.ec = 0.12 * cloche(u); p.mdx = -0.36; p.mgx = 0.36; p.mdy = p.mgy = 0.4; p.bo = 1; p.bl = 1; p.pa = 0; p.so = 0.7; p.hx = -0.3; p.eclat = 0.4 * cloche(u); },
  soin(p, u) { p.by += cloche(u) * 0.08; p.pa = 0.9; p.bo = 0.4; p.bl = 0.9; },
  taser(p, u) { poings(p, 0.35, 0.05); p.mdx = -0.36; p.mgx = 0.36; p.rz = Math.sin(u * 70) * 0.12; p.eclat = Math.sin(u * 60) > 0 ? 0.6 : 0; p.pa = 0; p.sy = 2; p.bo = 1; p.ec = 0.1; },
  victoire(p, u) { const s = Math.abs(Math.sin(u * Math.PI * 3)); p.am = 1; p.cg = 0; p.ay = 0.5; p.arx = -1.2; p.mgx = 0.3; p.mgy = 0.62; p.mgz = 0; p.by += s * 0.2; p.pdy = p.pgy = s * 0.17; p.ec = (s - 0.4) * 0.18; p.bo = 1; p.bl = 1; p.sy = 1; p.pa = 0; p.hz = Math.sin(u * 18) * 0.12; },
  mort(p, u) { const k = etapes(u, [0, 0], [0.25, -0.12], [0.62, 1], [1, 1]), b = u > 0.62 ? Math.abs(Math.sin((u - 0.62) * 16)) * (1 - u) * 0.3 : 0; poings(p, 0.25, 0.05); p.mdx = -0.34; p.mgx = 0.34; p.rx = -1.5 * k; p.by = -0.13 * Math.max(0, k) + b; p.pdz = p.pgz = 0.36 * Math.max(0, k); p.pdy = p.pgy = 0.06 + b; p.pdr = p.pgr = -1.3 * k; p.pa = u > 0.6 ? 1 : 0; p.bo = 0.6; p.eclat = u < 0.12 ? 1 : 0; p.sy = 1; },
  souffle(p, u, o, a) { ANIMS.mort(p, borne(u * 1.15), o, a); p.ry = u * 9 * (1 - u); p.by += cloche(borne(u * 1.6)) * 0.7; },
  brule(p, u, o, a) { ANIMS.mort(p, borne((u - 0.35) / 0.65), o, a); if (u < 0.35) { poings(p, 0.45, 0.05); p.ry = Math.sin(u * 60) * 0.6; p.by += Math.abs(Math.sin(u * 50)) * 0.1; p.bo = 1; } }
};
Object.assign(ANIMS, GESTES_ARMES); // tir, recharge : une chorégraphie par arme
