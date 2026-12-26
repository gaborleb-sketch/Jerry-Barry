// ANIMATIONS : chaque allure et chaque geste écrit une pose. Principes du dessin animé : on se ramasse avant (anticipation), on part
// vite, on dépasse, on revient ; le visage joue toujours. p = pose à remplir, u = avancement de 0 à 1 (secondes pour les allures),
// o = le personnage (o.v, o.arme, o.dope, o.tenir), a = { angle, objet, … } donné à `jouer`. La main droite est du côté -x.
import { borne, mele, doux, cloche } from './style.js';
import { REPOS, place, etapes, poings } from './pose.js';
import { GESTES_ARMES } from './animations-armes.js';
import { mine, MINES } from './personnages/mines.js';
export { REPOS, MINES };

// réglages ajoutés à la pose : ty torsion du torse, gt torse gonflé, co coudes levés, m?l / m?t main tournée et roulée, m?d doigts (0 ouverts, 1 poing),
// visage : voir mines.js ; suie : noirci
Object.assign(REPOS, { ty: 0, gt: 0, co: 0, mdl: 0, mgl: 0, mdt: 0, mgt: 0, mdd: 0.45, mgd: 0.45, pb: 0, pd: 0, sd: 0, bc: 0, ba: 0, bd: 0, lg: 0, yt: 0, yo: 0, ko: 0, suie: 0 });
const CLES = Object.keys(REPOS);
export function melanger(p, c, k) { for (const n of CLES) p[n] += (c[n] - p[n]) * k; }

export const DUREES = {
  choisi: 560, tir: 640, recharge: 800, poing: 460, couteau: 490, lancer: 720, garde_: 420,
  touche: 520, armure: 640, aveugle: 1400, esquive: 520, taser: 900, attrape: 420,
  dopage: 1050, degonfle: 850, soin: 900, soigner: 1000, ramasse: 720, don: 760, recoit: 700, pose: 1150, desamorce: 1300, piege: 1000, breche: 900, lasso: 700, tirTaser: 520, saboter: 1200,
  victoire: 1500, victoire2: 2000, victoire3: 1900, defaite: 1900, nargue: 1100, ordre: 700, craque: 1300,
  mort: 1150, souffle: 1250, brule: 1700, foudroye: 1600, tombe: 720, releve: 950, atterrit: 460
};
// gestes après lesquels il reste au sol
export const FIGES = new Set(['mort', 'souffle', 'brule', 'foudroye']);

const { sin, cos, abs, exp, max, min, PI } = Math;
const pas = (u, a, b) => borne((u - a) / (b - a)), rebond = (u, f = 14, d = 5) => (u <= 0 ? 0 : exp(-u * d) * sin(u * f));
const libre = p => { p.cg = 0; };                                      // la main gauche lâche l'arme
const main = (p, c, x, y, z, r = 0.4, d) => { p['m' + c + 'x'] = x; p['m' + c + 'y'] = y; p['m' + c + 'z'] = z; p['m' + c + 'r'] = r; if (d !== undefined) p['m' + c + 'd'] = d; };
const vers = (p, c, x, y, z, k, r = 0.4, d = 0.45) => { for (const [n, v] of [['x', x], ['y', y], ['z', z], ['r', r], ['d', d]]) p['m' + c + n] = mele(p['m' + c + n], v, k); };
const nu = (p, o) => { p.am = 0; p.cd = p.cg = 0; };                    // les deux mains vides
// position d'attente : arme en main, ou gros bras écartés
function attente(p, o) {
  if (o.arme) place(p, o.arme.tenue);
  else { poings(p, 0.14, 0.13); p.mdr = p.mgr = 0.9; p.mdd = p.mgd = 0.75; p.co = 0.25; if (o.dope) { p.tx = 0.12; p.mdl = p.mgl = -0.5; mine(p, 'colere', 0.75); } }
  const j = o.v.t === 'J';
  p.pdx = j ? 0 : -0.02; p.pgx = j ? 0 : 0.02;
}
// un pas : le pied posé recule, l'autre passe devant. f = phase, l = longueur, h = hauteur
function foulee(p, f, l, h) {
  for (const [c, d] of [['d', 0], ['g', PI]]) { const s = sin(f + d), k = cos(f + d); p['p' + c + 'z'] = k * l; p['p' + c + 'y'] = max(0, -s) * h; p['p' + c + 'r'] = s < 0 ? mele(0.75, -0.45, (k + 1) / 2) : k > 0.6 ? -0.3 * (k - 0.6) / 0.4 : k < -0.4 ? 0.7 * (-k - 0.4) / 0.6 : 0; if (k < -0.4 && s >= 0) p['p' + c + 'y'] += 0.05 * (-k - 0.4); }
}

// petits gestes d'ennui : v de 0 à 1
const TICS = {
  J: [
    (p, v) => { const k = cloche(v); p.hy = sin(v * PI * 4) * 0.7 * k; p.yx = sin(v * PI * 4) * k; p.by -= 0.03 * k; mine(p, 'mefiant', k * 0.8); },                                             // guette partout
    (p, v) => { const k = cloche(v) ** 0.5, t = abs(sin(v * 34)); p.pgr = -0.45 * t * k; p.bx -= 0.03 * k; p.rz += 0.05 * k; p.yx = 0.4; p.yy = -0.4 * k; mine(p, 'doute', k); },                 // tape du pied
    (p, v) => { const k = doux(min(v, 1 - v) * 5); libre(p); vers(p, 'g', 0.16, 0.66 + sin(v * 50) * 0.02, -0.12 + cos(v * 50) * 0.02, k, -1.2, 0.3); p.hz = -0.2 * k; p.co = k; mine(p, 'doute', k); },  // se gratte la tête
    (p, v) => { const k = cloche(v), s = max(0, sin(v * PI * 6)); p.by += s * 0.08 * k; p.pdy = p.pgy = s * 0.06 * k; p.ec += (s - 0.3) * 0.12 * k; mine(p, 'malin', k); }                        // sautille
  ],
  B: [
    (p, v) => { const k = doux(min(v, 1 - v) * 4); p.gt = 0.13 * k; p.tx = -0.16 * k; p.hx = -0.12 * k; p.co = 0.5 * k; mine(p, 'fier', k); },                                                     // bombe le torse
    (p, v) => { const k = doux(min(v, 1 - v) * 5); libre(p); vers(p, 'g', 0.17, 0.02 + sin(v * 44) * 0.022, 0.2, k, 0.6, 0.6); p.bz = -0.02 * k; p.hx = 0.18 * k; p.yy = -0.7 * k; mine(p, 'beat', k * 0.7); }, // se gratte le ventre
    (p, v) => { const k = cloche(v) ** 0.6; mine(p, 'sommeil', k); p.bo = 0.95 * k + 0.1; p.bl = 0.2; p.hx = -0.32 * k; p.ec += 0.07 * k; p.tx = -0.1 * k; },                                            // bâille
    (p, v) => { const k = cloche(v); p.hz = sin(v * PI * 4) * 0.34 * k; p.tz = -sin(v * PI * 4) * 0.08 * k; mine(p, 'determine', k); }                                                              // fait craquer son cou
  ]
};
function tic(p, u, o) {
  const g = o.graine ?? 0, d = 6.5 + g * 3, n = (u + g * 9) / d, i = Math.floor(n), v = (n - i) * d / 1.9, l = TICS[o.v.t];
  if (v < 1 && !o.dope) l[Math.floor(abs(sin(i * 12.9 + g * 78)) * 997) % l.length](p, v, o);
}
// un passage d'une allure à une autre : freiner, atterrir
function reste(p, o) {
  const t = o.depuis ?? 9, d = o.avant;
  if ((d === 'course' || d === 'marche') && t < 0.42) { const k = (1 - t / 0.42) ** 1.5; p.tx -= 0.42 * k; p.hx += 0.15 * k; p.pgz += 0.17 * k; p.pgr -= 0.5 * k; p.pdz -= 0.05 * k; p.bz -= 0.05 * k; p.by -= 0.03 * k; p.vent = max(p.vent, k); }
  if (d === 'vol' && t < 0.5) { const k = rebond(t / 0.5, 9, 4); p.ec -= 0.3 * exp(-t * 9); p.by -= 0.1 * exp(-t * 8); p.tx += 0.35 * exp(-t * 7); p.hx += 0.2 * k; mine(p, 'effort', exp(-t * 6)); }
  if (d === 'tire' && t < 0.9) { p.rz += sin(t * 14) * 0.13 * (1 - t / 0.9); mine(p, 'etourdi', 1 - t / 0.9); }
}

export const ANIMS = {
  // ---------- allures (u en secondes) ----------
  repos(p, u, o) {
    const J = o.v.t === 'J', D = o.dope, v = D ? 4.4 : J ? 3.1 : 2.3, r = sin(u * v), g = o.graine ?? 0;
    attente(p, o);
    mine(p, D ? 'colere' : J ? 'neutre' : 'determine', D ? 0.8 : J ? 1 : 0.55);
    p.ec = r * (D ? 0.03 : 0.022); p.by = r * 0.006 - 0.012; p.ay += r * 0.009; p.hx = r * 0.02; p.gt = D ? r * 0.035 : 0;
    // le poids passe d'une jambe à l'autre
    const b = sin(u * (J ? 1.25 : 0.7) + g * 6); p.bx = b * 0.018; p.rz = -b * 0.022; p.hz = b * 0.045; p.mdy += r * 0.012; p.mgy += r * 0.012;
    const k = (u * (J ? 0.41 : 0.29) + g) % 1; p.yx = k < 0.3 ? 0 : k < 0.5 ? 0.8 : k < 0.72 ? -0.7 : 0; p.hy = p.yx * 0.28;
    if (D) { p.mdy += r * 0.02; p.mgy += r * 0.02; p.mdz += sin(u * 2.2) * 0.03; p.mgz -= sin(u * 2.2) * 0.03; }
    tic(p, u, o);
    if ((u + g * 3) % (J ? 2.7 : 3.6) < 0.12) { p.pa = 1; p.pb = 0.4; } // clignement
    reste(p, o);
  },
  garde(p, u, o) {
    ANIMS.repos(p, u, o); if (o.arme) place(p, o.arme.visee);
    const s = sin(u * 1.1), k = max(0, sin(u * 0.55)) ** 4;
    mine(p, 'determine'); p.by = -0.055; p.pdz = -0.1; p.pgz = 0.11; p.pdr = 0.25; p.tx = 0.12; p.hx = 0; p.hz = -0.1; p.rz = 0; p.bx = 0;
    p.ty = s * 0.12; p.yx = s * 0.6; p.hy = s * 0.18; p.pd = o.arme ? -0.75 * (1 - k) : 0; p.bz = sin(u * 2.4) * 0.008;
    if (k > 0.2) mine(p, 'mefiant', k);
  },
  marche(p, u, o) {
    const J = o.v.t === 'J', D = o.dope, w = u * (D ? 8.5 : J ? 12 : 10.5), s = sin(w), c = cos(w);
    attente(p, o); foulee(p, w, D ? 0.17 : 0.15, D ? 0.11 : 0.1);
    p.by = abs(s) * 0.045 - 0.035; p.ec = (abs(s) - 0.55) * 0.12; p.rz = c * (J ? 0.05 : 0.1); p.hz = -c * (J ? 0.04 : 0.08); p.tx = 0.12; p.ry = c * 0.1; p.ty = -c * 0.2; p.vent = 0.4; p.hx = -0.05;
    p.ay += abs(s) * 0.02; p.arz = c * 0.06;
    if (!o.arme) { p.mdz -= c * (D ? 0.2 : 0.16); p.mgz += c * (D ? 0.2 : 0.16); p.mdy += abs(c) * 0.05; p.mgy += abs(c) * 0.05; }
    mine(p, D ? 'colere' : J ? 'malin' : 'fier', 0.55);
    if (D) { p.rz = c * 0.15; p.tx = 0.22; p.by -= 0.02; }
  },
  course(p, u, o) {
    const J = o.v.t === 'J', D = o.dope, w = u * (D ? 15 : J ? 20 : 17.5), s = sin(w), c = cos(w);
    attente(p, o); foulee(p, w, D ? 0.26 : 0.25, D ? 0.2 : 0.19);
    p.by = abs(s) * (D ? 0.09 : 0.075) - 0.045; p.ec = (abs(s) - 0.5) * 0.2; p.tx = 0.34; p.hx = -0.3 + s * 0.03; p.rz = c * (J ? 0.07 : 0.12); p.hz = -c * 0.07; p.ry = c * 0.14; p.ty = -c * 0.3; p.vent = 1; p.bz = 0.03;
    p.ay += abs(s) * 0.035; p.arz = c * 0.12; p.ary = -c * 0.08;
    if (!o.arme) { const l = D ? 0.27 : 0.24; p.mdz = 0.06 - c * l; p.mgz = 0.06 + c * l; p.mdy = 0.18 + max(0, -c) * 0.12; p.mgy = 0.18 + max(0, c) * 0.12; p.mdd = p.mgd = 1; }
    mine(p, D ? 'rage' : J ? 'determine' : 'effort', 0.8); if (J && !D) { p.bo = 0.3; p.bl = 0.6; }
    const t = o.depuis ?? 9; if (t < 0.12) { p.tx -= 0.4 * (1 - t / 0.12); p.by -= 0.06 * (1 - t / 0.12); } // se ramasse avant de partir
  },
  // monter une marche : grands genoux et bras qui tirent
  monter(p, u, o) { ANIMS.course(p, u * 0.72, o); p.tx = 0.5; p.hx = -0.45; p.pdy *= 1.75; p.pgy *= 1.75; p.pdz += 0.07; p.pgz += 0.07; p.by += 0.05; mine(p, 'effort'); },
  // patauger : chaque pied colle, sort d'un coup, le reste du corps suit avec dégoût
  boue(p, u, o) {
    const w = u * 7.5, s = sin(w), c = cos(w);
    attente(p, o); foulee(p, w, 0.13, 0.24);
    for (const [k, d] of [['d', 0], ['g', PI]]) { const h = max(0, -sin(w + d)); p['p' + k + 'y'] = h ** 2.2 * 0.24 - 0.05 * (1 - h); p['p' + k + 'r'] = h * 0.9; }
    p.by = -0.07 + abs(s) ** 3 * 0.09; p.ec = (abs(s) - 0.6) * 0.22; p.tx = 0.2 + abs(c) * 0.12; p.rz = c * 0.17; p.hz = -c * 0.12; p.ay += 0.05 + abs(s) * 0.04; p.co = 0.6; p.hx = 0.1;
    mine(p, 'degout'); p.yy = -0.6;
  },
  vol(p, u, o) {
    ANIMS.repos(p, u, o); const s = sin(u * 13), J = o.v.t === 'J';
    p.rx = J ? 0.42 : 0.75; p.rz = sin(u * 7) * 0.08; p.pdz = -0.22 + s * 0.06; p.pgz = -0.14 - s * 0.06; p.pdy = 0.1 + s * 0.03; p.pgy = 0.05 - s * 0.03; p.pdr = p.pgr = 1; p.hx = J ? 0 : -0.55; p.vent = 1.2; p.by = s * 0.012; p.ec = 0.08;
    if (J) mine(p, 'panique', 0.85); else { mine(p, 'fier'); libre(p); if (!o.dope) main(p, 'g', 0.13, 0.62, 0.25, -1.3, 1); }
  },
  // au bout du lasso : bras ficelés, talons qui freinent
  tire(p, u, o) {
    nu(p, o); main(p, 'd', -0.13, 0.1, 0.13, 0.7, 1); main(p, 'g', 0.13, 0.1, 0.13, 0.7, 1);
    p.rz = sin(u * 21) * 0.18; p.rx = -0.42 + sin(u * 17) * 0.05; p.by = 0.02 + abs(sin(u * 24)) * 0.05; p.bz = -0.1; p.hx = 0.35; p.hz = -sin(u * 21) * 0.25; p.pdz = 0.18; p.pgz = 0.24; p.pdr = p.pgr = -0.75; p.pdy = abs(sin(u * 24)) * 0.05; p.pgy = abs(cos(u * 24)) * 0.05; p.ec = 0.08; p.vent = 1;
    mine(p, 'panique');
  },
  // à terre, dans l'histoire : sonné, il respire et appelle parfois à l'aide
  aTerre(p, u, o) {
    const r = sin(u * 2.6), c = u % 4.2, k = c < 1.6 ? cloche(c / 1.6) ** 0.6 : 0;
    nu(p, o); couche(p, 1); p.ec = r * 0.035; p.hz = sin(u * 1.3) * 0.12; mine(p, 'etourdi'); p.pa = 0.55 + r * 0.1; p.yo = 0.6; p.yx = sin(u * 1.7) * 0.5;
    if (k) { vers(p, 'd', -0.2, 0.42 + sin(u * 12) * 0.03, 0.34, k, -0.9, 0.05); mine(p, 'tristesse', k * 0.8); p.bo = 0.1 + 0.6 * k; }
  },
  // fins de partie, en boucle
  fete(p, u, o) { ANIMS.victoire(p, (u / 1.5) % 1, o); },
  fete2(p, u, o) { ANIMS.victoire2(p, (u / 2) % 1, o, null, true); },
  fete3(p, u, o) { ANIMS.victoire3(p, (u / 1.9) % 1, o, null, true); },
  abattu(p, u, o) { ANIMS.defaite(p, 0.62 + 0.1 * sin(u * 1.7), o); },

  // ---------- gestes (u de 0 à 1) ----------
  choisi(p, u, o) {
    const h = cloche(pas(u, 0.2, 0.72)), J = o.v.t === 'J';
    p.by += h * (J ? 0.2 : 0.11) - 0.06 * etapes(u, [0, 0], [0.16, 1], [0.26, 0], [0.7, 0], [0.8, 1], [1, 0]); p.ec += etapes(u, [0, 0], [0.16, -0.24], [0.36, 0.2], [0.68, 0.06], [0.8, -0.2], [1, 0]);
    p.pdy = p.pgy = h * (J ? 0.17 : 0.08); p.pdr = p.pgr = h * 0.4; p.hx -= 0.2 * h; p.ay += h * 0.1; p.arx -= h * 0.35; mine(p, J ? 'joie' : 'fier', cloche(u) ** 0.5); p.yx = 0; p.hy = 0;
  },
  garde_(p, u, o) { const k = cloche(u); p.by -= 0.06 * k; p.ec -= 0.1 * k; mine(p, 'determine', k); },
  poing(p, u, o, a) {
    if (o.dope) { // coup de masse : tout le corps part derrière l'énorme poing
      const k = etapes(u, [0, 0], [0.3, -1], [0.44, 1.15], [0.62, 1], [1, 0]), g = a?.gauche ? 'g' : 'd', s = g === 'd' ? 1 : -1;
      poings(p, 0.16, 0.12); p.mdd = p.mgd = 1; p['m' + g + 'x'] = -s * mele(0.2, k > 0 ? 0.03 : 0.3, abs(k)); p['m' + g + 'y'] = k < 0 ? mele(0.16, 0.5, -k) : mele(0.16, 0.24, k); p['m' + g + 'z'] = k < 0 ? -0.22 * -k : 0.12 + 0.42 * k; p['m' + g + 'r'] = 0;
      p.ty = -s * k * 0.75; p.ry = -s * k * 0.25; p.tx = k > 0 ? 0.4 * k : 0.2 * k; p.bz = k * 0.16; p.pgz = 0.17 * max(0, k); p.pdz = -0.12 * abs(k); p.by = -0.05 * abs(k) + (k < 0 ? 0.03 * -k : 0); p.ec = k < 0 ? -0.12 * -k : 0.08 * k; p.hy = s * k * 0.4; p.co = 0.5;
      mine(p, k < 0 ? 'colere' : 'rage'); return;
    }
    const k = etapes(u, [0, 0], [0.28, -0.8], [0.43, 1.12], [0.62, 1], [1, 0]);
    nu(p, o); poings(p, 0.26, 0.17); p.mdd = p.mgd = 1; p.mdx = mele(-0.2, k > 0 ? -0.03 : -0.27, abs(k)); p.mdz = k > 0 ? 0.17 + k * 0.42 : 0.17 + k * 0.22; p.mdy = 0.27 + 0.08 * max(0, k); p.mdr = 0; p.ty = -k * 0.6; p.ry = -k * 0.25; p.tx = k * 0.24; p.bz = k * 0.13; p.pgz = 0.15 * max(0, k); p.pdz = -0.1 * abs(k); p.pdr = 0.5 * max(0, k); p.ec = k < 0 ? 0.12 * k : 0.05 * k; p.hy = k * 0.35;
    mine(p, k < 0 ? 'determine' : 'effort');
  },
  couteau(p, u, o) { // grand coup en travers, de haut à droite vers en bas à gauche
    const k = etapes(u, [0, 0], [0.27, -1], [0.43, 1], [0.66, 1.08], [1, 0]), b = pas(k, -1, 1);
    nu(p, o); poings(p, 0.2, 0.15); p.mdd = 1; p.mgd = 0.2; main(p, 'g', 0.27, 0.27, 0.1, 0, 0.15); if (u < 0.9) o.tenir?.('Couteau', 0);
    const f = u > 0.12 && u < 0.9 ? 1 : pas(u, 0, 0.12); vers(p, 'd', mele(-0.36, 0.16, b), mele(0.6, 0.1, b), mele(-0.1, 0.42, sin(b * PI * 0.6)), f, mele(-1.2, 0.5, b), 1);
    p.ty = mele(0.65, -0.65, b) * f; p.tx = mele(-0.16, 0.34, b) * f; p.bz = k * 0.13; p.by = k < 0 ? 0.04 : -0.03; p.pgz = 0.18 * max(0, k); p.pdz = -0.12 * abs(k); p.pdr = 0.6 * max(0, k); p.ec = -k * 0.08; p.hy = -p.ty * 0.6;
    mine(p, k < 0 ? 'malin' : 'rage');
  },
  lancer(p, u, o, a) { // le bras part loin derrière, une jambe se lève, tout se détend d'un coup ; l'objet part à la moitié
    const k = etapes(u, [0, 0], [0.38, -1], [0.52, 1], [0.72, 1.05], [1, 0]), r = k < 0 ? -k : 0, d = k > 0 ? k : 0;
    nu(p, o); poings(p, 0.2, 0.14); if (u < 0.5) o.tenir?.(a?.objet || 'Explosive', 0, { p: [0, -0.02, 0.06], s: 0.85 });
    p.mdx = -0.24 - r * 0.08 + d * 0.1; p.mdy = 0.2 + r * 0.42 + d * 0.16; p.mdz = 0.14 - r * 0.42 + d * 0.34; p.mdr = -1.3 * r + 0.4 * d; p.mdd = u < 0.5 ? 0.8 : 0.05; main(p, 'g', 0.2, 0.22 + r * 0.24, 0.16 + r * 0.24 - d * 0.2, 0, 0.2);
    p.ty = 0.65 * r - 0.6 * d; p.tx = -0.32 * r + 0.42 * d; p.bz = -0.07 * r + 0.1 * d; p.pgy = 0.2 * r; p.pgz = 0.16 * r + 0.18 * d; p.pgr = -0.5 * r; p.pdz = -0.1; p.pdr = 0.6 * d; p.ec = 0.1 * r - 0.08 * d; p.hy = -p.ty * 0.7; p.hx = 0.2 * r;
    mine(p, k < 0 ? 'concentre' : 'effort', max(r, d)); p.yy = 0.4 * r;
  },
  touche(p, u, o) {
    const c = exp(-u * 4.5), v = sin(u * 26) * c, D = o.dope ? 0.55 : 1;
    p.eclat = u < 0.14 ? 1 : u < 0.3 ? 0.35 : 0; p.tx = -0.6 * c * D; p.hx = -0.35 * c; p.hz = v * 0.4; p.ec = u < 0.12 ? -0.25 : 0.12 * c; p.by += c * 0.07 * D; p.bz = -0.12 * c; p.pgz = 0.12 * c; p.pdz = -0.16 * c; p.pgy = 0.08 * c; p.rz = v * 0.14; p.cg = 0; main(p, 'g', 0.3 + 0.08 * c, 0.2 + 0.24 * c, 0.05, 0, 0.05); p.co = c;
    mine(p, u < 0.55 ? 'douleur' : 'colere', borne(1.15 - u * 0.6)); if (u < 0.1) mine(p, 'surprise');
  },
  armure(p, u, o) { // l'armure prend le choc : il recule, se tâte, soulagé
    ANIMS.touche(p, u, o); p.eclat *= 0.45; p.rz *= 0.5;
    if (u > 0.4) { const k = cloche(pas(u, 0.4, 1)); vers(p, 'g', 0.07, 0.2 + sin(u * 40) * 0.03, 0.24, k, 0.5, 0.3); p.hx = 0.25 * k; p.yy = -0.8 * k; mine(p, 'soulage', k * 0.7); }
  },
  esquive(p, u, o) { const k = etapes(u, [0, 0], [0.18, -0.3], [0.4, 1], [0.7, 0.9], [1, 0]), s = o.graine > 0.5 ? 1 : -1; p.bx = 0.14 * k * s; p.tz = -0.6 * k * s; p.hz = -0.25 * k * s; p.by -= 0.07 * abs(k); p.tx = -0.2 * k; p['p' + (s > 0 ? 'd' : 'g') + 'y'] = 0.1 * max(0, k); mine(p, u < 0.7 ? 'panique' : 'soulage', cloche(u) ** 0.5); },
  aveugle(p, u, o) { // se frotte les yeux et titube
    const k = doux(pas(u, 0, 0.12)) * (1 - doux(pas(u, 0.85, 1))), t = sin(u * 34) * 0.02;
    nu(p, o); p.eclat = u < 0.08 ? 1 : 0; main(p, 'd', -0.11 + t, 0.56 + t, 0.4, -1.1, 0.8); main(p, 'g', 0.11 + t, 0.56 - t, 0.4, -1.1, 0.8); p.co = 0.7;
    p.hz = sin(u * 13) * 0.24 * k; p.rz = sin(u * 9) * 0.16 * k; p.bx = sin(u * 9) * 0.05 * k; p.pdy = max(0, sin(u * 18)) * 0.07 * k; p.pgy = max(0, -sin(u * 18)) * 0.07 * k; p.tx = 0.16 * k; p.hx = 0.18 * k; mine(p, 'ebloui');
    if (u > 0.85) mine(p, 'etourdi', pas(u, 0.85, 0.92));
  },
  // secoué par le courant : raide, bras en croix, clignote
  taser(p, u, o) {
    const f = Math.floor(u * 22) % 2, k = u < 0.82 ? 1 : 1 - pas(u, 0.82, 1), t = sin(u * 190);
    nu(p, o); main(p, 'd', -0.34, 0.4 + t * 0.02, 0.05, 0, 0); main(p, 'g', 0.34, 0.4 - t * 0.02, 0.05, 0, 0);
    p.rz = t * 0.09 * k; p.hz = -t * 0.14 * k; p.ec = 0.14 * k + t * 0.03; p.by = 0.05 * k; p.pdy = p.pgy = 0.03 * k; p.pdr = p.pgr = 0.35 * k; p.pdx = -0.05; p.pgx = 0.05; p.vent = 1.3 * k; p.eclat = f && k === 1 ? 0.75 : 0; p.suie = f ? 0 : 0.55 * k; p.co = 1; mine(p, 'panique'); p.bd = 1; p.bl = 1;
    if (u > 0.82) mine(p, 'etourdi', 1 - k);
  },
  attrape(p, u, o) { const k = etapes(u, [0, 0], [0.3, 1.25], [0.55, 0.9], [1, 1]); nu(p, o); main(p, 'd', mele(-0.3, -0.13, k), 0.12, 0.13, 0.7, 1); main(p, 'g', mele(0.3, 0.13, k), 0.12, 0.13, 0.7, 1); p.ec = 0.18 * k; p.by = 0.05 * cloche(u); p.tx = -0.2 * k; mine(p, 'surprise'); },
  dopage(p, u, o) { // pique, tremble, gonfle en trois à-coups, rugit
    const g = pas(u, 0.25, 0.85), c = abs(sin(g * PI * 3)) * (g > 0 && g < 1 ? 1 : 0), t = sin(u * 110) * 0.03 * (u < 0.9 ? 1 : 0);
    nu(p, o); mine(p, 'fou');
    if (u < 0.22) { const k = etapes(u, [0, 0], [0.1, -0.6], [0.15, 1], [0.22, 1]); if (u > 0.02) o.tenir?.('Dopant', 0, { p: [0.0, 0.0, 0.09], r: [PI / 2, 0, 0], s: 0.9 }); main(p, 'g', 0.27, 0.14, 0.2, 0, 1); main(p, 'd', mele(-0.3, 0.14, borne(k)), 0.34, mele(0.1, 0.24, borne(k)), 0.3, 0.9); p.hx = 0.2; mine(p, u < 0.13 ? 'determine' : 'surprise'); return; }
    main(p, 'd', -0.3 - c * 0.05, 0.3 + c * 0.12, 0.14, -0.5, 1); main(p, 'g', 0.3 + c * 0.05, 0.3 + c * 0.12, 0.14, -0.5, 1);
    p.co = 0.8; p.rz = t; p.bx = t * 0.4; p.gt = c * 0.14; p.ec = c * 0.12 - 0.05; p.tx = -0.22 * c + 0.1; p.hx = u > 0.7 ? -0.4 : 0.15 - c * 0.2; p.eclat = 0.28 * c; p.pdx = -0.04; p.pgx = 0.04; if (u > 0.68) { mine(p, 'rage'); p.bo = 1.2; p.gt += 0.06; }
  },
  degonfle(p, u, o) { const k = cloche(u), t = sin(u * 60) * (1 - u); nu(p, o); poings(p, 0.12, 0.1); p.mdd = p.mgd = 0.1; p.rz = t * 0.14; p.hz = -t * 0.2; p.by = abs(sin(u * 30)) * 0.05 * (1 - u); p.tx = 0.3 * k; p.ec = -0.14 * k; mine(p, u < 0.5 ? 'surprise' : 'soulage'); p.bl = -0.2; },
  soin(p, u, o) { const h = cloche(u); p.by += h * 0.07; p.ec += 0.1 * h; p.hx = -0.22 * h; p.hz = sin(u * 12) * 0.07 * h; p.pdr = p.pgr = 0.35 * h; p.gt = 0.05 * h; mine(p, u < 0.6 ? 'beat' : 'joie', doux(min(1, h * 2))); },
  // penché sur un allié : trousse dans une main, l'autre tapote
  soigner(p, u, o) { const k = etapes(u, [0, 0], [0.2, 1], [0.82, 1], [1, 0]), t = abs(sin(u * 20)); nu(p, o); if (u < 0.92) o.tenir?.('Trousse de soins', 1, { p: [-0.02, -0.12, 0.04], s: 0.85 }); main(p, 'g', 0.2, 0.17, 0.26, 0.2, 0.9); main(p, 'd', mele(-0.2, -0.06, k), 0.2 + t * 0.05 * k, mele(0.14, 0.4 + t * 0.03, k), 0.5, 0.15); p.tx = 0.36 * k; p.hx = 0.05 * k; p.by -= 0.05 * k; p.pgz = 0.1 * k; p.pdz = -0.1 * k; p.pdr = 0.4 * k; mine(p, u < 0.75 ? 'concentre' : 'joie', k); p.yy = -0.4 * k; },
  ramasse(p, u, o, a) { // plonge, attrape, montre sa trouvaille
    const b = etapes(u, [0, 0], [0.14, -0.16], [0.42, 1], [0.52, 1], [0.76, -0.12], [1, 0]), m = pas(u, 0.52, 0.76);
    p.tx = b * 0.95; p.by -= max(0, b) * 0.11; p.hx = -b * 0.25; p.ec = -0.1 * abs(b); libre(p); vers(p, 'g', 0.14, mele(-0.16, 0.42, m), mele(0.34, 0.26, m), cloche(u) ** 0.3, 0.7 - m, u < 0.44 ? 0.05 : 0.9); p.pgz = 0.08 * b; p.pdz = -0.1 * b; p.pdr = 0.5 * max(0, b);
    if (a?.objet && u > 0.45 && u < 0.95) o.tenir?.(a.objet, 1, { p: [0, -0.02, 0.07], s: 0.8 });
    mine(p, u < 0.5 ? 'concentre' : 'joie', cloche(u) ** 0.4); p.yy = -0.7 * max(0, b);
  },
  don(p, u, o, a) { const k = etapes(u, [0, 0], [0.25, -0.35], [0.5, 1.08], [0.72, 1], [1, 0]); libre(p); vers(p, 'g', mele(0.24, 0.08, borne(k)), 0.24, k > 0 ? 0.16 + 0.32 * k : 0.16 + 0.3 * k, cloche(u) ** 0.3, 0, u < 0.62 ? 0.7 : 0.05); if (u > 0.08 && u < 0.62) o.tenir?.(a?.objet || 'Kit', 1, { p: [0, 0.03, 0.09], s: 0.8 }); p.tx = 0.22 * k; p.ty = 0.35 * k; p.bz = 0.05 * k; p.pdz = -0.08 * abs(k); mine(p, u < 0.6 ? 'neutre' : 'clin', cloche(u) ** 0.4); },
  recoit(p, u, o, a) { const k = etapes(u, [0, 0], [0.4, 1], [0.6, 0.5], [0.8, 0.75], [1, 0]); libre(p); vers(p, 'g', 0.08, 0.24 + (u > 0.5 ? 0.18 * cloche(pas(u, 0.5, 1)) : 0), 0.42 * k + 0.1, cloche(u) ** 0.3, -0.2, u < 0.48 ? 0 : 0.85); if (u > 0.48 && u < 0.95) o.tenir?.(a?.objet || 'Kit', 1, { p: [0, 0.03, 0.09], s: 0.8 }); p.tx = 0.15 * k; p.ec += 0.08 * cloche(pas(u, 0.5, 1)); mine(p, u < 0.45 ? 'surprise' : 'joie', cloche(u) ** 0.4); },
  pose(p, u, o) { // à genoux devant la bombe, doigts qui pianotent, coups d'œil inquiets
    const k = etapes(u, [0, 0], [0.18, 1], [0.82, 1], [1, 0]), t = sin(u * 55) * 0.03 * k, r = u > 0.45 && u < 0.62 ? 1 : 0;
    nu(p, o); genou(p, k); main(p, 'd', -0.1, 0.06 + t, 0.36, 0.9, 0.35); main(p, 'g', 0.1, 0.06 - t, 0.36, 0.9, 0.35); p.tx = 0.42 * k; p.hx = 0.1 * k; p.yy = -0.7 * k; mine(p, r ? 'peur' : 'concentre', k); if (r) { p.yx = u < 0.535 ? 1 : -1; p.hy = p.yx * 0.7; p.yy = 0; p.hx = -0.3; }
  },
  desamorce(p, u, o) { // sueur froide, coupe le fil, souffle
    const k = etapes(u, [0, 0], [0.16, 1], [0.86, 1], [1, 0]), t = sin(u * 70) * 0.012;
    nu(p, o); genou(p, k); main(p, 'g', 0.12, 0.08, 0.34, 0.8, 0.7); main(p, 'd', -0.05 + t, 0.1 - 0.05 * cloche(pas(u, 0.58, 0.7)), 0.38 + t, 0.8, u > 0.64 ? 1 : 0.45); p.tx = 0.4 * k; p.hx = 0.08 * k + t; p.yy = -0.75 * k; p.yx = u < 0.6 ? sin(u * 26) * 0.7 : 0;
    mine(p, u < 0.56 ? 'concentre' : u < 0.7 ? 'peur' : 'soulage', k); if (u > 0.7) { p.hx = -0.25 * k; vers(p, 'd', -0.14, 0.62, 0.32, k * doux(pas(u, 0.7, 0.8)), -1.2, 0.2); }
  },
  piege(p, u, o, a) { // pose l'objet au sol, l'enfonce, recule sur la pointe des pieds
    const k = etapes(u, [0, 0], [0.24, 1], [0.6, 1], [0.8, 0], [1, 0]), t = u > 0.3 && u < 0.58 ? abs(sin(u * 34)) : 0, f = pas(u, 0.66, 1);
    nu(p, o); genou(p, k * 0.8); main(p, 'd', -0.13, mele(0.2, -0.03 + t * 0.05, k), mele(0.14, 0.4, k), 0.9, 0.2); main(p, 'g', 0.13, mele(0.2, -0.03 + t * 0.05, k), mele(0.14, 0.4, k), 0.9, 0.2); if (u < 0.34 && a?.objet !== null) o.tenir?.(a?.objet || 'Mine', 0, { p: [0.1, -0.05, 0.08], s: 1 });
    p.tx = 0.55 * k; p.yy = -0.6 * k; mine(p, u < 0.6 ? 'concentre' : 'malin', 1);
    if (f) { const s = sin(f * PI * 4); p.pdy = max(0, s) * 0.12; p.pgy = max(0, -s) * 0.12; p.pdr = p.pgr = 0.5; p.by = 0.05 * cloche(f); p.co = 0.8 * cloche(f); p.mdd = p.mgd = 0.1; }
  },
  breche(p, u, o) { // grand coup d'outil contre le mur, puis un coup d'épaule
    const k = etapes(u, [0, 0], [0.3, -1], [0.44, 1.1], [0.6, 0.95], [1, 0]), r = k < 0 ? -k : 0, d = max(0, k);
    nu(p, o); o.tenir?.('Outil de brèche', 0, { p: [0, 0, 0], r: [0.4, 0, 0], s: 1.05 }); main(p, 'd', mele(-0.16, 0.0, d), 0.2 + r * 0.45 + d * 0.06, 0.15 - r * 0.22 + d * 0.34, -1.4 * r + 0.5 * d, 1); main(p, 'g', mele(0.1, 0.12, d), 0.14 + r * 0.42 + d * 0.02, 0.18 - r * 0.2 + d * 0.3, -1.2 * r + 0.4 * d, 1);
    p.ty = 0.5 * r - 0.5 * d; p.tx = -0.35 * r + 0.5 * d; p.bz = -0.05 * r + 0.13 * d; p.by = 0.04 * r - 0.06 * d; p.ec = 0.1 * r - 0.1 * d; p.pgz = 0.17 * d; p.pdz = -0.14 * d - 0.05 * r; p.pdr = 0.5 * d; if (u > 0.44 && u < 0.6) p.rz = sin(u * 130) * 0.05; mine(p, k < 0 ? 'determine' : 'rage');
  },
  lasso(p, u, o) { // moulinet au-dessus de la tête, puis il tire
    const m = pas(u, 0, 0.42), w = m * PI * 4, j = etapes(u, [0, 0], [0.42, 0], [0.54, 1], [0.66, 1], [0.84, -0.8], [1, 0]);
    nu(p, o); if (u < 0.5) o.tenir?.('Lasso', 0, { p: [0, 0.03, 0.08], r: [1.4, 0, 0], s: 1 }); if (u < 0.42) main(p, 'd', -0.2 + cos(w) * 0.09, 0.72, 0.02 + sin(w) * 0.09, -1.4, 1); else main(p, 'd', -0.12, mele(0.3, 0.24, abs(j)), 0.16 + 0.34 * j, 0, 1); main(p, 'g', 0.18, 0.2, u < 0.42 ? 0.14 : 0.14 + 0.3 * j, 0, 1);
    p.tx = 0.3 * j; p.bz = 0.07 * j; p.by -= 0.05 * max(0, -j); p.pgz = 0.15; p.pdz = -0.1; p.pgr = -0.4 * max(0, -j); p.hz = u < 0.42 ? sin(w) * 0.1 : 0; mine(p, u < 0.5 ? 'malin' : 'effort');
  },
  tirTaser(p, u, o) { const k = etapes(u, [0, 0], [0.25, 1], [0.8, 1], [1, 0]), t = u > 0.3 && u < 0.8 ? sin(u * 180) * 0.012 : 0; nu(p, o); o.tenir?.('Taser', 0, { p: [0, -0.06, 0.02], s: 0.95 }); main(p, 'd', mele(-0.2, -0.05, k), mele(0.14, 0.32, k), 0.14 + 0.32 * k + t, 0, 1); main(p, 'g', 0.27, 0.2, 0, 0.3, 0.6); p.ty = -0.35 * k; p.bx = t; p.pgz = 0.1 * k; p.pdz = -0.1 * k; mine(p, 'malin', k); p.pd = -0.7 * k; },
  saboter(p, u, o) { const k = etapes(u, [0, 0], [0.14, 1], [0.86, 1], [1, 0]), a = sin(u * 46), b = sin(u * 61 + 1); nu(p, o); main(p, 'd', -0.11 + a * 0.03, 0.22 + max(0, b) * 0.05, 0.38, 0.5, 0.3); main(p, 'g', 0.11 + b * 0.03, 0.22 + max(0, a) * 0.05, 0.38, 0.5, 0.3); p.tx = 0.2 * k; p.yx = a * 0.5; p.yy = -0.3; mine(p, u < 0.8 ? 'concentre' : 'malin', k); },
  // ---------- fins ----------
  victoire(p, u, o) { // trois bonds, arme au ciel
    const w = u * PI * 3, s = abs(sin(w)), c = abs(cos(w));
    p.cg = 0; if (o.arme) { p.am = 1; p.ax = -0.2; p.ay = 0.52 + s * 0.05; p.az = 0.08; p.arx = -1.25; p.ary = 0; p.arz = 0.2; } else main(p, 'd', -0.24, 0.66, 0.08, -1.4, 1);
    main(p, 'g', 0.26, 0.64 + s * 0.05, 0.05, -1.4, 1); p.by += s * 0.24 - c ** 6 * 0.06; p.pdy = p.pgy = s * 0.2; p.pdz = -0.05 * s; p.pgz = -0.05 * s; p.pdr = p.pgr = s * 0.6; p.ec = (s - 0.45) * 0.22; p.hz = sin(u * 19) * 0.12; p.hx = -0.15; p.vent = 0.6; mine(p, 'rire');
  },
  victoire2(p, u, o, a, boucle) { // la danse : hanches d'un côté, bras de l'autre, puis une pirouette
    const e = boucle ? 1 : borne(cloche(u) * 4), w = u * PI * 8, s = sin(w), c = abs(cos(w)), J = o.v.t === 'J';
    nu(p, o); p.bx = s * 0.055 * e; p.rz = -s * 0.1 * e; p.tz = s * 0.24 * e; p.hz = -s * 0.2 * e; p.by = -c * 0.05 * e; p.ec = (0.5 - c) * 0.1; p.pdy = max(0, s) * 0.08 * e; p.pgy = max(0, -s) * 0.08 * e;
    if (J) { main(p, 'd', -0.22 + s * 0.1, 0.3 - s * 0.14, 0.18, 0, 0.9); main(p, 'g', 0.22 + s * 0.1, 0.3 + s * 0.14, 0.18, 0, 0.9); if (u > 0.55 && u < 0.85) { const k = doux(pas(u, 0.55, 0.85)); p.ry = k * PI * 2; p.by += cloche(k) * 0.2; p.pdy = p.pgy = cloche(k) * 0.16; main(p, 'd', -0.1, 0.62, 0.1, -1.4, 0); main(p, 'g', 0.1, 0.62, 0.1, -1.4, 0); } else if (u >= 0.85) p.ry = PI * 2; }
    else { main(p, 'd', -0.3, 0.5 + s * 0.16, 0.08, -1.3, 0); main(p, 'g', 0.3, 0.5 - s * 0.16, 0.08, -1.3, 0); p.co = 0.6; } // Barry : l'essuie-glace
    mine(p, J ? 'joie' : 'beat'); if (J && u > 0.85) mine(p, 'clin');
  },
  victoire3(p, u, o) { // Barry montre ses biceps, Jerry se tient les côtes et montre du doigt
    const J = o.v.t === 'J', t = abs(sin(u * 34));
    nu(p, o);
    if (J) { const k = etapes(u, [0, 0], [0.12, 1], [0.9, 1], [1, 0]); main(p, 'g', 0.07, 0.12 + t * 0.02, 0.22, 0.5, 0.3); main(p, 'd', -0.14, 0.32, 0.18 + 0.28 * k, 0, 0.6); p.tx = 0.24 * k - t * 0.1; p.hx = -0.3 * t * k; p.by = -0.03 + t * 0.03; p.ec = t * 0.08 - 0.04; p.pgy = t * 0.05; mine(p, 'rire'); p.bo = 0.6 + t * 0.5; }
    else { const k = u < 0.5 ? 1 : -1, v = cloche((u * 2) % 1) ** 0.4; main(p, 'd', -0.32, 0.36 + v * 0.16, 0.02, -1.5, 1); main(p, 'g', 0.32, 0.36 + v * 0.16, 0.02, -1.5, 1); p.co = 1.1; p.gt = 0.15 * v; p.ry = k * 0.4 * v; p.tz = -k * 0.14 * v; p.hy = -k * 0.3 * v; p.tx = -0.12 * v; p.ec = 0.05 * v; mine(p, u < 0.5 ? 'fier' : 'clin'); }
  },
  defaite(p, u, o) { // n'y croit pas, tombe à genoux, sanglote
    const k = doux(pas(u, 0.22, 0.42)), s = u > 0.45 ? abs(sin(u * 26)) : 0, f = 1 - doux(pas(u, 0.92, 1));
    nu(p, o); if (u < 0.22) { const c = pas(u, 0, 0.1); main(p, 'd', -0.17, 0.55 * c + 0.1, 0.26, -1.3, 0.1); main(p, 'g', 0.17, 0.55 * c + 0.1, 0.26, -1.3, 0.1); p.hx = -0.15; mine(p, 'surprise'); return; }
    genou(p, k * f, true); main(p, 'd', mele(-0.17, -0.14, k), mele(0.55, 0.02, k), 0.24, 0.9, 0.2); main(p, 'g', mele(0.17, 0.14, k), mele(0.55, 0.02, k), 0.24, 0.9, 0.2); p.tx = 0.42 * k * f + s * 0.05; p.hx = 0.42 * k * f - s * 0.08; p.ec = -0.1 * k + s * 0.05; mine(p, 'tristesse'); p.bo = 0.15 + s * 0.4; p.pa = 0.7;
  },
  nargue(p, u, o) { const k = etapes(u, [0, 0], [0.18, 1], [0.85, 1], [1, 0]), t = sin(u * 30); libre(p); vers(p, 'g', 0.12, 0.5, 0.4, k, -1.3, 0.05 + 0.3 * abs(t)); p.mgt = t * 0.4 * k; p.tx = 0.15 * k; p.hz = t * 0.12 * k; p.by = abs(t) * 0.03 * k; mine(p, 'nargue', k); },
  ordre(p, u, o) { const k = etapes(u, [0, 0], [0.22, -0.4], [0.42, 1.1], [0.75, 1], [1, 0]); libre(p); vers(p, 'g', 0.12, 0.34, 0.12 + 0.4 * max(0, k), min(1, abs(k)), 0, 0.55); p.tx = 0.16 * k; p.bz = 0.04 * k; p.ec = 0.06 * k; mine(p, 'determine'); p.bo = 0.3 + 0.6 * abs(sin(u * 24)) * max(0, k); },
  craque(p, u, o) { const k = cloche(u) ** 0.4, t = sin(u * 48); nu(p, o); main(p, 'd', -0.22, 0.62 + t * 0.02, 0.16, -1.2, 0.3); main(p, 'g', 0.22, 0.62 - t * 0.02, 0.16, -1.2, 0.3); p.co = 1; p.hz = t * 0.16 * k; p.hx = -0.2 * k; p.rz = sin(u * 16) * 0.1; p.pdy = max(0, t) * 0.07; p.pgy = max(0, -t) * 0.07; mine(p, 'panique'); },
  atterrit(p, u, o) { const c = exp(-u * 6); p.ec -= 0.32 * c - 0.1 * rebond(u, 12, 4); p.by -= 0.11 * c; p.tx += 0.3 * c; p.pdx = -0.04 * c; p.pgx = 0.04 * c; mine(p, 'effort', c); },
  tombe(p, u, o) { const k = etapes(u, [0, 0], [0.2, -0.12], [0.62, 1], [1, 1]), b = rebondSol(u, 0.62); nu(p, o); couche(p, max(0, k)); p.rx = -1.45 * k; p.by += b; mine(p, u < 0.5 ? 'douleur' : 'etourdi'); p.eclat = u < 0.1 ? 1 : 0; },
  releve(p, u, o) { // s'assoit, secoue la tête, saute sur ses pieds
    const k = etapes(u, [0, 1], [0.12, 1.05], [0.4, 0.42], [0.62, 0.42], [0.8, -0.1], [1, 0]), t = u > 0.36 && u < 0.64 ? sin(u * 60) : 0;
    if (u < 0.75) nu(p, o); couche(p, max(0, k)); p.rx = -1.45 * k; p.hy = t * 0.6; p.hx = k * 0.3; p.by += cloche(pas(u, 0.62, 0.92)) * 0.18; p.pdy += cloche(pas(u, 0.66, 0.94)) * 0.12; p.pgy += cloche(pas(u, 0.66, 0.94)) * 0.12; p.ec = u > 0.88 ? -0.18 * cloche(pas(u, 0.88, 1)) : 0; mine(p, u < 0.62 ? 'etourdi' : 'determine');
  },
  mort(p, u, o) { // assommé : le coup le soulève, il tourne de l'œil, tombe raide, rebondit
    const k = etapes(u, [0, 0], [0.12, -0.1], [0.26, 0.12], [0.6, 1], [1, 1]), b = rebondSol(u, 0.6), h = cloche(pas(u, 0.05, 0.5));
    nu(p, o); couche(p, max(0, k)); p.rx = -1.52 * k; p.by += b + h * 0.16; p.pdy += h * 0.14 + b * 1.4; p.pgy += h * 0.18 + b * 1.1; p.pdr -= h * 0.5; p.rz = sin(u * 9) * 0.12 * (1 - u); p.ec = u < 0.12 ? -0.22 : u > 0.6 && u < 0.72 ? -0.16 : 0.05 * (1 - u);
    main(p, 'd', -0.34, mele(0.44, 0.08, pas(u, 0.4, 0.66)) + b, 0.02 - 0.1 * h, -0.6, 0); main(p, 'g', 0.34, mele(0.44, 0.08, pas(u, 0.4, 0.66)) + b, 0.02 - 0.1 * h, -0.6, 0); p.co = 0.8; p.hx = u > 0.6 ? -0.1 : -0.35 * h; p.eclat = u < 0.09 ? 1 : 0; mine(p, u < 0.3 ? 'douleur' : 'assomme');
  },
  souffle(p, u, o) { // soufflé : part en vrille, bras et jambes en étoile, noir de suie
    const v = pas(u, 0, 0.62), k = u < 0.62 ? 0.3 + v * 0.7 : 1, h = sin(v * PI), b = rebondSol(u, 0.62), w = u * 40;
    nu(p, o); couche(p, k); p.rx = -1.52 * k - (1 - doux(v)) * 0.4; p.ry = (1 - v) ** 1.5 * PI * 4; p.by += h * 0.95 + b * 1.5; for (const c of ['d', 'g']) { p['p' + c + 'y'] += h * 0.95 + b * 1.6 + (v < 1 ? sin(w + (c === 'd' ? 0 : 2)) * 0.05 : 0); p['p' + c + 'x'] = (c === 'd' ? -1 : 1) * 0.12 * (1 - pas(u, 0.6, 0.8)); }
    main(p, 'd', -0.38, 0.4 + sin(w) * 0.07 * (1 - v), 0.05, -0.8, 0); main(p, 'g', 0.38, 0.4 - sin(w) * 0.07 * (1 - v), 0.05, -0.8, 0); if (u > 0.6) { main(p, 'd', -0.32, 0.12, 0.03, -0.5, 0); main(p, 'g', 0.32, 0.12, 0.03, -0.5, 0); }
    p.co = 0.8; p.suie = min(1, u * 9) * 0.85; p.eclat = u < 0.06 ? 1 : 0; p.vent = 1.3 * (1 - v); p.ec = u > 0.62 && u < 0.74 ? -0.2 : 0.1 * h; mine(p, u < 0.62 ? 'panique' : 'assomme');
  },
  brule(p, u, o) { // le feu aux fesses, puis tout noir, cligne des yeux, et tombe comme une planche
    if (u < 0.42) { const w = u * 90, s = sin(w), c = 1 - pas(u, 0.36, 0.42); nu(p, o); foulee(p, w, 0.12, 0.2); p.by += abs(cos(w)) * 0.12; p.ry = sin(u * 24) * 0.9; main(p, 'd', -0.3, 0.55 + s * 0.1, 0.05, -1.3, 0); main(p, 'g', 0.3, 0.55 - s * 0.1, 0.05, -1.3, 0); p.co = 0.8; p.hx = -0.35; p.suie = u / 0.42; p.vent = 1.2; mine(p, 'panique'); p.bo = 1.2 * c + 0.1; return; }
    const k = etapes(u, [0.42, 0], [0.68, 0], [0.74, -0.06], [0.92, 1], [1, 1]), b = rebondSol(u, 0.92, 0.5);
    nu(p, o); couche(p, max(0, k)); p.rx = -1.5 * k; p.by += b; main(p, 'd', -0.21, 0.08, 0.04, 0.9, 0.2); main(p, 'g', 0.21, 0.08, 0.04, 0.9, 0.2); p.suie = 1; mine(p, 'neutre'); p.sy = 0.6; if ((u > 0.5 && u < 0.53) || (u > 0.58 && u < 0.61)) { p.pa = 1; p.pb = 0.7; } if (u > 0.76) mine(p, 'assomme');
  },
  foudroye(p, u, o) { // hors de combat par choc électrique : clignote, tremble, fume, bascule tout raide
    if (u < 0.5) { ANIMS.taser(p, u * 1.6, o); p.by += 0.1 * cloche(u * 2) + 0.03; p.pdy += 0.1 * cloche(u * 2); p.pgy += 0.1 * cloche(u * 2); return; }
    const k = etapes(u, [0.5, 0], [0.64, 0], [0.7, -0.08], [0.9, 1], [1, 1]), b = rebondSol(u, 0.9, 0.5), t = u < 0.66 ? sin(u * 150) * 0.03 : 0;
    nu(p, o); couche(p, max(0, k)); p.rx = -1.5 * k; p.by += b; p.rz = t; main(p, 'd', -0.34, 0.4, 0.05, 0, 0); main(p, 'g', 0.34, 0.4, 0.05, 0, 0); p.co = 1; p.suie = 0.6; p.vent = 1.3 * (1 - k); mine(p, u < 0.68 ? 'fou' : 'assomme');
  }
};
// posé sur le dos : k = 0 debout, 1 couché
function couche(p, k) { p.by = -0.125 * k; p.pdz = 0.33 * k; p.pgz = 0.37 * k; p.pdy = 0.06 * k; p.pgy = 0.06 * k; p.pdr = -1.25 * k; p.pgr = -1.4 * k; p.pdx = -0.05 * k; p.pgx = 0.05 * k; main(p, 'd', -0.32, mele(0.12, 0.07, k), 0.06, 0.2, 0.15); main(p, 'g', 0.32, mele(0.12, 0.07, k), 0.06, 0.2, 0.15); }
// un genou (ou les deux) à terre
function genou(p, k, deux = false) { p.by -= 0.115 * k; p.pdz = -0.17 * k; p.pdr = 1.25 * k; p.pdy = 0.05 * k; if (deux) { p.pgz = -0.17 * k; p.pgr = 1.25 * k; p.pgy = 0.05 * k; } else { p.pgz = 0.12 * k; p.pgx = 0.03 * k; } }
const rebondSol = (u, d, f = 1) => (u > d ? abs(sin(pas(u, d, 1) * PI * 2.4)) * (1 - pas(u, d, 1)) ** 2 * 0.14 * f : 0);
Object.assign(ANIMS, GESTES_ARMES); // tir, recharge : une chorégraphie par arme
