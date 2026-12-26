// GESTES DES ARMES : comment chaque arme se porte, se tient, tire et se recharge. Dix armes, dix caractères.
// Principes : on se ramasse (anticipation), le coup part, tout le corps encaisse, on dépasse, on revient, et le visage joue toujours.
import { borne, mele, doux, cloche } from './style.js';
import { place, entre, etapes, poings } from './pose.js';

// p = pose à remplir, u = 0 à 1, o = le personnage (o.arme, o.v.w), a = { angle, duree, … }. Sans autre consigne, le coup part à u = DEPART.
export const DEPART = 0.28;
// Le bon rythme de chaque arme : durée du geste (ms) et instant du départ (part de la durée). Le lancer ainsi :
//   const q = TIRS[v.w]; perso.jouer('tir', { angle, duree: q.duree }); effet à q.duree * q.depart. Avec une autre durée, DEPART s'applique.
export const TIRS = {
  Pistolet: { duree: 980, depart: 0.23 }, Double: { duree: 1100, depart: 0.25 }, Pompe: { duree: 1250, depart: 0.2 }, Assaut: { duree: 950, depart: 0.23 }, AWP: { duree: 1600, depart: 0.33 },
  Roquettes: { duree: 1450, depart: 0.31 }, Flammes: { duree: 1350, depart: 0.2 }, Minigun: { duree: 1550, depart: 0.27 }, Bouclier: { duree: 1150, depart: 0.3 }, Nonos: { duree: 1050, depart: 0.3 }
};
export const RECHARGES = { Pistolet: 900, Double: 1100, Pompe: 1250, Assaut: 1200, AWP: 1300, Roquettes: 1600, Flammes: 1100, Minigun: 1200, Bouclier: 1000, Nonos: 1100 };

const TAU = Math.PI * 2, { sin, abs, floor } = Math;
const choc = (t, f = 9) => (t < 0 ? 0 : t < 0.05 ? 1 : Math.exp(-(t - 0.05) * f));  // recul : tout de suite, tenu un instant, puis amorti (t en secondes)
const rampe = (x, a, b) => doux((x - a) / (b - a));
const bosse = (x, a, b) => (x <= a || x >= b ? 0 : cloche((x - a) / (b - a)));
const palier = (x, a, b, c, d) => rampe(x, a, b) * (1 - rampe(x, c, d));             // monte, reste, redescend
const porter = (p, x, y, z, rx, ry, k) => { p.ax = mele(p.ax, x, k); p.ay = mele(p.ay, y, k); p.az = mele(p.az, z, k); p.arx = mele(p.arx, rx, k); p.ary = mele(p.ary, ry, k); };
const main = (p, c, x, y, z, k = 1) => { p['c' + c] = 1 - k; p[`m${c}x`] = x; p[`m${c}y`] = y; p[`m${c}z`] = z; };                 // c = 'd' ou 'g' : la main lâche l'arme
const profiler = (p, a) => { p.ry += a; p.ary -= a; p.hy -= a; };                   // tourne le corps sans dévier le canon : a > 0, l'épaule droite avance
const pieds = (p, avant, arriere, large = 0) => { p.pgz += avant; p.pdz -= arriere; p.pgx += large; p.pdx -= large; };
const mine = (p, o) => { for (const k in o) p[k] = o[k]; };                         // l'expression du visage

const VIFS = ['ax', 'ay', 'az', 'arx', 'ary', 'tx', 'bz', 'hx', 'rz', 'ec'];
const SECOUSSE = ['ax', 'ay', 'az', 'arx', 'ary', 'rz', 'hx', 'hz', 'ec'], direct = (o, p, cles, k = 0.75) => { for (const c of cles) o.pose[c] = mele(o.pose[c], p[c], k); }; // tremblement : trop rapide pour être adouci
const claquer = (o, p, t) => { if (t >= 0 && t < 0.03) direct(o, p, VIFS, 0.8); }; // l'instant du coup : pas d'adoucissement

// ---------- tirer ---------- av : 0 à 1 avant le coup ; ap : 0 à 1 après ; t : secondes depuis le coup ; m : l'arme ; j : ses pièces mobiles
const TIR = {
  // Pistolet : duel. De profil, bras tendu, puis il souffle sur le canon.
  Pistolet(p, av, ap, t, o, m, j) {
    const vise = etapes(av, [0, 0], [0.4, -0.1], [0.82, 1.12], [1, 1]) * (1 - rampe(ap, 0.22, 0.4)), arme = bosse(av, 0, 0.7), c = choc(t, 11), s = palier(ap, 0.34, 0.5, 0.78, 0.95), pose = Math.max(vise, 0);
    entre(p, m.tenue, m.visee, vise); profiler(p, 0.55 * pose);
    p.ay += arme * 0.1 + c * 0.14; p.arx -= arme * 0.5 + c * 1.2; p.az += pose * 0.06 - c * 0.2;
    porter(p, -0.07, 0.03, 0.43, -1.35, 0, s);
    main(p, 'g', 0.25, 0.07 + pose * 0.05, -0.04 - pose * 0.08); p.mgr = -0.6;
    p.by = -arme * 0.05 + c * 0.03; p.ec = -arme * 0.12 - c * 0.1 + s * 0.04; p.tx = arme * 0.1 - c * 0.35 - s * 0.06; p.bz = -c * 0.05; pieds(p, -0.05 * pose, -0.1 * pose);
    p.hx = -c * 0.25 + s * 0.1; j.culasse = t < 0 ? 0 : borne(1 - t / 0.13);
    mine(p, s > 0.3 ? { bo: 0.34, bl: -0.5, pa: 0.55, so: -0.1, sy: 0.7 } : { pa: 0.42 * pose, so: 0.5 * pose, bo: 0.1 + c * 0.5, bl: 0.6, sy: c });
  },
  // Double : cow-boy. Il fait tourner ses revolvers, tire à gauche et à droite, et recommence à les faire tourner.
  Double(p, av, ap, t, o, m, j) {
    const vise = etapes(av, [0, 0], [0.45, -0.25], [0.86, 1.1], [1, 1]) * (1 - rampe(ap, 0.5, 0.72)), d = choc(t) + choc(t - 0.22), g = choc(t - 0.11), r = palier(ap, 0.45, 0.6, 0.85, 1), tour = -TAU * (rampe(av, 0, 0.6) + 2 * rampe(ap, 0.48, 0.92));
    entre(p, m.tenue, m.visee, vise); p.ax -= 0.03; const x = p.ax, y = p.ay, z = p.az + vise * 0.06, rx = p.arx, ry = p.ary * (1 - borne(vise));
    p.az = z - d * 0.14; p.ay = y + d * 0.08 + r * 0.06; p.arx = rx - d * 0.95;
    j.gauche = [-x, y + g * 0.08 + r * 0.06, z - g * 0.14, rx - g * 0.95, -ry, 0]; j.tour = j.tourG = tour; j.cran = (t > 0 && t < 0.05) || (t > 0.11 && t < 0.16) || (t > 0.22 && t < 0.27);
    const q = (g - d) * 0.2; p.ry = q; p.hy = -q; p.tx = vise * 0.08 - (d + g) * 0.16; p.by = -bosse(av, 0, 0.8) * 0.06 + (d + g) * 0.02; p.ec = -bosse(av, 0, 0.8) * 0.14 + r * 0.06 - (d + g) * 0.05; p.rz = sin(t * 28) * 0.05 * (d + g);
    pieds(p, 0.05, 0.05, 0.05 * borne(vise)); mine(p, { bo: 0.45 + (d + g) * 0.4, bl: 1, pa: r > 0.4 ? 0.5 : 0.1, so: vise * 0.35 - r * 0.3, sy: 0.5 });
  },
  // Pompe : l'énorme coup de tromblon l'envoie valser, puis « clac-clac ».
  Pompe(p, av, ap, t, o, m, j) {
    const vise = rampe(av, 0.1, 0.75) * (1 - rampe(ap, 0.72, 0.95)), arme = bosse(av, 0.35, 1.25), c = choc(t, 5.5), v = choc(t, 13), pompe = palier(ap, 0.4, 0.47, 0.54, 0.62), tenu = palier(ap, 0.28, 0.4, 0.68, 0.86), coup = bosse(ap, 0.4, 0.5) + bosse(ap, 0.55, 0.66);
    entre(p, m.tenue, m.visee, vise); p.az -= c * 0.24 - arme * 0.02; p.arx -= c * 1.0; p.ay += c * 0.12;
    porter(p, -0.2, 0.12, 0.24, -0.75, 0.25, tenu * 0.9); p.ay -= coup * 0.05; p.arx += coup * 0.12; j.pompe = pompe;
    p.by = -arme * 0.07 + bosse(t, 0, 0.28) * 0.2 - bosse(t, 0.26, 0.42) * 0.08; p.ec = -arme * 0.2 + v * 0.18 - bosse(t, 0.24, 0.44) * 0.2 - coup * 0.05; p.bz = arme * 0.05 - c * 0.2; p.tx = arme * 0.24 - c * 0.62; p.hx = arme * 0.1 - c * 0.35;
    const saut = bosse(t, 0, 0.28); p.pgz = 0.12 * vise - c * 0.18 + saut * 0.1; p.pdz = -0.08 * vise - c * 0.2 + saut * 0.12; p.pgy = saut * 0.18; p.pdy = saut * 0.13; p.pgr = -saut * 0.9; p.pdr = -saut * 0.6;
    mine(p, t < 0 ? { pa: 0.35 + arme * 0.5, so: 0.6 * vise, bo: 0.08, bl: 0.3 } : tenu > 0.3 ? { pa: 0.4, so: 0.45, bo: 0.2, bl: 1, sy: 0.2 } : { pa: 0, so: -0.3, sy: 1.6 * c, bo: 0.3 + c, bl: 0.9 });
  },
  // Assaut : le professionnel. Penché en avant, il serre les dents pendant la rafale.
  Assaut(p, av, ap, t, o, m, j) {
    const vise = etapes(av, [0, 0], [0.75, 1.06], [1, 1]) * (1 - rampe(ap, 0.62, 0.9)), feu = t >= 0 && t < 0.26 ? 1 : 0, saccade = feu ? 1 - (t % 0.06) / 0.06 : 0, monte = rampe(t, 0, 0.2) * (1 - rampe(t, 0.26, 0.42)), cote = feu * (floor(t / 0.06) % 2 ? 1 : -1), r = palier(ap, 0.46, 0.56, 0.66, 0.8);
    entre(p, m.tenue, m.visee, vise); p.az -= saccade * 0.09 + monte * 0.05; p.arx -= saccade * 0.1 + monte * 0.34; p.ary += cote * 0.05; p.ay += monte * 0.05;
    p.tx = 0.22 * vise - monte * 0.36 - saccade * 0.06; p.bz = 0.04 * vise - monte * 0.09 - saccade * 0.02; p.by = -0.05 * vise + saccade * 0.012; p.ec = saccade * 0.05 - 0.05 * vise + r * 0.1; p.rz = cote * 0.04; profiler(p, -0.18 * vise); pieds(p, 0.13 * vise, 0.12 * vise, 0.03);
    p.hx = 0.06 * vise - monte * 0.16 - r * 0.2 + saccade * 0.05; p.hz = -0.08 * vise + cote * 0.07; if (feu) direct(o, p, SECOUSSE);
    mine(p, r > 0.3 ? { bo: 0.42, bl: -0.2, pa: 0.6, so: -0.1 } : { pa: 0.4 * vise + feu * 0.15, so: 0.7 * vise, bo: 0.1 + feu * 0.45 + saccade * 0.15, bl: 0.5 + feu * 0.6 }); // il souffle après la rafale
  },
  // AWP : il retient son souffle. Longue immobilité, un seul coup énorme, il réarme la culasse et relève un sourcil.
  AWP(p, av, ap, t, o, m, j) {
    const vise = rampe(av, 0, 0.42) * (1 - rampe(ap, 0.66, 0.9)), souffle = palier(av, 0.4, 0.62, 0.95, 1.2), c = choc(t, 6), v = choc(t, 14), l = palier(ap, 0.3, 0.38, 0.56, 0.62), tire = palier(ap, 0.38, 0.45, 0.48, 0.56), mainD = palier(ap, 0.24, 0.31, 0.6, 0.68);
    entre(p, m.tenue, m.visee, vise); p.az += c * 0.14; p.arx -= c * 0.62 + mainD * 0.12; p.ay -= c * 0.02; j.levier = l; j.tirette = tire;
    if (mainD > 0) main(p, 'd', p.ax - 0.13, p.ay + 0.12 + l * 0.05, p.az - 0.05 - tire * 0.15, mainD);
    p.ec = souffle * 0.07 - v * 0.2 - bosse(av, 0, 0.4) * 0.1; p.tx = 0.1 * vise - c * 0.5; p.bz = -c * 0.17; p.by = -0.05 * vise + bosse(t, 0, 0.22) * 0.09; profiler(p, 0.12 * vise);
    p.hx = 0.16 * vise - c * 0.5; p.hz = 0.17 * vise * (1 - c); p.pgz = 0.12 * vise - c * 0.13; p.pdz = -0.13 * vise - c * 0.13; p.pgr = -c * 0.5; p.pdr = -c * 0.4;
    mine(p, t < 0 ? { pa: 0.5 * vise + souffle * 0.12, so: 0.35 * vise, bo: 0.04, bl: -0.4 * souffle } : c > 0.35 ? { pa: 0, sy: 1.6, bo: 0.7, bl: 0.6, so: -0.2 } : { pa: 0.35, so: -0.35, sy: 0.9, bo: 0.22, bl: 1 });
  },
  // Roquettes : il se bouche l'oreille, ferme les yeux… et reste tout secoué.
  Roquettes(p, av, ap, t, o, m, j) {
    const vise = rampe(av, 0, 0.5) * (1 - rampe(ap, 0.75, 0.97)), peur = palier(av, 0.4, 0.75, 1, 1.3) * (1 - rampe(ap, 0.1, 0.22)), c = choc(t, 5), v = choc(t, 12), tr = t < 0 ? 0 : borne(1 - t / 0.55), sonne = palier(ap, 0.2, 0.3, 0.62, 0.8);
    entre(p, m.tenue, m.visee, vise); p.arx -= c * 0.5 - sin(t * 40) * 0.05 * tr; p.az -= c * 0.17; p.ay += c * 0.05 - bosse(av, 0, 0.5) * 0.04; j.roquette = t < 0 ? 1 : 0;
    main(p, 'g', 0.3, 0.56, 0.12, Math.max(peur, sonne * 0.0)); p.mgr = -0.9;
    p.by = -0.09 * peur + bosse(t, 0, 0.3) * 0.13; p.ec = -0.2 * peur + v * 0.2 - bosse(t, 0.27, 0.45) * 0.16 + sin(t * 34) * 0.05 * tr; p.tx = 0.05 * peur - c * 0.35; p.bz = -c * 0.13; p.rz = -0.07 * vise + sin(t * 26) * 0.09 * tr;
    p.hy = 0.35 * peur; p.hz = -0.12 * peur + sin(t * 30) * 0.24 * sonne; p.hx = -c * 0.3; p.pgx = 0.05 * vise; p.pdx = -0.05 * vise; p.pgz = 0.1 * vise - c * 0.1; p.pdz = -0.1 * vise - c * 0.08; const s = bosse(t, 0, 0.3); p.pgy = s * 0.1; p.pdy = s * 0.07;
    mine(p, peur > 0.35 ? { pa: 1, so: -0.45, bo: 0.5, bl: 1, sy: -0.4 } : sonne > 0.25 ? { pa: 0.25 + abs(sin(t * 14)) * 0.5, sy: 1.2, so: -0.35, bo: 0.55, bl: 0.1, yx: sin(t * 15), yy: sin(t * 19) } : { pa: 0.25 * vise, so: 0.3 * vise, bo: 0.15 });
  },
  // Flammes : le fou rire. Il arrose de gauche à droite, tête en arrière.
  Flammes(p, av, ap, t, o, m, j) {
    const vise = rampe(av, 0.1, 0.85) * (1 - rampe(ap, 0.72, 0.95)), jet = t < 0 ? 0 : palier(t, 0, 0.05, 0.5, 0.62), q = sin(t * 70) * jet, rire = sin(t * 24) * jet, fin = palier(ap, 0.62, 0.7, 0.85, 0.98);
    entre(p, m.tenue, m.visee, vise); p.arx += -bosse(av, 0, 0.9) * 0.35 - jet * 0.05; p.ay += q * 0.012; p.az += q * 0.02 - jet * 0.05; p.ary += sin(t * 9.5) * 0.24 * jet; j.feu = jet; j.souffle = fin > 0.4 ? 0.35 : 1;
    p.by = -0.07 * vise - bosse(av, 0, 0.9) * 0.03 + rire * 0.012; p.ec = -bosse(av, 0, 0.9) * 0.14 + rire * 0.05; p.tx = -0.12 * jet - 0.06 * vise + fin * 0.12; p.ry = sin(t * 9.5) * 0.14 * jet; p.hx = -0.28 * jet + rire * 0.09; p.hz = rire * 0.05; p.bz = -0.05 * jet; pieds(p, 0.13 * vise, 0.09 * vise, 0.06 * vise);
    mine(p, jet > 0.2 ? { bo: 0.85 + rire * 0.3, bl: 1.1, pa: 0.3, so: 0.55, sy: 0.4 } : fin > 0.3 ? { bo: 0.25, bl: 1, pa: 0.55, so: 0.1 } : { bo: 0.25, bl: 1, pa: 0.3, so: 0.6 * vise });
  },
  // Minigun : ça monte en régime, puis ça le secoue comme un marteau-piqueur et ça le fait reculer.
  Minigun(p, av, ap, t, o, m, j) {
    const vise = rampe(av, 0, 0.45) * (1 - rampe(ap, 0.72, 0.95)), feu = t < 0 ? 0 : palier(t, 0, 0.02, 0.46, 0.54), lance = rampe(av, 0.15, 1), s = Math.max(feu, lance * (t < 0 ? 0.28 : 0)), q = sin(t * 125 + av * 40) * s, r = sin(t * 83 + av * 31) * s, recule = t < 0 ? 0 : rampe(t, 0, 0.5) * (1 - rampe(ap, 0.72, 0.95)), ouf = palier(ap, 0.52, 0.62, 0.75, 0.95);
    entre(p, m.tenue, m.visee, vise); p.az += q * 0.035 - feu * 0.05; p.ay += r * 0.022 - ouf * 0.05; p.arx += r * 0.05 - feu * 0.04 + ouf * 0.12; p.ary += q * 0.03 + sin(t * 8) * 0.08 * feu; j.tourne = t < 0 ? 8 + 40 * lance : feu > 0.1 ? 48 : undefined; j.recul = feu * (q > 0 ? 1 : 0);
    p.by = -0.08 * vise + r * 0.012; p.ec = r * 0.05 - bosse(av, 0, 0.6) * 0.1 - ouf * 0.1; p.tx = -0.1 * vise - 0.12 * feu + ouf * 0.18; p.bz = -0.15 * recule; p.rz = q * 0.045; p.hx = -0.1 * feu + r * 0.06 + ouf * 0.15; p.hz = q * 0.08; p.hy = r * 0.04;
    if (s > 0.1) direct(o, p, SECOUSSE, 0.7);
    const pas = sin(t * 26) * feu; p.pgz = 0.14 * vise - 0.13 * recule; p.pdz = -0.12 * vise - 0.13 * recule; p.pgx = 0.07 * vise; p.pdx = -0.07 * vise; p.pgy = Math.max(0, pas) * 0.05; p.pdy = Math.max(0, -pas) * 0.05;
    mine(p, feu > 0.1 ? { bo: 0.62 + q * 0.25, bl: 1.1, pa: 0.12, sy: 1.3, so: 0.5 } : ouf > 0.3 ? { bo: 0.4, bl: 0, pa: 0.7, so: -0.4 } : { bo: 0.1 + s, bl: 0.9, pa: 0.35 * vise, so: 0.6 * vise });
  },
  // Bouclier : il disparaît derrière, sort de côté le temps d'un coup, et se recache aussitôt.
  Bouclier(p, av, ap, t, o, m, j) {
    const cache = palier(av, 0, 0.35, 0.5, 0.72) + palier(ap, 0.16, 0.32, 0.5, 0.72), sort = etapes(av, [0, 0], [0.45, 0], [0.85, 1.12], [1, 1]) * (1 - rampe(ap, 0.1, 0.28)), c = choc(t, 11), oeil = palier(ap, 0.62, 0.72, 0.88, 1), e = m.epais || 0;
    entre(p, m.tenue, m.visee, borne(sort)); porter(p, -0.33, 0.06, 0.12, -1.2, 0.1, borne(cache)); p.az += sort * 0.2 - c * 0.16; p.ax -= sort * 0.04; p.arx -= c * 1.05; p.ay += c * 0.1; j.culasse = t < 0 ? 0 : borne(1 - t / 0.13);
    j.ecu = [0.02 + sort * 0.05, 0.13 + cache * 0.17 - sort * 0.02 + oeil * 0.02, 0.42 + e + cache * 0.1 + sort * 0.03 - c * 0.03, -0.06 - cache * 0.08, -sort * 0.1, -sort * 0.14];
    p.by = -0.13 * borne(cache) - oeil * 0.03; p.ec = -0.2 * borne(cache) + sort * 0.05; p.rz = 0.2 * sort; p.bx = -0.06 * sort; p.tx = 0.12 * cache + 0.08 * sort - c * 0.15; p.hz = -0.12 * sort; p.hx = 0.08 * cache - c * 0.1 - oeil * 0.12; p.bz = -0.05 * borne(cache); pieds(p, 0.06, 0.08, 0.04); p.pdx -= 0.05 * sort;
    mine(p, cache > 0.4 ? { pa: 0.85, so: -0.35, sy: 0.3, bo: 0.12, bl: 0.2 } : oeil > 0.2 ? { pa: 0.15, so: -0.4, sy: 1.1, bo: 0.1, yx: sin(ap * 24) } : { pa: 0.3 * sort, so: 0.5 * sort, bo: 0.15 + c * 0.4, bl: 0.7 });
  },
  // Nonos : grand moulinet au gourdin. Il touche 90 ms après le départ, comme une balle.
  Nonos(p, av, ap, t, o, m, j) {
    const arme = etapes(av, [0, 0], [0.7, 1], [1, 1]), f = t < 0 ? 0 : doux(t / 0.1), rebond = t < 0.1 ? 0 : choc(t - 0.1, 9), retour = rampe(ap, 0.42, 0.78), tourne = t < 0 ? 0 : bosse(t, 0.08, 0.5), k = 1 - retour, fier = palier(ap, 0.62, 0.74, 0.9, 1);
    place(p, m.tenue); porter(p, -0.3, 0.5, -0.02, -2.75, -0.3, arme * (1 - f) * k); porter(p, -0.12, 0.16, 0.36, 0.42, 0.18, f * k); p.arx -= rebond * 0.35 * (0.5 + 0.5 * sin(t * 46)); p.ay += rebond * 0.05;
    p.ry = arme * -0.75 * (1 - f) * k + f * k * 0.55; p.hy = -p.ry * 0.7; p.by = -bosse(av, 0, 0.7) * 0.06 + bosse(av, 0.6, 1.5) * 0.1 * (1 - f) + (t > 0 && t < 0.1 ? (1 - f) * 0.1 : 0) - rebond * 0.05; p.ec = arme * 0.1 * (1 - f) - bosse(av, 0, 0.6) * 0.14 - rebond * 0.24 + fier * 0.05; p.tx = -arme * 0.25 * (1 - f) + f * k * 0.5; p.bz = f * k * 0.12; p.hx = -f * k * 0.25;
    main(p, 'g', mele(0.3, 0.34, f), 0.2 + arme * 0.18 * k, mele(0.1, -0.12, f)); p.pgz = 0.16 * f * k; p.pdz = -0.14 * f * k; p.pdr = 0.5 * f * k; p.pgy = bosse(av, 0.6, 1.4) * 0.08 * (1 - f); p.rz = tourne * 0.12 * k;
    mine(p, t < 0 ? { pa: 0.15, so: 0.65, bo: 0.2 + arme * 0.5, bl: 0.9 } : fier > 0.2 ? { pa: 0.75, bo: 0.55, bl: 1.1, so: -0.2, sy: 0.6 } : { pa: 0.3 + rebond * 0.7, so: 0.7, bo: 0.75, bl: 1 });
  }
};

// ---------- recharger ---------- u de 0 à 1
const REC = {
  Pistolet(p, u, o, m, j) { // un chargeur frappé d'une claque, la culasse claque aussi
    const k = palier(u, 0, 0.2, 0.8, 1), tape = bosse(u, 0.36, 0.5), c = palier(u, 0.6, 0.66, 0.68, 0.74);
    porter(p, -0.1, 0.24, 0.3, -0.7, 0.5, k); p.ay += tape * 0.08; p.ec = -tape * 0.12; main(p, 'g', mele(0.22, 0.0, palier(u, 0.18, 0.42, 0.5, 0.8)), mele(0.0, 0.12, palier(u, 0.2, 0.42, 0.5, 0.8)) + c * 0.2, mele(0.05, 0.28, palier(u, 0.18, 0.4, 0.5, 0.8)));
    j.culasse = c; p.hx = 0.2 * k; mine(p, { yy: -0.7 * k, pa: 0.25, bo: 0.1 + tape * 0.3, bl: 0.7 });
  },
  Double(p, u, o, m, j) { // les barillets tournent près de ses oreilles : il écoute
    const k = palier(u, 0, 0.2, 0.75, 1), x = sin(u * 26) * 0.05 * k; porter(p, -0.37, 0.24, 0.24, -1.25, -0.35, k); p.ay += x; j.gauche = [-p.ax, p.ay - x * 2, p.az, p.arx, -p.ary, 0]; j.barillet = u * 40 * k;
    p.ec = sin(u * 30) * 0.04 * k; p.hx = 0.16 * k; p.hz = sin(u * 12) * 0.1 * k; mine(p, { bl: 1, bo: 0.35, yy: -0.5 * k, pa: 0.3 });
  },
  Pompe(p, u, o, m, j) { // trois cartouches poussées par-dessous, puis on arme
    const k = palier(u, 0, 0.14, 0.86, 1), i = u > 0.14 && u < 0.62 ? abs(sin((u - 0.14) / 0.48 * Math.PI * 3)) : 0, q = palier(u, 0.68, 0.73, 0.77, 0.83); porter(p, -0.18, 0.2, 0.24, -0.55, 0.75, k); p.ay += i * 0.03 - q * 0.04;
    if (u < 0.64) { j.appui = 1; m.appui.set(-0.02, -0.12 + i * 0.12, 0.06 + i * 0.06); } j.pompe = q; p.ec = -i * 0.05 - q * 0.08; p.hx = 0.25 * k; p.hy = 0.15 * k; mine(p, { yy: -0.8 * k, pa: 0.3, bo: 0.08 + i * 0.12, bl: 0.2, so: 0.2 });
  },
  Assaut(p, u, o, m, j) { // le chargeur vide tombe, le neuf remonte et s'enclenche
    const k = palier(u, 0, 0.15, 0.85, 1), n = borne((u - 0.42) / 0.26), clac = bosse(u, 0.66, 0.8); porter(p, -0.2, 0.2, 0.24, -0.35, 0.7, k); p.ay += clac * 0.09; p.arx -= clac * 0.2;
    if (u < 0.4) { j.chargeur = rampe(u, 0.14, 0.38); j.appui = 1; m.appui.set(0.1, -0.12 - rampe(u, 0.15, 0.4) * 0.25, 0.2 - rampe(u, 0.15, 0.4) * 0.3); }
    else if (n < 1) { const y = mele(-0.45, 0.06, doux(n)); j.neuf = [mele(0.16, 0, n), y, mele(-0.05, 0.2, n), (1 - n) * 0.6]; j.appui = 1; m.appui.set(j.neuf[0], y - 0.2, j.neuf[2] + 0.06); }
    p.ec = -clac * 0.12; p.hx = 0.2 * k; mine(p, { yy: -0.7 * k, pa: 0.3, so: 0.3, bo: clac * 0.4, bl: 0.8 });
  },
  AWP(p, u, o, m, j) { // culasse ouverte, une cartouche, culasse fermée
    const k = palier(u, 0, 0.16, 0.86, 1), ouvre = palier(u, 0.16, 0.24, 0.72, 0.8), tire = palier(u, 0.24, 0.32, 0.62, 0.72), md = palier(u, 0.12, 0.2, 0.78, 0.86), clac = bosse(u, 0.68, 0.8); porter(p, -0.15, 0.2, 0.26, -0.2, 0.6, k); j.levier = ouvre; j.tirette = tire;
    main(p, 'd', p.ax - 0.12, p.ay + 0.15, p.az - 0.05 - tire * 0.14, md); if (u > 0.34 && u < 0.6) { const n = bosse(u, 0.34, 0.6); j.appui = 1; m.appui.set(0.08, 0.02 + n * 0.16, 0.2 - n * 0.14); }
    p.ec = -clac * 0.08; p.hx = 0.24 * k; p.hz = 0.1 * k; mine(p, { yy: -0.7 * k, pa: 0.35, bo: 0.12, bl: -0.3, so: 0.1 });
  },
  Roquettes(p, u, o, m, j) { // il redresse le tube, attrape une roquette dans son dos, l'enfile par-devant et tape dessus
    const k = palier(u, 0, 0.18, 0.84, 1), n = rampe(u, 0.3, 0.56), e = rampe(u, 0.56, 0.68), tape = bosse(u, 0.72, 0.82); porter(p, -0.3, 0.04, 0.24, -0.9, 0.3, k); p.ay -= tape * 0.04;
    j.roquette = u > 0.24 ? 1 : 0; const y = mele(-0.1, 0.18, n), x = mele(0.62, 0, n), z = mele(-0.05, 0.86, n) - e * 0.46; if (u < 0.7) j.neuve = [x, y, z, (1 - n) * -0.8];
    j.appui = 1; if (u < 0.24) m.appui.set(0.5, -0.05, 0.0); else m.appui.set(x + 0.02, y - 0.04, z + 0.12 + (u > 0.68 ? 0.22 + tape * -0.12 : 0));
    p.ec = -tape * 0.12 + sin(u * 20) * 0.02; p.hx = -0.12 * k; p.tx = -0.08 * k; p.rz = 0.05 * k; mine(p, { yy: 0.3 * k, pa: 0.2, so: -0.1, bo: 0.15 + tape * 0.4, bl: 0.7, sy: 0.4 });
  },
  Flammes(p, u, o, m, j) { // deux tapes sur le cadran, il secoue, la veilleuse repart d'un coup
    const k = palier(u, 0, 0.18, 0.84, 1), i = bosse(u, 0.2, 0.32) + bosse(u, 0.34, 0.46), s = palier(u, 0.48, 0.52, 0.62, 0.68); porter(p, -0.2, 0.16, 0.24, -0.3, 0.5, k); p.arx += sin(u * 90) * 0.14 * s;
    if (u > 0.15 && u < 0.5) { j.appui = 1; m.appui.set(0.05, 0.42 - i * 0.1, 0.02); } j.feu = palier(u, 0.7, 0.74, 0.8, 0.9) * 1.6; j.souffle = u < 0.7 ? 0.35 : 1; const surprise = palier(u, 0.7, 0.74, 0.86, 0.96); p.ec = -i * 0.05 + surprise * 0.1; p.hx = 0.2 * k - surprise * 0.4; p.tx = -surprise * 0.15; mine(p, surprise > 0.3 ? { pa: 0, sy: 1.6, bo: 0.7, bl: 0.5, so: -0.2 } : { yy: -0.6 * k, pa: 0.3, bo: 0.1, so: 0.25 });
  },
  Minigun(p, u, o, m, j) { // grande claque sur le tambour, et un tour pour voir
    const k = palier(u, 0, 0.18, 0.84, 1), tape = bosse(u, 0.3, 0.44) + bosse(u, 0.46, 0.58); porter(p, -0.22, 0.1, 0.2, -0.25, 0.35, k); if (u > 0.18 && u < 0.62) { j.appui = 1; m.appui.set(0.24, 0.06 - tape * 0.12, 0.2); } j.tourne = u > 0.6 && u < 0.86 ? 30 : 0;
    p.ay -= tape * 0.04; p.ec = -tape * 0.12 + palier(u, 0.6, 0.66, 0.8, 0.9) * sin(u * 200) * 0.03; p.tx = -0.12 * k; p.hx = 0.14 * k; mine(p, { yy: -0.6 * k, pa: 0.25, so: 0.4, bo: 0.2 + tape * 0.4, bl: 1 });
  },
  Bouclier(p, u, o, m, j) { // à l'abri, il s'y prend en cachette
    const k = palier(u, 0, 0.2, 0.8, 1), tape = bosse(u, 0.4, 0.55); porter(p, -0.24, 0.12, 0.14, -0.9, 0.6, k); j.ecu = [0.02, 0.26, 0.52 + (m.epais || 0), -0.12, 0, 0]; j.culasse = palier(u, 0.6, 0.66, 0.7, 0.76); p.by = -0.12 * k; p.ec = -0.14 * k - tape * 0.08; p.hx = 0.12 * k; p.tx = 0.06 * k; mine(p, { yy: -0.6 * k, yx: -0.5 * k, pa: 0.4, bo: 0.1, sy: 0.4 });
  },
  Nonos(p, u, o, m, j) { // l'os, il finit par le mordiller
    const k = palier(u, 0, 0.22, 0.8, 1), mord = abs(sin(u * 22)) * palier(u, 0.24, 0.3, 0.72, 0.8); place(p, m.tenue); porter(p, -0.33, 0.37, 0.4, -0.12, 1.45, k); p.ay -= mord * 0.03; main(p, 'g', 0.24, 0.4, 0.42, k); p.ec = mord * 0.06; p.hx = 0.1 * k + mord * 0.12; p.hz = sin(u * 14) * 0.12 * k; mine(p, { bo: 0.2 + mord * 0.7, bl: 1.1, pa: 0.6 * k, so: -0.2, sy: 0.4 });
  }
};

// ---------- porter, attendre, viser ---------- s'ajoute aux allures de base : poids, posture et visage de chaque arme. u en secondes.
const ATTEND = {
  Pistolet(p, u, o, m, j) { const t = u % 7.5; main(p, 'g', 0.24, 0.06, 0.0); p.mgr = -0.7; p.rz += 0.035; p.hz -= 0.04; if (t < 0.55) { j.tour = -TAU * doux(t / 0.55); p.ay += cloche(t / 0.55) * 0.08; p.bl = 1; p.bo = 0.2; } },
  Double(p, u, o, m, j) { const t = u % 5.5; p.bl = 0.9; if (t < 0.9) { j.tour = -TAU * 2 * doux(t / 0.9); j.tourG = -TAU * 2 * doux((t - 0.12) / 0.78); p.ay += cloche(t / 0.9) * 0.07; p.bo = 0.35; } p.pgx += 0.03; p.pdx -= 0.03; },
  Pompe(p, u) { p.tx -= 0.05; p.bl = 0.2 + abs(sin(u * 5)) * 0.35; p.bo = 0.06 + abs(sin(u * 5)) * 0.05; p.pa = Math.max(p.pa, 0.3); }, // il mâchonne
  Assaut(p, u) { p.tx += 0.05; p.so = 0.25; p.ary += sin(u * 0.8) * 0.12; p.hy += sin(u * 0.8) * 0.15; },
  AWP(p, u) { p.tx -= 0.03; p.pa = Math.max(p.pa, 0.25); p.hx += 0.04; p.arx += sin(u * 1.1) * 0.03; },
  Roquettes(p, u) { const t = u % 6, h = t < 0.45 ? cloche(t / 0.45) : 0; p.rz += 0.05; p.hz -= 0.12; p.ay += h * 0.1; p.ec += h * 0.08 - (t > 0.45 && t < 0.7 ? cloche((t - 0.45) / 0.25) * 0.12 : 0); }, // il recale le tube
  Flammes(p, u, o, m) { const t = u % 6; if (t > 3 && t < 5) { const k = palier(t, 3, 3.4, 4.6, 5); p.arx -= 0.75 * k; p.ay += 0.06 * k; p.hx += 0.14 * k; p.yy = -0.5 * k; p.bl = 0.4 + k * 0.7; p.bo = 0.1 + 0.35 * k; p.so = 0.35 * k; } }, // il admire sa petite flamme
  Minigun(p, u, o, m) { const r = sin(u * 3.4); p.tx -= 0.13; p.by -= 0.035; p.ec += r * 0.035; p.ay += r * 0.012; p.hx += 0.06; p.bo = 0.16 + r * 0.1; p.so = -0.18; p.pgx += 0.05; p.pdx -= 0.05; }, // c'est lourd
  Bouclier(p, u, o, m, j) { const t = u % 5, k = t < 1 ? palier(t, 0, 0.2, 0.75, 1) : 0; p.by -= 0.035 + k * 0.05; p.tx += 0.07; j.ecu = [0, 0.13 + k * 0.12, 0.42 + (m.epais || 0), -0.06, 0, 0]; if (k > 0.3) { p.pa = 0.1; p.yx = sin(u * 9); } },
  Nonos(p, u) { const t = u % 4, h = t < 0.7 ? abs(sin(t / 0.7 * TAU)) : 0; main(p, 'g', 0.25, 0.08, 0.02); p.mgr = -0.6; p.arx -= h * 0.14; p.ay += h * 0.03; p.bl = 1; p.bo = 0.3 + h * 0.15; p.hz += sin(u * 2) * 0.05; } // il se tapote l'épaule
};
const GUETTE = { // en surveillance : prêt à tirer
  Pistolet(p) { profiler(p, 0.4); main(p, 'g', 0.24, 0.08, -0.06); p.mgr = -0.6; }, Double(p) { p.ary -= 0.12; p.bl = 0.8; p.pgx += 0.05; p.pdx -= 0.05; }, Pompe(p) { p.tx += 0.08; p.by -= 0.03; },
  Assaut(p) { profiler(p, -0.18); p.tx += 0.1; p.hz -= 0.08; }, AWP(p, u) { p.by -= 0.06; p.pgz += 0.06; p.pdz -= 0.08; p.hx += 0.14; p.hz += 0.15; p.ec = sin(u * 1.4) * 0.012; p.yx *= 0.3; }, Roquettes(p) { p.hz -= 0.1; p.rz -= 0.04; p.by -= 0.02; },
  Flammes(p, u) { p.tx -= 0.06; p.bl = 1; p.bo = 0.25; p.ary += sin(u * 1.3) * 0.15; }, Minigun(p, u) { p.tx -= 0.12; p.by -= 0.04; p.pgx += 0.06; p.pdx -= 0.06; p.ay += sin(u * 40) * 0.003; }, Bouclier(p) { p.by -= 0.05; p.tx += 0.1; }, Nonos(p, u) { p.arx += sin(u * 5) * 0.1; p.bl = 0.8; p.bo = 0.3; main(p, 'g', 0.26, 0.24, 0.16); }
};
const MARCHE = { // en route : le poids se sent
  Pistolet(p) { porter(p, -0.25, 0.1, 0.16, -0.5, 0.1, 1); p.az -= p.pdz * 0.5; main(p, 'g', 0.25, 0.12, -p.pgz * 1.1 + 0.05); }, Double(p, u, o, m, j) { p.ax -= 0.04; const x = -p.ax, z = p.az; p.az = z - p.pdz * 0.5; j.gauche = [x, p.ay, z - p.pgz * 0.5, p.arx, -p.ary, 0]; },
  Pompe(p) { p.arx += p.pdz * 0.6; }, Assaut(p) { p.ary += p.pdz * 0.5; }, AWP(p) { p.arx -= 0.15 - p.pdz * 0.4; p.ay += 0.03; }, Roquettes(p) { p.ay += abs(p.pdz) * 0.12; p.hz -= 0.1; p.arx += p.pdz * 0.3; }, Flammes(p) { p.arx += p.pdz * 0.4; },
  Minigun(p) { p.tx -= 0.24; p.rz *= 1.7; p.by -= 0.03; p.ay -= abs(p.pdz) * 0.12; p.ary += p.pdz * 0.6; p.so = -0.25; p.bo = 0.4; }, Bouclier(p, u, o, m, j) { p.by -= 0.04; p.tx += 0.06; j.ecu = [0, 0.15 + abs(p.pdz) * 0.1, 0.43 + (m.epais || 0), -0.14, p.pdz * 0.3, 0]; }, Nonos(p) { p.arx += p.pdz * 0.5; main(p, 'g', 0.26, 0.14, -p.pgz * 1.1 + 0.05); p.bl = 1; }
};
export function posture(p, u, o, allure) {
  const m = o.arme; if (!m || p.am < 0.5) return;
  if (allure === 'repos') { if (o.v.loaded === false && m.nom === 'Roquettes') p.arx += 0.2; ATTEND[m.nom]?.(p, u, o, m, m.jeu); }
  else if (allure === 'garde') GUETTE[m.nom]?.(p, u, o, m, m.jeu); else MARCHE[m.nom]?.(p, u, o, m, m.jeu);
}

export const GESTES_ARMES = {
  tir(p, u, o, a) {
    const m = o.arme; if (!m) return o.anims.poing(p, u, o, a);
    const q = TIRS[m.nom], juste = abs(a.duree - q.duree) < 2, d = juste ? q.depart : DEPART;
    place(p, m.tenue); p.cd = 1; p.cg = m.appui ? 1 : 0;
    TIR[m.nom](p, borne(u / d), borne((u - d) / (1 - d)), (u - d) * a.duree / 1000, o, m, m.jeu);
    claquer(o, p, (u - d) * a.duree / 1000);
  },
  recharge(p, u, o) { const m = o.arme; if (!m) return poings(p); place(p, m.tenue); REC[m.nom](p, u, o, m, m.jeu); }
};
// À appeler une fois sur la table des gestes : ajoute le tir et la recharge, et donne à chaque arme sa façon de se porter.
export function brancher(A) {
  Object.assign(A, GESTES_ARMES);
  let dedans = false; // course appelle marche, garde appelle repos : la posture ne compte qu'une fois
  for (const n of ['repos', 'garde', 'marche', 'course']) { const f = A[n]; A[n] = (p, u, o) => { if (dedans) return f(p, u, o); dedans = true; try { f(p, u, o); } finally { dedans = false; } posture(p, u, o, n); }; }
}
