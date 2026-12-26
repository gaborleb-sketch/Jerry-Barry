// PETITS OBJETS : au sol, posés, lancés. Chacun est debout sur y = 0, sa face vers +z.
//   sol : ramassable   piege : posé   arme : mine active   attente : dégoupillé, il va partir   bombe : la bombe posée
// `userData.maj(dt)` anime ce qui doit l'être. jeu.js agrandit ensuite : 1,35 au sol et en attente, 2,2 pour un piège, 1,5 pour la bombe.
import { T, C, M, piece as P, fondre, maille, ou, boite, boule, capsule, rouleau, cone, borne, cloche, calme } from '../style.js';
import { V, Q, TAU, K, geo, lisse, plat, profil, rond, bague, fil, pave, disque, perle } from './outils.js';
import { ARMES, ogive, flamme } from './modeles.js';

export const ECHELLE = { sol: 1.35, attente: 1.35, piege: 2.2, arme: 2.2, bombe: 1.5 };
const brille = { brillant: 0.8 }, satin = { brillant: 0.45 }, mat = { brillant: 0.1 }, lueur = l => ({ lueur: l, brillant: 0.3 });
const tete = (y, cuiller = true) => [ // bouchon, cuiller et anneau d'une grenade
  P(rouleau(0.036, 0.045, 0.055, 10), C.acierFonce, ou(0, y, 0), satin),
  cuiller && P(profil([[-0.045, y + 0.025], [0.05, y + 0.025], [0.115, y - 0.05], [0.12, y - 0.15], [0.1, y - 0.15], [0.092, y - 0.05], [0.04, y], [-0.045, y]], 0.042, { rond: 0.006, coin: 0.02 }), C.acierClair, null, brille),
  cuiller && P(bague(0.036, 0.011, 12, 4), C.jaune, ou(-0.07, y + 0.005, 0, 0, 0.4), brille)
];
export const eclair = (h, e = 0.02) => plat([[0.1, 0.5], [-0.32, -0.06], [-0.04, -0.06], [-0.14, -0.5], [0.32, 0.12], [0.04, 0.12], [0.24, 0.5]].map(([x, y]) => [x * h, y * h]), e, { rond: 0.004, coin: 0.006, n: 1 });
const croix = (l, e) => [P(boite(l, l * 0.32, e, 0.008, 1), '#ffffff', null, satin), P(boite(l * 0.32, l, e, 0.008, 1), '#ffffff', null, satin)];
const mettre = (l, m) => l.flat(Infinity).filter(Boolean).map(g => g.applyMatrix4(m));
const corde = (pts, r, n) => P(fil(pts, r, n, 6), C.boisClair, null, mat);

// ---------- modèles ----------
export const OBJETS = {
  Explosive: (dego) => [
    P(boule(0.112, 9), K.kaki, ou(0, 0.132, 0, 0, 0, 0, [1, 1.14, 1]), satin),
    ...[-0.055, 0.055].map(y => P(bague(0.102, 0.009, 12, 3), '#33551f', ou(0, 0.132 + y, 0, Q), mat)), ...[0, 1, 2].map(i => P(bague(0.114, 0.009, 14, 3), '#33551f', ou(0, 0.132, 0, 0, i * TAU / 6 + 0.3, 0, [1, 1.13, 1]), mat)),
    P(rond([[0.112, -0.022], [0.122, -0.018], [0.122, 0.018], [0.112, 0.022]], 16), C.orange, ou(0, 0.132, 0), satin), tete(0.27, !dego)
  ],
  Fumigène: (dego) => [
    P(rond([[0, 0], [0.085, 0], [0.095, 0.012], [0.095, 0.03], [0.086, 0.04], [0.086, 0.2], [0.095, 0.21], [0.095, 0.228], [0.07, 0.245], [0, 0.25]], 16), '#66758f', null, satin),
    P(rond([[0.088, 0.055], [0.09, 0.06], [0.09, 0.185], [0.088, 0.19]], 16), C.turquoise, null, satin),
    ...[[-0.032, 0.112, 0.03], [0.034, 0.11, 0.028], [0.002, 0.13, 0.038]].map(([x, y, r]) => P(perle(r), '#ffffff', ou(x, y, 0.083, 0, 0, 0, [1, 1, 0.45]), mat)), tete(0.268, !dego)
  ],
  Flashbang: (dego) => [
    P(rouleau(0.075, 0.075, 0.24, 8), '#fdfaf0', ou(0, 0.125, 0, 0, 0.39), satin), ...[0.018, 0.232].map(y => P(rouleau(0.092, 0.092, 0.036, 8), C.canon, ou(0, y, 0, 0, 0.39), satin)),
    P(eclair(0.18, 0.03), C.jaune, ou(0, 0.125, 0.08), { brillant: 0.6, lueur: 0.35 }), P(eclair(0.18, 0.03), C.jaune, ou(0, 0.125, -0.08, 0, Math.PI), { brillant: 0.6, lueur: 0.35 }), tete(0.268, !dego)
  ],
  Molotov: () => [
    P(rond([[0, 0], [0.075, 0], [0.085, 0.015], [0.085, 0.13], [0.07, 0.17], [0.034, 0.205], [0.032, 0.25], [0.042, 0.255], [0.042, 0.272], [0, 0.275]], 14), '#4c9a5c', null, { brillant: 1 }),
    P(rond([[0.086, 0.035], [0.089, 0.04], [0.089, 0.11], [0.086, 0.115]], 14), K.papier, null, mat), P(boule(0.028, 8), C.feu, ou(0, 0.072, 0.082, 0, 0, 0, [0.9, 1.1, 0.4]), mat), P(cone(0.018, 0.04, 6), C.feu, ou(0, 0.105, 0.088), mat),
    P(rond([[0.03, 0.265], [0.038, 0.3], [0.024, 0.33], [0, 0.335]], 8), C.creme, null, mat), P(boite(0.03, 0.075, 0.014, 0.006, 1), C.creme, ou(0.048, 0.245, 0, 0, 0, 0.3), mat)
  ],
  Kit: () => [
    P(boite(0.32, 0.2, 0.15, 0.03, 1), K.laiton, ou(0, 0.105, 0), satin), P(boite(0.33, 0.028, 0.16, 0.01, 1), '#b8741f', ou(0, 0.145, 0), satin),
    ...[-0.1, 0.1].map(x => P(pave(0.035, 0.05, 0.02), C.acierClair, ou(x, 0.145, 0.078), brille)),
    P(fil([[-0.075, 0.2, 0], [-0.07, 0.262, 0], [0.07, 0.262, 0], [0.075, 0.2, 0]], 0.016, 10, 6), C.canon, null, mat),
    P(rouleau(0.068, 0.068, 0.03, 18), '#17475a', ou(0, 0.1, 0.073, Q), satin), P(plat([[-0.042, 0.004], [-0.012, -0.034], [0.05, 0.034], [0.034, 0.05], [-0.01, 0], [-0.027, 0.02]], 0.016, { rond: 0.003, coin: 0.004, n: 1 }), '#6bffd1', ou(0, 0.1, 0.094), { lueur: 0.7 }),
    ...[-1, 1].map(k => P(capsule(0.016, 0.09, 6), C.orange, ou(0.115 + k * 0.022, 0.225, 0.045, 0, 0, k * -0.25), satin)) // les poignées de la pince qui dépasse
  ],
  Bombe: () => [
    ...[-2, -1, 0, 1, 2].flatMap(i => [P(rouleau(0.05, 0.05, 0.27, 10), '#ee4b34', ou(i * 0.088, 0.15, i % 2 ? -0.035 : 0), satin), P(rouleau(0.052, 0.052, 0.025, 10), '#ffd9a8', ou(i * 0.088, 0.29, i % 2 ? -0.035 : 0), mat)]),
    ...[0.075, 0.225].map(y => P(boite(0.47, 0.036, 0.15, 0.03, 1), C.canon, ou(0, y, -0.012), mat)),
    P(rouleau(0.125, 0.125, 0.07, 20), C.jaune, ou(0, 0.165, 0.075, Q), satin), P(rouleau(0.102, 0.102, 0.014, 20), '#ffffff', ou(0, 0.165, 0.108, Q), lueur(0.25)),
    ...[0, 1, 2, 3].map(i => P(pave(0.016, 0.026, 0.006), C.encre, ou(Math.sin(i * Q) * 0.078, 0.165 + Math.cos(i * Q) * 0.078, 0.117, 0, 0, -i * Q))),
    ...[-1, 1].map(k => P(perle(0.05), C.jaune, ou(k * 0.082, 0.3, 0.075, 0, 0, k * -0.6, [1, 0.75, 1]), brille)),
    P(fil([[0.14, 0.17, 0.08], [0.21, 0.24, 0.09], [0.19, 0.33, 0.02], [0.09, 0.31, -0.02]], 0.012, 9, 4), C.vert, null, satin), P(fil([[-0.14, 0.17, 0.08], [-0.22, 0.22, 0.09], [-0.2, 0.33, 0.02], [-0.09, 0.31, -0.02]], 0.012, 9, 4), C.jaune, null, satin)
  ],
  Dopant: () => mettre([ // une seringue de cheval
    P(rond([[0, 0.1], [0.045, 0.1], [0.055, 0.115], [0.055, 0.33], [0.045, 0.335], [0, 0.335]], 14), '#dffaff', null, { brillant: 1 }), P(rond([[0.056, 0.125], [0.058, 0.128], [0.058, 0.25], [0.056, 0.253]], 14), K.dose, null, lueur(0.55)),
    ...[0.16, 0.2, 0.24].map(y => P(pave(0.045, 0.008, 0.01), '#ffffff', ou(0, y, 0.057))), P(rouleau(0.03, 0.045, 0.04, 10), C.vert, ou(0, 0.085, 0), satin), P(cone(0.012, 0.1, 6), C.acierClair, ou(0, 0.015, 0, Math.PI), brille),
    P(boite(0.17, 0.02, 0.05, 0.009, 1), C.vert, ou(0, 0.34, 0), satin), P(rouleau(0.018, 0.018, 0.1, 8), '#ffffff', ou(0, 0.39, 0)), P(rouleau(0.055, 0.055, 0.022, 14), C.vert, ou(0, 0.445, 0), satin)
  ], ou(0, 0, 0)),
  'Trousse de soins': () => [
    P(boite(0.32, 0.22, 0.15, 0.05, 2), '#ff5148', ou(0, 0.115, 0), satin), P(boite(0.328, 0.022, 0.158, 0.008, 1), '#a81f2d', ou(0, 0.165, 0), mat),
    P(rouleau(0.082, 0.082, 0.02, 18), '#ffffff', ou(0, 0.1, 0.071, Q), satin), mettre([P(boite(0.11, 0.036, 0.02, 0.006, 1), '#ff3b3b'), P(boite(0.036, 0.11, 0.02, 0.006, 1), '#ff3b3b')], ou(0, 0.1, 0.082)),
    P(fil([[-0.07, 0.215, 0], [-0.065, 0.275, 0], [0.065, 0.275, 0], [0.07, 0.215, 0]], 0.016, 10, 6), '#ffffff', null, mat)
  ],
  Lasso: () => [ // couché : trois tours de corde et une boucle qui dépasse
    ...[[0.12, 0.026], [0.106, 0.066], [0.118, 0.1]].map(([r, y], i) => P(new T.TorusGeometry(r, 0.027, 5, 16), i % 2 ? '#c98445' : C.boisClair, ou(0, y, 0, Q), mat)),
    P(fil([[0.1, 0.07, 0.05], [0.19, 0.05, 0.12], [0.25, 0.035, 0.05], [0.2, 0.05, -0.04], [0.11, 0.1, 0]], 0.02, 12, 6), C.boisClair, null, mat),
    P(boite(0.055, 0.055, 0.06, 0.02, 1), C.orange, ou(0.115, 0.085, 0.035, 0, 0.5), mat), P(boite(0.05, 0.13, 0.06, 0.015, 1), C.cuir, ou(-0.115, 0.06, 0), mat)
  ],
  Barbelés: () => [ // un rouleau, debout
    P(new T.TorusGeometry(0.12, 0.022, 6, 18), C.acierFonce, ou(0, 0.165, 0), brille), P(fil(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, b = i / 28 * TAU * 7; return [Math.cos(a) * (0.12 + Math.cos(b) * 0.036), 0.165 + Math.sin(a) * (0.12 + Math.cos(b) * 0.036), Math.sin(b) * 0.036]; }), 0.011, 56, 4, true), C.acierClair, null, brille),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => P(new T.OctahedronGeometry(0.03), '#ffffff', ou(Math.cos(i * 0.785) * 0.158, 0.165 + Math.sin(i * 0.785) * 0.158, (i % 2 ? 1 : -1) * 0.02, i, i, 0, [0.35, 1, 0.35]), brille)),
    ...[-1, 1].map(k => P(boite(0.07, 0.055, 0.07, 0.015, 1), C.bois, ou(k * 0.12, 0.165, 0), mat))
  ],
  Mine: () => mine(0.14),
  Caisse: () => [
    P(pave(0.27, 0.27, 0.27), C.bois, ou(0, 0.145, 0), mat), ...[-1, 1].flatMap(x => [-1, 1].map(z => P(boite(0.05, 0.3, 0.05, 0.012, 1), C.boisClair, ou(x * 0.13, 0.15, z * 0.13), satin))),
    ...[0.028, 0.272].flatMap(y => [P(pave(0.25, 0.045, 0.3), C.boisClair, ou(0, y, 0), satin), P(pave(0.3, 0.045, 0.25), C.boisClair, ou(0, y, 0), satin)]),
    ...[0, 1, 2, 3].map(i => P(pave(0.29, 0.04, 0.02), C.boisClair, ou(0, 0.15, 0).multiply(ou(0, 0, 0, 0, i * Q)).multiply(ou(0, 0, 0.137, 0, 0, 0.72)), satin))
  ],
  'Outil de brèche': () => mettre([ // une barre de démolition : fourche en bas, pic et lame en haut
    P(rouleau(0.022, 0.022, 0.42, 8), C.acierFonce, ou(0, 0.27, 0), brille), P(rond([[0.024, 0], [0.034, 0.01], [0.034, 0.17], [0.024, 0.18]], 10), C.orange, ou(0, 0.12, 0), satin), ...[0.16, 0.21, 0.26].map(y => P(bague(0.033, 0.009, 10, 4), '#c55a14', ou(0, y, 0, Q), mat)),
    ...[-1, 1].map(k => P(profil([[-0.012, 0.09], [0.012, 0.09], [0.03, 0.0], [0.012, 0.0]], 0.024, { rond: 0.005, coin: 0.008, n: 1 }), C.acierClair, ou(k * 0.026, 0, 0, 0, 0, k * 0.16), brille)),
    P(boite(0.075, 0.075, 0.07, 0.02, 1), C.acierFonce, ou(0, 0.475, 0), brille), P(plat([[0.02, 0.5], [0.1, 0.53], [0.16, 0.57], [0.155, 0.39], [0.1, 0.43], [0.02, 0.45]], 0.04, { rond: 0.012 }), C.acierClair, null, brille), P(cone(0.032, 0.16, 8), C.acierClair, ou(-0.1, 0.475, 0, 0, 0, Q), brille)
  ], ou()),
  Jetpack: () => [
    ...[-1, 1].flatMap(k => [
      P(rond([[0.05, 0.06], [0.082, 0.075], [0.088, 0.1], [0.088, 0.29], [0.07, 0.35], [0.03, 0.39], [0, 0.395]], 12), '#fbf3e0', ou(k * 0.105, 0, 0), brille), P(rond([[0.072, 0.345], [0.05, 0.378], [0.02, 0.41], [0, 0.415]], 10), C.orange, ou(k * 0.105, 0, 0), satin),
      P(rond([[0.089, 0.15], [0.094, 0.155], [0.094, 0.2], [0.089, 0.205]], 14), C.turquoise, ou(k * 0.105, 0, 0), satin), P(rond([[0.07, 0], [0.078, 0.0], [0.045, 0.055], [0.05, 0.075]], 10), C.canon, ou(k * 0.105, 0, 0), brille), P(rouleau(0.05, 0.062, 0.01, 10), K.braise, ou(k * 0.105, 0.012, 0), lueur(0.8)),
      P(plat([[0, 0.1], [0.075, 0.05], [0.085, 0.09], [0, 0.23]], 0.024, { rond: 0.006 }), C.orange, k > 0 ? ou(0.185, 0, 0) : ou(-0.185, 0, 0, 0, 0, 0, [-1, 1, 1]), satin)
    ]),
    P(boite(0.13, 0.2, 0.1, 0.03, 1), C.acierFonce, ou(0, 0.21, 0), satin), P(rouleau(0.036, 0.036, 0.02, 12), C.jaune, ou(0, 0.24, -0.052, Q), lueur(0.4))
  ],
  Taser: () => [
    P(profil([[-0.1, 0], [-0.015, -0.005], [0.03, 0.14], [-0.055, 0.14]], 0.07, { rond: 0.02 }), C.canon, null, mat),
    P(profil([[-0.08, 0.13], [0.16, 0.12], [0.18, 0.16], [0.17, 0.245], [-0.06, 0.255], [-0.1, 0.2]], 0.1, { rond: 0.024 }), C.jaune, null, satin), P(boite(0.106, 0.026, 0.2, 0.008, 1), C.canon, ou(0, 0.165, 0.04), mat),
    ...[-1, 1].flatMap(k => [P(rouleau(0.013, 0.013, 0.07, 6), C.acierClair, ou(k * 0.032, 0.19, 0.2, Q), brille), P(perle(0.021), '#8ff4ff', ou(k * 0.032, 0.19, 0.235), lueur(1)), P(eclair(0.09, 0.012), C.canon, ou(k * 0.053, 0.212, 0.02, 0, k * Q))])
  ],
  'Ceinture explosive': () => ceinture(0.15, 0.15, TAU, 0.075),
  'Chaussures rapides': () => [-1, 1].flatMap(k => mettre([
    P(boule(0.08, 8), C.orange, ou(0, 0.055, 0.04, 0, 0, 0, [0.9, 0.72, 1.45]), satin), P(rouleau(0.058, 0.066, 0.1, 12), C.jaune, ou(0, 0.11, -0.03), satin), P(boite(0.15, 0.032, 0.25, 0.014, 1), '#ffffff', ou(0, 0.016, 0.035)),
    ...[0, 1].map(i => P(perle(0.05), '#ffffff', ou(0.075, 0.115 + i * 0.045, -0.075 - i * 0.025, -0.7 - i * 0.2, 0, 0, [0.3, 0.45, 1.25]), satin))
  ], k > 0 ? ou(0.1, 0, 0, 0, 0.16) : ou(-0.1, 0, 0, 0, -0.16, 0, [-1, 1, 1]))),
  Légère: () => mettre(gilet(PROFILS.sol, 1), ou(0, 0.0, 0)),
  Lourde: () => mettre(gilet(PROFILS.sol, 2), ou(0, 0.0, 0)),
  Mallette: () => [ // trop pleine pour fermer
    P(boite(0.42, 0.13, 0.27, 0.03, 1), C.cuir, ou(0, 0.075, 0), satin), P(boite(0.38, 0.05, 0.23, 0.02, 1), K.billet, ou(0, 0.15, 0.005), mat),
    ...[[-0.11, 0.01, 0.3], [0.03, 0.03, -0.25], [0.13, 0, 0.15], [-0.03, 0.06, -0.05]].map(([x, z, r], i) => P(pave(0.13, 0.03, 0.075), i % 2 ? '#7fdc8a' : '#a9edae', ou(x, 0.185, z, 0.1, r, 0), mat)), ...[[-0.11, 0.01, 0.3], [0.13, 0, 0.15]].map(([x, z, r]) => P(pave(0.03, 0.034, 0.078), '#ffffff', ou(x, 0.185, z, 0.1, r, 0))),
    mettre([P(boite(0.42, 0.075, 0.27, 0.03, 1), '#b9713f', ou(0, 0.038, 0.135), satin), ...[-0.19, 0.19].flatMap(x => [0.02, 0.25].map(z => P(pave(0.055, 0.085, 0.048), C.jaune, ou(x, 0.038, z), brille)))], ou(0, 0.15, -0.135, -0.62)), // le couvercle bâille
    ...[-0.19, 0.19].map(x => P(pave(0.055, 0.055, 0.05), C.jaune, ou(x, 0.04, 0.118), brille)), P(boite(0.07, 0.05, 0.025, 0.01, 1), C.jaune, ou(0, 0.1, 0.137), brille),
    P(fil([[-0.065, 0.075, 0.13], [-0.06, 0.075, 0.185], [0.06, 0.075, 0.185], [0.065, 0.075, 0.13]], 0.016, 9, 6), C.canon, null, mat)
  ],
  // ---------- ce qui vole ou se tient à la main, pour les effets et les gestes ----------
  Roquette: () => mettre(ogive(true), ou(0, 0.15, 0)),
  Douille: () => [P(rouleau(0.022, 0.022, 0.075, 8), K.laiton, ou(0, 0.024, 0, Q), brille), P(rouleau(0.027, 0.027, 0.012, 8), '#d98a1f', ou(0, 0.024, -0.036, Q), brille)],
  Cartouche: () => [P(rouleau(0.03, 0.03, 0.08, 8), C.orange, ou(0, 0.032, 0.02, Q), satin), P(rouleau(0.034, 0.034, 0.04, 8), K.laiton, ou(0, 0.032, -0.03, Q), brille)],
  Couteau: () => [ // un couteau de cuisine : large, brillant, pas sérieux
    P(profil([[0.085, -0.028], [0.4, -0.03], [0.47, 0.03], [0.38, 0.07], [0.085, 0.07]], 0.024, { rond: 0.008, coin: 0.04, n: 3 }), C.acierClair, ou(0, 0.04, 0), brille), P(profil([[0.1, -0.03], [0.4, -0.032], [0.455, 0.015], [0.1, -0.008]], 0.027, { rond: 0.004, coin: 0.01, n: 1 }), '#ffffff', ou(0, 0.04, 0), brille),
    P(boite(0.04, 0.14, 0.03, 0.012, 1), C.canon, ou(0, 0.058, 0.075), satin), P(boite(0.05, 0.065, 0.19, 0.022, 1), C.orange, ou(0, 0.06, -0.03), satin), ...[-0.08, 0.0].map(z => P(rouleau(0.011, 0.011, 0.056, 6), C.jaune, ou(0, 0.06, z, 0, 0, Q)))
  ],
  Télécommande: () => [ // gros bouton rouge, antenne
    P(boite(0.13, 0.22, 0.075, 0.03, 1), C.canon, ou(0, 0.11, 0), satin), P(boite(0.135, 0.04, 0.08, 0.012, 1), C.jaune, ou(0, 0.055, 0), satin), P(rouleau(0.045, 0.05, 0.022, 14), C.acierClair, ou(0, 0.145, 0.042, Q), brille), P(boule(0.038, 8), K.alerte, ou(0, 0.145, 0.055, 0, 0, 0, [1, 1, 0.75]), lueur(0.5)),
    P(rouleau(0.008, 0.01, 0.17, 6), C.acierClair, ou(0.042, 0.3, 0), brille), P(perle(0.021), K.alerte, ou(0.042, 0.395, 0), lueur(0.8))
  ],
  Pince: () => mettre([-1, 1].flatMap(k => [P(fil([[k * 0.012, 0, 0.09], [k * 0.05, 0, 0.0], [k * 0.045, 0, -0.12]], 0.02, 7, 6), C.orange, null, satin), P(profil([[0.08, -0.02], [0.2, -0.012], [0.2, 0.012], [0.08, 0.02]], 0.03, { rond: 0.008, n: 1 }), C.acierClair, ou(k * 0.02, 0, 0, 0, k * -0.08), brille)]).concat(P(rouleau(0.03, 0.03, 0.045, 10), C.acierFonce, ou(0, 0, 0.085), brille)), ou(0, 0.03, 0))
};
export const ALIAS = { seringue: 'Dopant', trousse: 'Trousse de soins', outil: 'Outil de brèche' };

// ---------- modèles à états ----------
function mine(r, levee = 0) {
  return [
    P(rond([[0, 0], [r * 0.98, 0], [r, 0.012], [r * 0.86, 0.05], [0, 0.052]], 18), C.canon, null, satin),
    ...Array.from({ length: 10 }, (_, i) => P(plat([[-0.034, -0.03], [0.034, -0.03], [0.026, 0.03], [-0.026, 0.03]].map(([x, y]) => [x * r / 0.14, y * r / 0.14]), 0.02, { rond: 0.004, coin: 0.006, n: 1 }), i % 2 ? K.noir : C.jaune, ou(Math.cos(i * TAU / 10) * r * 0.76, 0.056, Math.sin(i * TAU / 10) * r * 0.76, -Q, 0, -i * TAU / 10 - Q), satin)),
    P(rond([[0, 0.05], [r * 0.5, 0.05], [r * 0.47, 0.076 + levee], [0, 0.078 + levee]], 14), C.acierFonce, null, brille)
  ];
}
// ceinture de bâtons : autour de la taille, plus de sangle derrière. rx, rz = demi-axes ; arc = partie garnie
export function ceinture(rx, rz, arc, y, n = 7) {
  const l = [P(new T.TorusGeometry(1, 0.1, 5, 24), C.cuir, ou(0, y, 0, Q, 0, 0, [rx, rz, 0.32]), mat)];
  for (let i = 0; i < n; i++) {
    const a = arc >= TAU ? i / n * TAU : (i / (n - 1) - 0.5) * arc, x = Math.sin(a) * (rx + 0.032), z = Math.cos(a) * (rz + 0.032);
    if (!i && arc >= TAU || arc < TAU && i === (n - 1) / 2) { l.push(P(boite(0.13, 0.1, 0.055, 0.018, 1), C.canon, ou(x, y, z, 0, a), satin), P(plat([[-0.042, -0.032], [0.042, -0.032], [0, 0.04]], 0.012, { rond: 0.003, coin: 0.008, n: 1 }), C.jaune, ou(Math.sin(a) * (rx + 0.065), y, Math.cos(a) * (rz + 0.065), 0, a), lueur(0.35))); continue; }
    l.push(P(rouleau(0.036, 0.036, 0.15, 8), '#ee4b34', ou(x, y, z), satin), P(rouleau(0.038, 0.038, 0.02, 8), '#ffd9a8', ou(x, y + 0.076, z)), P(rouleau(0.038, 0.038, 0.026, 8), C.canon, ou(x, y, z)), P(rouleau(0.006, 0.006, 0.05, 4), C.creme, ou(x, y + 0.1, z, 0, 0, 0.4)));
  }
  return l;
}
// ---------- armures ---------- profil = [[rayon, hauteur], …] du torse à couvrir ; niveau 1 = légère, 2 = lourde ; abime = une lourde qui a déjà pris un coup
export const PROFILS = {
  sol: [[0.15, 0.0], [0.175, 0.06], [0.185, 0.15], [0.16, 0.25], [0.1, 0.31]],
  J: [[0.186, 0.085], [0.186, 0.14], [0.166, 0.23], [0.142, 0.305], [0.1, 0.355]], B: [[0.186, 0.085], [0.2, 0.15], [0.216, 0.25], [0.19, 0.325], [0.11, 0.37]],
  dope: [[0.16, 0.085], [0.172, 0.14], [0.225, 0.2], [0.258, 0.27], [0.268, 0.34], [0.14, 0.42]]
};
export function gilet(pr, niveau, { abime = false, large = 1.05, creux = 0.88 } = {}) {
  const e = niveau > 1 ? 0.044 : 0.03, ry = (r, y) => [r + e, y], haut = pr.at(-1)[1], bas = pr[0][1], S = ou(0, 0, 0, 0, 0, 0, [large, 1, creux]), rayon = y => { for (let i = 1; i < pr.length; i++) if (y <= pr[i][1]) { const [a, b] = [pr[i - 1], pr[i]], k = borne((y - a[1]) / (b[1] - a[1] || 1)); return a[0] + (b[0] - a[0]) * k; } return pr.at(-1)[0]; };
  const face = (y, d = 0) => (rayon(y) + e) * creux + d; // z de la surface devant
  if (niveau < 2) { // doudoune pare-balles : trois bourrelets, bretelles, col
    const n = 4, l = [], p = [[pr[0][0] + 0.005, bas - 0.005]];
    for (let i = 0; i < n; i++) { const a = bas + (haut - bas) * 0.9 * i / n, b = bas + (haut - bas) * 0.9 * (i + 1) / n, m = (a + b) / 2; p.push([rayon(a + 0.01) + e * 0.75, a + 0.008], [rayon(m) + e * 1.35, m], [rayon(b - 0.01) + e * 0.75, b - 0.008], [rayon(b) + e * 0.4, b]); }
    p.push([rayon(haut) + 0.005, haut]);
    l.push(P(rond(p, 18), '#d5e3ec', S, { brillant: 0.3, haut: '#f4fafc' }));
    l.push(...[-1, 1].map(k => P(boite(0.05, (haut - bas) * 0.95, 0.02, 0.008, 1), C.turquoise, ou(k * 0.085, (haut + bas) / 2 - 0.005, face((haut + bas) / 2, 0.006), -0.1 * (pr === PROFILS.B ? -1 : 1), k * 0.35), satin)));
    l.push(P(boite(0.08, 0.055, 0.03, 0.012, 1), C.canon, ou(0, bas + 0.09, face(bas + 0.09, 0.014)), satin), P(boite(0.055, 0.03, 0.02, 0.008, 1), C.jaune, ou(0, bas + 0.09, face(bas + 0.09, 0.03)), satin));
    return l;
  }
  // plaques d'acier : plastron, ceinture de plaques, énormes épaulières. Abîmée : une épaulière en moins, plastron fendu, sparadrap
  const yb = haut - 0.03, re = rayon(yb), l = [P(rond([ry(pr[0][0] - 0.02, bas - 0.012), ...pr.map(([r, y]) => ry(r, y)), [rayon(haut) + 0.01, haut + 0.005]], 18), abime ? '#7c8798' : '#5f7190', S, brille)];
  const ym = (haut + bas) / 2 + 0.03;
  l.push(P(boite(0.21, 0.15, 0.05, 0.022, 1), abime ? '#97a3b3' : C.acier, ou(0, ym, face(ym, 0.006), -0.08), brille));
  l.push(P(plat([[-0.075, 0.02], [0, -0.012], [0.075, 0.02], [0.075, 0.052], [0, 0.02], [-0.075, 0.052]], 0.02, { rond: 0.004, coin: 0.006, n: 1 }), C.jaune, ou(0, ym + 0.02, face(ym, 0.036), -0.08), satin), ...(abime ? [] : [P(plat([[-0.075, 0.02], [0, -0.012], [0.075, 0.02], [0.075, 0.052], [0, 0.02], [-0.075, 0.052]], 0.02, { rond: 0.004, coin: 0.006, n: 1 }), C.jaune, ou(0, ym - 0.045, face(ym, 0.036), -0.08), satin)]));
  l.push(P(boite(0.24, 0.16, 0.045, 0.022, 1), abime ? '#97a3b3' : C.acier, ou(0, ym, -face(ym, 0.0)), brille), P(rond([[rayon(bas) + e, bas - 0.02], [rayon(bas) + e + 0.018, bas - 0.012], [rayon(bas) + e + 0.018, bas + 0.018], [rayon(bas) + e, bas + 0.026]], 18), C.canon, S, satin));
  for (const k of abime ? [-1] : [-1, 1]) { const x = k * (re * large + 0.075), s = k; l.push(P(lisse(new T.SphereGeometry(0.112, 10, 5, 0, TAU, 0, 1.75)), C.acier, ou(x, yb - 0.025, 0, 0, 0, s * -0.5, [1, 0.92, 1.12]), brille), P(new T.TorusGeometry(0.108, 0.018, 4, 14), C.jaune, ou(x + k * 0.012, yb - 0.045, 0, 0, 0, s * -0.5).multiply(ou(0, 0, 0, Q, 0, 0, [1, 1.12, 1])), satin), P(perle(0.022), C.canon, ou(x + k * 0.05, yb + 0.07, 0), brille)); }
  if (abime) l.push( // fissure en éclair, pansements en croix, boulon qui pend
    P(eclair(0.16, 0.014), K.noir, ou(-0.02, ym + 0.005, face(ym, 0.034), -0.08, 0, -0.35)), ...[-1, 1].map(k => P(boite(0.1, 0.026, 0.012, 0.005, 1), '#ffd9a8', ou(0.055, ym - 0.045, face(ym, 0.037), -0.08, 0, k * 0.75), mat)),
    P(boule(0.05, 8), C.cuir, ou(re * large + 0.035, yb - 0.02, 0), mat), P(boite(0.05, 0.06, 0.02, 0.008, 1), C.acier, ou(re * large + 0.06, yb - 0.08, 0.03, 0.3, 0.6, 0.5), brille));
  return l;
}
export { P, mettre, croix, tete, brille, satin, mat, lueur, cloche, calme, corde, fondre, maille, M, V, flamme, ARMES };
