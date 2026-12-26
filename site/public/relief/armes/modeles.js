// LES 10 ARMES : des jouets très exagérés, chacun reconnaissable à sa seule silhouette. Voir docs/GRAPHISMES.md.
// Repère : origine = main droite (la poignée), canon vers +z, haut vers +y. La main droite du personnage est du côté -x.
//   fixe    : tout ce qui ne bouge pas, fondu en une seule forme
//   mobiles : pièces animées, [forme, position de repos]
//   canon   : bout du canon (départ du coup) ; appui : où se pose la main gauche ; tenue / visee : place de l'arme sur le corps
import { T, C, piece as P, ou, boite, boule, capsule, rouleau, cone } from '../style.js';
import { Q, K, lisse, profil, plat, tourne, bague, fil, pave, disque, perle } from './outils.js';

const brille = { brillant: 0.8 }, satin = { brillant: 0.45 }, mat = { brillant: 0.12 };
const pontet = (z, y = 0.01, r = 0.045) => P(bague(r, 0.012, 10), C.canon, ou(0, y, z, 0, Q), satin);
const vis = (x, y, z, r = 0.016) => P(perle(r), C.acierClair, ou(x, y, z, 0, 0, 0, [0.6, 1, 1]), brille);

const pistolet = () => [
  P(profil([[-0.1, -0.13], [0.015, -0.15], [0.06, 0.07], [-0.06, 0.07]], 0.08, { rond: 0.022 }), K.noyer, null, satin),
  P(profil([[-0.09, 0.055], [0.25, 0.055], [0.27, 0.11], [-0.1, 0.11]], 0.085), C.canon, null, satin),
  pontet(0.105, 0.025),
  P(tourne([[0.034, 0.2], [0.034, 0.33], [0.058, 0.34], [0.058, 0.41], [0.032, 0.41]]), C.orange, ou(0, 0.165, 0), satin), // bout orange des pistolets d'enfant
  P(tourne([[0.034, 0.41], [0.02, 0.36], [0, 0.36]], 10), K.noir, ou(0, 0.165, 0))
];
const culasse = () => [
  P(profil([[-0.12, 0.1], [0.27, 0.1], [0.305, 0.135], [0.305, 0.2], [0.27, 0.235], [-0.07, 0.235], [-0.12, 0.19]], 0.115, { rond: 0.022 }), C.acierClair, null, brille),
  ...[0, 1, 2].map(i => P(profil([[0, 0], [0.018, 0], [0.036, 0.085], [0.018, 0.085]], 0.128, { rond: 0.004, coin: 0.004, n: 1 }), C.acierFonce, ou(0, 0.125, -0.09 + i * 0.036), mat)),
  P(pave(0.026, 0.045, 0.04), C.jaune, ou(0, 0.25, 0.255), satin), P(pave(0.05, 0.04, 0.035), C.canon, ou(0, 0.25, -0.075), satin)
];
const revolver = () => [
  P(profil([[-0.13, -0.1], [-0.05, -0.16], [0.02, -0.05], [0.06, 0.05], [-0.06, 0.06], [-0.09, -0.02]], 0.075, { rond: 0.024 }), C.creme, null, satin),
  P(profil([[-0.08, 0.04], [0.2, 0.04], [0.22, 0.09], [0.17, 0.225], [-0.05, 0.225], [-0.1, 0.13]], 0.062, { trou: [[-0.01, 0.085], [0.115, 0.085], [0.115, 0.2], [-0.01, 0.2]], coin: 0.02 }), K.laiton, null, brille),
  P(profil([[-0.1, 0.14], [-0.055, 0.14], [-0.05, 0.225], [-0.115, 0.275], [-0.135, 0.255], [-0.095, 0.205]], 0.032, { rond: 0.008, coin: 0.012, n: 1 }), C.canon, null, satin), // chien
  P(tourne([[0.036, 0.16], [0.036, 0.47], [0.052, 0.48], [0.052, 0.53], [0.03, 0.53]], 12), K.laiton, ou(0, 0.18, 0), brille),
  P(tourne([[0.032, 0.53], [0.018, 0.48], [0, 0.48]], 10), K.noir, ou(0, 0.18, 0)),
  P(pave(0.03, 0.045, 0.27), '#d98a1f', ou(0, 0.13, 0.31), satin), P(profil([[-0.02, 0], [0.025, 0], [0.02, 0.04]], 0.022, { rond: 0.004, coin: 0.006, n: 1 }), C.canon, ou(0, 0.225, 0.48)),
  pontet(0.095, 0.01, 0.042)
];
const barillet = () => [P(rouleau(0.074, 0.074, 0.11, 14), '#d98a1f', ou(0, 0, 0, Q), brille), ...[0, 1, 2, 3, 4, 5].map(i => P(rouleau(0.02, 0.02, 0.114, 6), K.noir, ou(Math.cos(i * 1.047) * 0.049, Math.sin(i * 1.047) * 0.049, 0, Q)))];

export const ARMES = {
  // le premier prix : petit, trapu, sans prétention
  Pistolet: {
    canon: [0, 0.165, 0.42], recul: { z: 0.1, r: 0.7 }, tenue: { p: [-0.27, 0.15, 0.2], r: [-0.95, 0.12, 0] }, visee: { p: [-0.12, 0.27, 0.36], r: [0, 0, 0] },
    fixe: pistolet, mobiles: { culasse: [culasse, [0, 0, 0]] }
  },
  // deux longs revolvers dorés : la seule arme qui occupe les deux mains séparément
  Double: {
    canon: [0, 0.18, 0.54], recul: { z: 0.1, r: 0.8 }, tenue: { p: [-0.28, 0.08, 0.2], r: [-0.55, -0.3, 0] }, visee: { p: [-0.2, 0.22, 0.32], r: [0, 0, 0] },
    fixe: revolver, mobiles: { barillet: [barillet, [0, 0.142, 0.053]] }, ecart: 0.56
  },
  // tromblon : un canon qui s'ouvre comme une trompette. Portée courte, gros trou.
  Pompe: {
    canon: [0, 0.12, 0.7], appui: [0, 0.03, 0.34], recul: { z: 0.2, r: 0.6 }, tenue: { p: [-0.2, 0.08, 0.23], r: [-0.42, 0.62, 0] }, visee: { p: [-0.2, 0.25, 0.26], r: [0, 0.04, 0] },
    fixe: () => [
      P(profil([[-0.37, -0.15], [-0.36, 0.05], [-0.2, 0.09], [0.0, 0.13], [0.04, 0.05], [0.03, -0.05], [-0.03, -0.05], [-0.18, -0.04]], 0.09, { rond: 0.028, coin: 0.05 }), K.noyer, null, satin),
      P(boite(0.1, 0.24, 0.045, 0.02, 1), C.orange, ou(0, -0.05, -0.375, 0.04), mat),
      P(profil([[-0.05, 0.05], [0.2, 0.04], [0.23, 0.07], [0.23, 0.18], [0.0, 0.19], [-0.06, 0.14]], 0.115, { rond: 0.022 }), C.acierFonce, null, brille),
      ...[-1, 1].map(k => P(pave(0.012, 0.06, 0.13), K.laiton, ou(k * 0.06, 0.115, 0.09), brille)),
      P(tourne([[0.05, 0.2], [0.048, 0.42], [0.06, 0.5], [0.1, 0.6], [0.158, 0.675], [0.168, 0.7], [0.158, 0.715], [0.135, 0.7]], 20), K.laiton, ou(0, 0.12, 0), brille),
      P(tourne([[0.14, 0.702], [0.075, 0.6], [0.04, 0.5], [0, 0.5]], 16), K.noir, ou(0, 0.12, 0)),
      ...[0.26, 0.45].map(z => P(bague(0.054, 0.013, 14), C.acierFonce, ou(0, 0.12, z), brille)),
      P(rouleau(0.028, 0.028, 0.34, 10), C.canon, ou(0, 0.035, 0.36, Q), satin), pontet(0.06, 0.02, 0.042)
    ],
    mobiles: { pompe: [() => [P(tourne([[0.036, -0.1], [0.066, -0.095], [0.072, -0.075], [0.058, -0.045], [0.072, -0.02], [0.072, 0.005], [0.058, 0.03], [0.072, 0.055], [0.068, 0.09], [0.036, 0.1]], 14), C.boisClair, null, satin)], [0, 0.035, 0.34]] }
  },
  // fusil d'assaut : grand chargeur banane orange, poignée de transport, crosse ajourée
  Assaut: {
    canon: [0, 0.13, 0.72], appui: [0, 0.05, 0.44], recul: { z: 0.07, r: 0.22 }, tenue: { p: [-0.2, 0.13, 0.22], r: [0.3, 0.55, 0] }, visee: { p: [-0.2, 0.26, 0.26], r: [0, 0.03, 0] },
    fixe: () => [
      P(profil([[-0.09, -0.14], [0.01, -0.15], [0.055, 0.06], [-0.05, 0.06]], 0.07), C.canon, null, mat),
      P(profil([[-0.11, 0.05], [0.31, 0.045], [0.35, 0.08], [0.35, 0.19], [0.29, 0.215], [-0.07, 0.215], [-0.13, 0.16]], 0.105, { rond: 0.02 }), C.acierFonce, null, brille),
      P(profil([[0.33, 0.065], [0.53, 0.085], [0.55, 0.115], [0.53, 0.18], [0.33, 0.195]], 0.095, { rond: 0.025 }), C.canon, null, satin),
      ...[0, 1, 2].map(i => P(pave(0.108, 0.032, 0.028), C.jaune, ou(0, 0.137, 0.385 + i * 0.055), satin)),
      P(profil([[-0.42, -0.07], [-0.42, 0.18], [-0.1, 0.19], [-0.1, 0.07], [-0.24, 0.05], [-0.34, -0.07]], 0.075, { rond: 0.02, trou: [[-0.36, 0.0], [-0.36, 0.13], [-0.16, 0.14], [-0.22, 0.1], [-0.3, 0.05]] }), C.canon, null, satin),
      P(profil([[-0.07, 0.2], [-0.03, 0.31], [0.22, 0.31], [0.28, 0.2], [0.2, 0.2], [0.17, 0.255], [0.02, 0.255], [0.0, 0.2]], 0.042, { rond: 0.012 }), C.canon, null, satin),
      P(tourne([[0.028, 0.5], [0.028, 0.6], [0.046, 0.61], [0.05, 0.7], [0.036, 0.725], [0.02, 0.725]], 12), K.noir, ou(0, 0.13, 0), brille),
      P(profil([[0.49, 0.17], [0.55, 0.17], [0.535, 0.27], [0.505, 0.27]], 0.03, { rond: 0.008, n: 1 }), C.canon), vis(-0.055, 0.13, 0.02), vis(0.055, 0.13, 0.02)
    ],
    mobiles: { chargeur: [() => [
      P(profil([[-0.065, 0.02], [0.075, 0.02], [0.085, -0.1], [0.13, -0.2], [0.21, -0.29], [0.1, -0.36], [0.0, -0.24], [-0.05, -0.12]], 0.082, { rond: 0.02, coin: 0.05 }), C.orange, null, satin),
      ...[[0.012, -0.075, 0.1], [0.045, -0.165, 0.45], [0.1, -0.245, 0.75]].map(([z, y, r]) => P(pave(0.09, 0.022, 0.12), '#ffd08a', ou(0, y, z, r), satin))], [0, 0.06, 0.2]] }
  },
  // fusil de tireur d'élite : interminable, avec une lunette plus grosse que l'œil
  AWP: {
    canon: [0, 0.12, 0.98], appui: [0, 0.03, 0.36], recul: { z: 0.22, r: 0.55 }, tenue: { p: [-0.21, 0.06, 0.22], r: [-0.35, 0.72, 0] }, visee: { p: [-0.13, 0.27, 0.28], r: [0, 0, 0] },
    fixe: () => [
      P(profil([[-0.4, -0.12], [-0.4, 0.13], [-0.2, 0.14], [-0.08, 0.08], [0.06, 0.08], [0.5, 0.12], [0.52, 0.06], [0.14, 0.015], [0.07, 0.01], [0.02, -0.14], [-0.08, -0.13], [-0.07, -0.02], [-0.16, -0.01], [-0.28, -0.11]], 0.085, { rond: 0.022, coin: 0.035 }), C.vertFonce, null, satin),
      P(boite(0.092, 0.27, 0.04, 0.018, 1), K.noir, ou(0, 0.005, -0.41), mat),
      P(boite(0.075, 0.06, 0.17, 0.028, 1), '#54b565', ou(0, 0.155, -0.27), satin),
      P(profil([[-0.09, 0.08], [0.22, 0.085], [0.24, 0.12], [0.21, 0.165], [-0.06, 0.165], [-0.1, 0.13]], 0.075), C.acierFonce, null, brille),
      P(tourne([[0.036, 0.2], [0.03, 0.5], [0.022, 0.84], [0.04, 0.85], [0.05, 0.87], [0.05, 0.96], [0.036, 0.98], [0.02, 0.98]], 12), C.canon, ou(0, 0.12, 0), brille),
      ...[0.885, 0.93].map(z => P(pave(0.112, 0.045, 0.02), K.noir, ou(0, 0.12, z))),
      ...[0, 0.17].map(z => P(pave(0.045, 0.09, 0.05), C.canon, ou(0, 0.2, z), satin)),
      P(tourne([[0.05, -0.17], [0.082, -0.165], [0.08, -0.1], [0.052, -0.05], [0.052, 0.13], [0.09, 0.25], [0.098, 0.27], [0.098, 0.335], [0.08, 0.335]], 16), C.canon, ou(0, 0.285, 0), brille),
      P(bague(0.093, 0.012, 16), C.jaune, ou(0, 0.285, 0.325), satin),
      P(perle(0.086), C.turquoise, ou(0, 0.285, 0.312, 0, 0, 0, [1, 1, 0.4]), { brillant: 1, lueur: 0.5 }), P(disque(0.066, 12), C.turquoise, ou(0, 0.285, -0.168, 0, Math.PI), { brillant: 1, lueur: 0.4 }),
      P(rouleau(0.03, 0.03, 0.05, 10), C.jaune, ou(0, 0.355, 0.05), satin),
      ...[-1, 1].map(k => P(rouleau(0.014, 0.014, 0.26, 6), C.acierFonce, ou(k * 0.038, 0.06, 0.62, Q + 0.08, 0, k * 0.1), satin)), // bipied replié
      P(pave(0.055, 0.09, 0.1), C.canon, ou(0, -0.01, 0.17), satin)
    ],
    mobiles: { culasse: [() => [P(rouleau(0.022, 0.022, 0.13, 8), C.acierClair, ou(0, 0, -0.03, Q), brille), P(capsule(0.013, 0.07, 6), C.acierClair, ou(-0.055, -0.02, 0, 0, 0, -Q + 0.4), brille), P(perle(0.033), C.orange, ou(-0.105, -0.04, 0), satin)], [-0.025, 0.135, -0.04]] }
  },
  // lance-roquettes : un gros tuyau sur l'épaule, la roquette dépasse tant qu'elle n'est pas partie
  Roquettes: {
    canon: [0, 0.18, 0.62], appui: [0.02, 0.02, 0.27], recul: { z: 0.14, r: 0.3 }, tenue: { p: [-0.31, 0.2, 0.12], r: [-0.32, 0.12, 0] }, visee: { p: [-0.3, 0.23, 0.14], r: [0, 0, 0] },
    fixe: () => [
      P(tourne([[0.14, -0.52], [0.175, -0.52], [0.17, -0.48], [0.115, -0.33], [0.112, 0.28], [0.135, 0.3], [0.135, 0.37], [0.112, 0.385], [0.095, 0.385]], 18), K.olive, ou(0, 0.18, 0), satin),
      P(tourne([[0.098, 0.386], [0.08, 0.3], [0, 0.3]], 14), K.noir, ou(0, 0.18, 0)), P(tourne([[0, -0.4], [0.09, -0.4], [0.145, -0.52]], 14), K.noir, ou(0, 0.18, 0)),
      ...[-0.27, 0.2].map(z => P(tourne([[0.112, -0.035], [0.12, -0.03], [0.12, 0.03], [0.112, 0.035]], 18), C.creme, ou(0, 0.18, z), satin)),
      P(profil([[-0.07, -0.12], [0.02, -0.13], [0.05, 0.09], [-0.05, 0.09]], 0.065), C.canon, null, mat), P(capsule(0.032, 0.07, 8), C.canon, ou(0.02, 0.03, 0.27), mat), pontet(0.085, 0.03, 0.038),
      P(boite(0.13, 0.05, 0.24, 0.022, 1), C.cuir, ou(0, 0.075, -0.17), mat),
      P(pave(0.03, 0.05, 0.1), C.canon, ou(0.12, 0.24, 0.12), satin), P(bague(0.052, 0.012, 14), C.canon, ou(0.15, 0.31, 0.15), satin), P(perle(0.014), C.jaune, ou(0.15, 0.31, 0.15), { lueur: 0.6 })
    ],
    mobiles: { roquette: [() => ogive(), [0, 0.18, 0.4]] }
  },
  // lance-flammes : bec de cuivre et veilleuse allumée, tuyau relié aux bouteilles du dos (voir portes.js)
  Flammes: {
    canon: [0, 0.12, 0.74], appui: [0, -0.02, 0.33], recul: { z: 0.03, r: 0.05 }, tenue: { p: [-0.22, 0.06, 0.22], r: [0.22, 0.42, 0] }, visee: { p: [-0.2, 0.16, 0.26], r: [0, 0.04, 0] }, tuyau: [0, 0.1, -0.2],
    fixe: () => [
      P(profil([[-0.09, -0.13], [0.01, -0.14], [0.05, 0.05], [-0.05, 0.05]], 0.07), C.canon, null, mat),
      P(profil([[-0.14, 0.03], [0.22, 0.03], [0.27, 0.07], [0.27, 0.17], [0.2, 0.215], [-0.1, 0.215], [-0.16, 0.15]], 0.12, { rond: 0.03 }), C.jaune, null, satin),
      ...[0, 1, 2].map(i => P(profil([[0, 0], [0.035, 0], [0.095, 0.115], [0.06, 0.115]], 0.128, { rond: 0.003, coin: 0.004, n: 1 }), K.noir, ou(0, 0.065, -0.07 + i * 0.09), mat)),
      P(rouleau(0.032, 0.04, 0.07, 10), K.cuivre, ou(0, 0.1, -0.175, Q), brille),
      P(rouleau(0.062, 0.062, 0.04, 14), C.acierClair, ou(0, 0.235, 0.0, -0.45), brille), P(rouleau(0.05, 0.05, 0.01, 12), K.papier, ou(0, 0.258, -0.011, -0.45), { lueur: 0.25 }), P(pave(0.012, 0.006, 0.05), K.alerte, ou(0.012, 0.268, -0.01, -0.45, 0.6), mat),
      P(rouleau(0.038, 0.038, 0.32, 10), C.acierFonce, ou(0, 0.12, 0.38, Q), brille), ...[0.32, 0.385, 0.45].map(z => P(bague(0.05, 0.016, 14), C.acierClair, ou(0, 0.12, z), brille)),
      P(capsule(0.034, 0.1, 8), C.canon, ou(0, 0.02, 0.33), mat),
      P(tourne([[0.045, 0.5], [0.06, 0.51], [0.112, 0.57], [0.118, 0.6], [0.118, 0.7], [0.128, 0.71], [0.128, 0.74], [0.1, 0.74]], 16), K.cuivre, ou(0, 0.12, 0), brille),
      P(tourne([[0.102, 0.738], [0.07, 0.6], [0, 0.58]], 14), K.noir, ou(0, 0.12, 0)), P(perle(0.05), K.braise, ou(0, 0.12, 0.62, 0, 0, 0, [1, 1, 0.5]), { lueur: 0.9 }),
      P(fil([[0, 0.05, 0.42], [0, -0.03, 0.5], [0, -0.035, 0.62], [0, -0.02, 0.7]], 0.013, 6), C.acierFonce, null, satin), P(rouleau(0.022, 0.016, 0.03, 8), K.cuivre, ou(0, -0.015, 0.715, Q - 0.2), brille)
    ],
    mobiles: { veilleuse: [() => flamme(0.04, 0.13), [0, -0.005, 0.73]] }
  },
  // mitrailleuse rotative : six tubes qui tournent, un tambour de munitions, tenue à la hanche
  Minigun: {
    canon: [0, 0.05, 0.84], appui: [0, 0.33, 0.2], recul: { z: 0.06, r: 0.1 }, tenue: { p: [-0.25, 0.0, 0.17], r: [0.12, 0.3, 0] }, visee: { p: [-0.24, 0.04, 0.2], r: [0, 0.03, 0] },
    fixe: () => [
      P(capsule(0.03, 0.12, 8), C.canon, ou(0, 0, 0), mat), ...[-1, 1].map(k => P(pave(0.05, 0.03, 0.13), C.canon, ou(0, 0.05 + k * 0.085, 0.045), satin)),
      P(tourne([[0, 0.05], [0.08, 0.055], [0.135, 0.085], [0.152, 0.12], [0.152, 0.28], [0.14, 0.31], [0.1, 0.32], [0, 0.32]], 20), C.acierFonce, ou(0, 0.05, 0), satin),
      P(tourne([[0.152, -0.035], [0.164, -0.03], [0.164, 0.03], [0.152, 0.035]], 20), C.jaune, ou(0, 0.05, 0.2), satin),
      P(fil([[0, 0.17, 0.09], [0, 0.29, 0.1], [0, 0.335, 0.15], [0, 0.335, 0.25], [0, 0.29, 0.3], [0, 0.17, 0.3]], 0.024, 9, 5), C.canon, null, satin),
      P(rouleau(0.145, 0.145, 0.15, 18), C.jaune, ou(0.13, -0.15, 0.17, 0, 0, Q), satin), P(rouleau(0.105, 0.105, 0.17, 14), '#e39b1c', ou(0.13, -0.15, 0.17, 0, 0, Q), satin), P(rouleau(0.045, 0.045, 0.19, 10), C.canon, ou(0.13, -0.15, 0.17, 0, 0, Q), satin),
      ...[0, 1, 2, 3, 4].map(i => P(rouleau(0.021, 0.021, 0.1, 6), i % 2 ? '#ffe08a' : K.laiton, ou(0.155 + Math.sin(i * 0.8) * 0.035, -0.03 + i * 0.038, 0.17, Q), brille))
    ],
    mobiles: { canons: [() => [
      ...[0, 1, 2, 3, 4, 5].flatMap(i => { const x = Math.cos(i * 1.0472) * 0.083, y = Math.sin(i * 1.0472) * 0.083; return [P(rouleau(0.03, 0.03, 0.5, 7), i % 2 ? C.acier : C.acierClair, ou(x, y, 0.25, Q), brille), P(disque(0.019, 7), K.noir, ou(x, y, 0.503))]; }),
      P(tourne([[0, -0.02], [0.125, -0.02], [0.125, 0.02], [0, 0.02]], 16), C.canon, ou(0, 0, 0.13), satin), P(tourne([[0, -0.03], [0.12, -0.03], [0.13, 0], [0.12, 0.03], [0, 0.03]], 16), C.canon, ou(0, 0, 0.42), satin),
      P(rouleau(0.03, 0.03, 0.48, 8), K.noir, ou(0, 0, 0.23, Q))], [0, 0.05, 0.32]] }
  },
  // bouclier de police : on se cache derrière, le pistolet passe par le côté. Origine = le pistolet, dans la main droite.
  Bouclier: {
    canon: [0, 0.165, 0.42], appui: [0.3, 0.06, 0.02], recul: { z: 0.07, r: 0.5 }, tenue: { p: [-0.37, 0.1, 0.1], r: [-0.7, 0.05, 0] }, visee: { p: [-0.38, 0.2, 0.2], r: [-0.15, 0, 0] },
    fixe: pistolet, mobiles: { culasse: [culasse, [0, 0, 0]], bouclier: [ecu, [0.37, 0.06, 0.22]] }
  },
  // un os géant pour gourdin : c'est lui qui fait venir les trois chiens
  Nonos: {
    canon: [0, 0, 0.66], recul: { z: 0, r: 0 }, tenue: { p: [-0.33, 0.16, 0.13], r: [-2.05, -0.42, 0] }, visee: { p: [-0.32, 0.3, 0.12], r: [-1.35, -0.2, 0] },
    fixe: () => [
      P(tourne([[0, -0.2], [0.05, -0.19], [0.052, -0.1], [0.048, 0.12], [0.056, 0.32], [0.078, 0.52], [0.09, 0.6], [0, 0.64]], 14), K.os, null, satin),
      ...[-1, 1].map(k => P(boule(0.066, 7), K.os, ou(k * 0.05, 0, -0.19, 0, 0, 0, [1, 0.9, 1]), satin)), ...[-1, 1].map(k => P(boule(0.135, 10), K.os, ou(k * 0.1, 0, 0.62, 0, k * 0.35, 0, [1, 0.86, 1.12]), satin)),
      P(tourne([[0.05, -0.1], [0.064, -0.09], [0.058, -0.06], [0.066, -0.03], [0.058, 0], [0.066, 0.03], [0.058, 0.06], [0.064, 0.09], [0.05, 0.1]], 10), C.cuir, null, mat),
      P(tourne([[0.06, -0.035], [0.082, -0.03], [0.082, 0.03], [0.06, 0.035]], 14), C.cuir, ou(0, 0, 0.36), mat), ...[0, 1, 2, 3, 4].map(i => P(cone(0.02, 0.05, 6), C.acierClair, ou(Math.cos(i * 1.256 + 0.9) * 0.095, Math.sin(i * 1.256 + 0.9) * 0.095, 0.36, 0, 0, i * 1.256 + 0.9 - Q), brille)),
      P(rouleau(0.045, 0.045, 0.016, 14), C.jaune, ou(0, -0.125, 0.37, Q), brille), P(perle(0.014), K.osOmbre, ou(0.05, 0.1, 0.56)), P(perle(0.018), K.osOmbre, ou(-0.12, 0.09, 0.6))
    ]
  }
};
// ---------- pièces partagées ----------
// tête de roquette : dépasse du tube, voyage dans les effets (objet « Roquette »), tient dans la main pour recharger
export const ogive = (entiere = false) => [
  P(tourne([[0.0, -0.3], [0.078, -0.3], [0.078, 0.0], [0.135, 0.05], [0.15, 0.12], [0.13, 0.2], [0.075, 0.28], [0, 0.32]], 16), C.orange, null, satin),
  P(tourne([[0.151, 0.095], [0.158, 0.1], [0.157, 0.14], [0.147, 0.15]], 16), C.creme, null, satin), P(tourne([[0.09, 0.262], [0.075, 0.285], [0, 0.328]], 12), C.creme, null, brille),
  ...(entiere ? [P(tourne([[0.0, -0.36], [0.085, -0.36], [0.06, -0.29]], 12), C.canon, null, satin), ...[0, 1, 2, 3].map(i => P(plat([[0.05, -0.34], [0.2, -0.4], [0.2, -0.28], [0.05, -0.1]], 0.026), C.creme, ou(0, 0, 0, Q, 0, 0).premultiply(ou(0, 0, 0, 0, 0, i * Q + 0.785)), satin))] : [])
];
export const flamme = (r, h) => [ // pointe vers +y, base à l'origine
  P(new T.LatheGeometry([[0, 0], [0.8, 0.12], [1, 0.3], [0.7, 0.58], [0.25, 0.85], [0, 1]].map(([x, y]) => new T.Vector2(x * r, y * h)), 10), K.braise, null, { lueur: 0.85 }),
  P(new T.LatheGeometry([[0, 0], [0.75, 0.14], [0.8, 0.28], [0.4, 0.5], [0, 0.64]].map(([x, y]) => new T.Vector2(x * r * 0.78, y * h)), 8), C.feuClair, ou(0, -0.002, 0, 0, 0, 0, [1.4, 0.8, 1.4]), { lueur: 1 })
];
// plaque bombée : grille repliée en arc, coins ronds. w, h = moitiés ; c = cambrure
function bombe(w, h, e, c, nx = 8, ny = 6, coin = 0.22) {
  const g = new T.BoxGeometry(2, 2, 2, nx, ny, 1), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const v = a.getY(i), u = a.getX(i), k = Math.max(0, (Math.abs(v) - 0.72) / 0.28), x = u * w * (1 - coin * k * k), y = v * h * (1 - 0.05 * u * u);
    a.setXYZ(i, x, y, a.getZ(i) * e / 2 - x * x * c);
  }
  return g;
}
function ecu() { // centre au milieu, face vers +z
  const c = 0.85, bord = [];
  for (let i = 0; i < 28; i++) { const t = i / 28 * Math.PI * 2, x = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.45 * 0.345, y = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.45 * 0.43; bord.push([x * (Math.abs(y) > 0.4 ? 0.97 : 1), y, -x * x * c]); }
  const L = g => P(g, C.acierFonce, null, satin);
  return [
    P(lisse(bombe(0.34, 0.425, 0.04, c, 6, 6)), '#6d7f9c', null, satin), L(fil(bord, 0.03, 28, 5, true)),
    P(lisse(bombe(0.25, 0.085, 0.03, c, 5, 2, 0.12)), C.turquoise, ou(0, 0.24, 0.022), { brillant: 1, lueur: 0.35 }), P(lisse(bombe(0.285, 0.12, 0.02, c, 5, 2, 0.12)), C.canon, ou(0, 0.24, 0.016), satin),
    P(lisse(bombe(0.315, 0.075, 0.02, c, 6, 1, 0)), C.jaune, ou(0, -0.1, 0.018), satin),
    ...[-2, -1, 0, 1, 2].map(i => { const x = i * 0.125; return P(plat([[-0.045, -0.07], [0.005, -0.07], [0.045, 0.07], [-0.005, 0.07]], 0.012, { rond: 0.002, coin: 0.004, n: 1 }), K.noir, ou(x, -0.1, 0.034 - x * x * c, 0, Math.atan(2 * x * c)), mat); }),
    ...[[-0.27, 0.37], [0.27, 0.37], [-0.27, -0.36], [0.27, -0.36]].map(([x, y]) => P(perle(0.024), C.acierClair, ou(x, y, 0.022 - x * x * c), brille)),
    P(fil([[-0.09, 0.02, -0.02], [-0.09, 0.02, -0.09], [0, 0.02, -0.11], [0.09, 0.02, -0.09], [0.09, 0.02, -0.02]], 0.02, 8), C.cuir, null, mat), // poignée, tenue par la main gauche
    ...[[-0.14, 0.08, 0.5], [0.2, -0.24, -0.6]].map(([x, y, r]) => P(pave(0.1, 0.012, 0.012), C.acierClair, ou(x, y, 0.022 - x * x * c, 0, 0, r), mat)) // éraflures
  ];
}
