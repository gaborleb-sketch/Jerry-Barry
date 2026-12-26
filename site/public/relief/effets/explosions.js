// EXPLOSIONS : chacune a son rythme, sa forme et ses débris. Toutes sont finies en une seconde environ (la bombe du jeu en deux).
import { C, borne, elan, doux } from '../style.js';
import { V, h, hh, IMAGE, ANNEAU, FEU, FEU_BLEU } from './particules.js';
import { GAMMES } from './couleurs.js';

const TAU = Math.PI * 2, polaire = (a, r, y = 0) => V(Math.cos(a) * r, y, Math.sin(a) * r);
// boule centrale + couronne de volutes qui s'ouvre
function boule(E, p, { teintes, r = 0.5, n = 9, large = 2.6, haut = 1.5, t = 0.85, coeur = 1, retard = 0 }) {
  if (coeur) E.volutes.jeter({ p: p.clone().add(V(0, r * 0.35, 0)), v: V(0, haut * 0.6, 0), frein: 3, t: t * 0.8, r: r * 1.5, gonfle: 1.15, nait: 0.14, use: 0.4, teintes, retard });
  if (E.leger) n = Math.ceil(n * 0.6);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + hh(0.25), k = 0.75 + h(0.5); E.volutes.jeter({ p: p.clone().add(polaire(a, r * 0.35, 0.05)), v: polaire(a, large * k, haut * (0.35 + h(0.9))), frein: 4.2, t: t * (0.78 + h(0.3)), r: r * (0.55 + h(0.3)), gonfle: 1.35, nait: 0.16, use: 0.36, teintes, retard: retard + h(0.03) }); }
}
const eclair = (E, p, r, c0, c1 = '#ffd93b', t = 0.12) => E.images.jeter({ i: IMAGE.eclat, p: p.clone().add(V(0, 0.35, 0)), t, r: r * 0.75, r1: r * 1.1, sort: 1, nait: 0, meurt: 0.6, angle: h(6), avance: 1.2, c0, c1 });
function souffle(E, p, r, { c0 = '#ffffff', c1 = '#ffffff', t = 0.36, epais = 0.5, retard = 0, y = 0.03 } = {}) { E.images.jeter({ i: ANNEAU, p: p.clone().setY(E.solDe(p) + y), sol: 1, t, retard, r: r * 0.4, r1: r * 2, sort: 1, nait: 0, meurt: 0.45, epais, mince: 0.07, c0, c1 }); }
function jupe(E, p, r, teintes = GAMMES.sable, n = 12) { if (E.leger) n = 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + hh(0.15); E.volutes.jeter({ p: p.clone().setY(E.solDe(p) + 0.08).add(polaire(a, 0.3)), v: polaire(a, r * 4.6 * (0.85 + h(0.3)), 0.25), frein: 4.6, t: 0.55 + h(0.2), r: 0.12 + h(0.07), gonfle: 1.7, use: 0.35, teintes }); } }
function traits(E, p, n, v, c0, c1, long = 0.6) { for (let i = 0; i < n; i++) { const a = i / n * TAU + hh(0.3), w = polaire(a, 1, 0.35 + h(0.9)).normalize(); E.images.jeter({ i: IMAGE.trait, p: p.clone().addScaledVector(w, 0.3), v: w.clone().multiplyScalar(v * (0.8 + h(0.5))), frein: 3.4, g: 4, axe: w, long, r: 0.13, t: 0.3 + h(0.14), nait: 0, rentre: 1, meurt: 0.3, avance: 0.8, c0, c1 }); } }
function morceaux(E, p, n, f, faire) { if (E.leger) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = i / n * TAU + hh(0.4); E.eclats.jeter({ p: p.clone().add(V(hh(0.15), 0.1 + h(0.2), hh(0.15))), v: polaire(a, f * (0.5 + h(0.7)), f * (1 + h(0.9))), t: 0.9 + h(0.5), sol: E.solDe(p), ...faire(i) }); } }
function etoiles(E, p, n = 5, c0 = '#e07a08', c1 = '#ffe14d') { for (let i = 0; i < n; i++) { const a = i / n * TAU + hh(0.4); E.images.jeter({ i: IMAGE.etoile, p: p.clone().add(V(0, 0.4, 0)), v: polaire(a, 2 + h(1), 2.2 + h(1.2)), g: 6, frein: 1, t: 0.7 + h(0.15), r: 0.26, r1: 0.32, rentre: 1, meurt: 0.6, tourne: hh(8), angle: h(6), avance: 1, c0, c1 }); } }

export const EXPLOSIONS = {
  // grenade : une boule bien ronde, couronne crème, éclats vert olive
  Explosive(E, p) {
    E.vue.secouer(0.14); eclair(E, p, 2.6, '#f2401a'); boule(E, p, { teintes: GAMMES.jaune, r: 0.52, n: 9 }); souffle(E, p, 1.55, { c0: '#ff9a2e' }); jupe(E, p, 1.3); traits(E, p, 9, 6, '#ff7a14', '#fff6c0');
    morceaux(E, p, 9, 2.4, i => ({ couleur: ['#5f8a3c', '#86b04f', C.acierFonce][i % 3], e: [0.18, 0.15, 0.06], forme: i % 2 ? 3 : 0, brille: 0.5 })); etoiles(E, p, 4); E.marque(p, 1.7);
  },
  // roquette : deux temps, boule rouge qui monte, fumée noire, éclats en feu d'artifice avec leur traîne
  Roquettes(E, p) {
    E.vue.secouer(0.18); eclair(E, p, 3.1, '#d8122a', '#ff9a2e', 0.14); boule(E, p, { teintes: GAMMES.rouge, r: 0.55, n: 8, large: 2.9, haut: 2.4, t: 0.95 });
    E.apres(90, () => { const q = p.clone().add(V(0, 0.75, 0)); eclair(E, q, 1.8, '#ff3a1a', '#ffc02e', 0.1); boule(E, q, { teintes: GAMMES.rouge, r: 0.42, n: 5, large: 1.8, haut: 2.2, t: 0.85 }); });
    souffle(E, p, 1.55, { c0: '#ffb08a', c1: '#ffffff', epais: 0.4 }); souffle(E, p, 1.55, { c0: '#ff5a2a', c1: '#fff0c0', epais: 0.25, retard: 0.09, t: 0.34 }); jupe(E, p, 1.4, GAMMES.suie, 10);
    morceaux(E, p, 7, 2.9, i => ({ couleur: ['#ff7a1e', '#ffffff', '#3b465e'][i % 3], e: [0.17, 0.14, 0.07], lueur: i % 3 ? 0 : 0.6, fuite: i % 2 ? null : q => E.volutes.jeter({ p: q, t: 0.4, r: 0.075, gonfle: 1.5, use: 0.3, teintes: GAMMES.noire }) })); E.marque(p, 1.9);
  },
  // mine : tout part vers le haut, une gerbe de terre
  Mine(E, p) {
    E.vue.secouer(0.13); eclair(E, p, 1.9, '#ff5a14', '#ffe14d', 0.1); souffle(E, p, 1.5, { c0: '#8fd4ff', c1: '#ffffff', epais: 0.4, t: 0.32 });
    for (let i = 0; i < (E.leger ? 7 : 13); i++) { const k = i / 13; E.volutes.jeter({ p: p.clone().add(polaire(h(TAU), 0.12)), v: polaire(h(TAU), 0.35 + k * 0.7, 2.4 + (1 - k) * 4.2), g: 7, frein: 1.2, t: 0.62 + h(0.25), r: 0.2 + k * 0.12, gonfle: 1.5, use: 0.42, teintes: GAMMES.terre, retard: k * 0.05, bosse: 0.45 }); }
    for (let i = 0; i < 3; i++) E.flammes.jeter({ p: p.clone().add(polaire(i * 2.1, 0.12)), v: V(0, 0.6, 0), t: 0.24, r: 0.6, ht: 1.5 });
    morceaux(E, p, 12, 2, i => ({ v: polaire(h(TAU), 0.6 + h(1.3), 4.2 + h(2.4)), couleur: [C.terre, '#7b4a2a', C.acierFonce, '#ff4433'][i % 4], e: [0.19, 0.15, 0.17], forme: i % 4 === 2 ? 0 : 1 })); jupe(E, p, 1.2, GAMMES.terre, 9); E.marque(p, 1.5);
  },
  // ceinture : une guirlande de pétards en cercle, puis le gros coup au milieu
  Ceinture(E, p) {
    const n = 6;
    for (let i = 0; i < n; i++) E.apres(i * 38, () => { const q = p.clone().add(polaire(i / n * TAU, 0.42, 0.35)); eclair(E, q, 1.05, '#ff1f45', '#ffb03a', 0.09); E.volutes.jeter({ p: q, v: polaire(i / n * TAU, 1.4, 0.8), frein: 3, t: 0.5, r: 0.17, gonfle: 1.5, use: 0.3, teintes: GAMMES.rose }); E.vue.secouer(0.03); });
    E.apres(n * 38 + 10, () => { E.vue.secouer(0.2); eclair(E, p, 3.2, '#ff1f3d', '#ffb03a', 0.13); boule(E, p, { teintes: GAMMES.rose, r: 0.56, n: 11, large: 3.2, haut: 1.2 }); souffle(E, p, 1.55, { c0: '#ff5a72', c1: '#ffffff', epais: 0.55 }); traits(E, p, 12, 7, '#ff2f4a', '#ffe8a0', 0.5);
      morceaux(E, p, 14, 2.7, i => ({ couleur: ['#e8432e', '#ffffff', '#ffc62e'][i % 3], e: i % 3 ? [0.1, 0.02, 0.13] : [0.26, 0.1, 0.1], forme: i % 3 ? 0 : 2 })); etoiles(E, p, 3, '#c2183a', '#ffd0d8'); E.marque(p, 1.9); });
  },
  // la bombe du jeu : l'air est aspiré, un dôme blanc, deux souffles, un champignon de dessin animé
  Bombe(E, p) {
    const S = E.leger ? 0.55 : 1;
    for (let i = 0; i < 14 * S; i++) { const a = h(TAU), w = polaire(a, 1, 0.3); E.images.jeter({ i: IMAGE.trait, p: p.clone().addScaledVector(w, 3.4), v: w.clone().multiplyScalar(-11), axe: w.clone().negate(), long: 1.1, r: 0.14, t: 0.27, retard: h(0.08), nait: 0.4, avance: 0.6, c0: '#ff9a2a', c1: '#ffffff' }); }
    E.images.jeter({ i: IMAGE.halo, p: p.clone().add(V(0, 0.4, 0)), t: 0.34, r: 4, r1: 0.6, nait: 0.3, meurt: 0.95, avance: 1, c0: '#ff7a1a', c1: '#ffffff' });
    E.apres(320, () => {
      E.vue.secouer(0.5); eclair(E, p, 7.5, '#ff3a14', '#ffd93b', 0.2);
      E.images.jeter({ i: IMAGE.disque, p: p.clone().add(V(0, 0.6, 0)), t: 0.26, r: 3, r1: 7.4, sort: 1, nait: 0, meurt: 0.35, avance: 1.5, c0: '#ffd23a', c1: '#ffffff', alpha: 0.95 });
      [[0, 5.5, '#ffffff'], [0.12, 4.6, '#ffc23a'], [0.26, 3.6, '#ff6a2a']].forEach(([retard, r, c0]) => souffle(E, p, r, { c0, c1: '#ffffff', retard, t: 0.75, epais: 0.4 }));
      boule(E, p, { teintes: GAMMES.bombe, r: 1.15, n: 16 * S, large: 5.4, haut: 1.6, t: 1.5 });
      jupe(E, p, 3.4, GAMMES.sable, 20); jupe(E, p, 2.3, GAMMES.bombe, 14); traits(E, p, 16 * S, 12, '#ff6a14', '#fff6c0', 1.1);
      for (let i = 0; i < 9; i++) E.volutes.jeter({ p: p.clone().add(V(hh(0.25), 0.3 + i * 0.12, hh(0.25))), v: V(0, 2.6 + i * 0.34, 0), frein: 1.9, t: 1.6, r: 0.42, gonfle: 1.4, nait: 0.2, use: 0.5, teintes: GAMMES.bombe, retard: i * 0.03 }); // le pied
      for (let i = 0; i < 15 * S; i++) { const a = i / 15 * TAU; E.volutes.jeter({ p: p.clone().add(polaire(a, 0.35, 1.5)), v: polaire(a, i % 3 ? 1.9 : 0.8, i % 3 ? 2.5 : 3.7), frein: 1.9, t: 1.7, r: 0.62 + h(0.18), gonfle: 1.35, nait: 0.24, use: 0.52, teintes: GAMMES.bombe, retard: 0.16 + h(0.05) }); } // le chapeau
      morceaux(E, p, 26, 4.6, i => ({ couleur: ['#e8432e', '#454e6b', C.jaune, C.bois, '#ffffff'][i % 5], e: i % 2 ? [0.26, 0.09, 0.09] : [0.2, 0.17, 0.07], forme: i % 2 ? 2 : 0, t: 1.5 + h(0.6), fuite: i % 4 ? null : q => E.volutes.jeter({ p: q, t: 0.5, r: 0.11, gonfle: 1.6, use: 0.3, teintes: GAMMES.noire }) })); etoiles(E, p, 8); E.marque(p, 4.6, 9);
    });
  },
  // éblouissante : pas de feu, que de la lumière bleue et blanche, et des étoiles qui restent
  Flashbang(E, p) {
    const q = p.clone().add(V(0, 0.3, 0)), clair = E.leger ? 0.45 : 1;
    E.vue.secouer(0.05);
    E.images.jeter({ i: IMAGE.halo, p: q, t: 0.42, r: 6.5, r1: 8.5, nait: 0, meurt: 0.18, avance: 2, c0: '#bfe6ff', c1: '#ffffff', alpha: clair });
    E.images.jeter({ i: IMAGE.rayons, p: q, t: 0.4, r: 2.4, r1: 5.4, sort: 1, nait: 0, meurt: 0.35, tourne: 0.7, avance: 1.8, c0: '#4aa6ff', c1: '#ffffff', alpha: clair });
    E.images.jeter({ i: IMAGE.croisee, p: q, t: 0.3, r: 4.4, r1: 2, nait: 0, meurt: 0.5, avance: 2.1, angle: 0.4, c0: '#7cc6ff', c1: '#ffffff' });
    [[0, 4], [0.09, 2.4]].forEach(([retard, r]) => souffle(E, p, r, { c0: '#5ab4ff', c1: '#ffffff', retard, epais: 0.14, t: 0.4 }));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; E.images.jeter({ i: IMAGE.croisee, p: q, v: polaire(a, 3 + h(2), 1.6 + h(1.4)), frein: 3.4, t: 0.7 + h(0.25), r: 0.62, r1: 0.5, rentre: 1, meurt: 0.5, tourne: 3, avance: 1, c0: '#2f86ff', c1: '#ffffff' }); }
    for (let i = 0; i < 5; i++) E.volutes.jeter({ p: q, v: polaire(i * 1.26, 1.3, 0.7), frein: 3.5, t: 0.6, r: 0.18, gonfle: 1.5, use: 0.3, teintes: GAMMES.bleue });
    morceaux(E, p, 3, 1.8, () => ({ couleur: '#ffffff', e: [0.16, 0.09, 0.09], forme: 2, brille: 1 }));
  },
  // fumigène : pas de coup, un « pschitt » qui pousse la fumée jusqu'aux bords de la zone
  Fumigène(E, p) {
    const q = p.clone().add(V(0, 0.15, 0));
    E.anneau(q, 0.9, { c0: '#8aa0c8', c1: '#ffffff', epais: 0.3, t: 0.25 });
    for (let i = 0; i < (E.leger ? 8 : 18); i++) { const a = i * 2.4; E.volutes.jeter({ p: q, v: polaire(a, 1.8 + h(1.6), 0.9 + h(1.2)), frein: 2.6, t: 0.7 + h(0.3), r: 0.16 + h(0.08), gonfle: 2.1, nait: 0.3, use: 0.45, teintes: GAMMES.blanche, retard: i * 0.022 }); }
    for (let i = 0; i < 6; i++) E.images.jeter({ i: IMAGE.volute, p: q, v: polaire(i * 1.05, 1.3, 1), frein: 2, t: 0.55, r: 0.2, r1: 0.42, tourne: 5, retard: i * 0.05, avance: 0.6, c0: '#8aa0c8', c1: '#ffffff', alpha: 0.9 });
  },
  // Molotov : la bouteille éclate en tessons verts, une vague de feu s'étale
  Molotov(E, p) {
    const q = p.clone().setY(E.solDe(p) + 0.12);
    E.vue.secouer(0.05); eclair(E, q, 1.5, '#ff5a14', '#ffe14d', 0.11);
    morceaux(E, q, 11, 1.9, i => ({ couleur: i % 3 ? '#6fd98a' : '#d6ffe0', e: [0.17, 0.2, 0.04], forme: 3, brille: 1 }));
    for (let i = 0; i < (E.leger ? 6 : 12); i++) { const a = i / 12 * TAU, v = polaire(a, 2.6 + h(1.2), 0.9 + h(0.8)); E.flammes.jeter({ p: q, v, g: 4, frein: 2.2, t: 0.45 + h(0.12), r: 0.42, ht: 0.7, retard: h(0.05) }); E.images.jeter({ i: IMAGE.goutte, p: q, v: v.clone().multiplyScalar(1.3).add(V(0, 1.3, 0)), g: 9, frein: 1, t: 0.42, r: 0.14, avance: 0.4, c0: '#ff6a1a', c1: '#fff0a0' }); }
    boule(E, q, { teintes: GAMMES.lance, r: 0.34, n: 7, large: 2.4, haut: 1.8, t: 0.6 }); souffle(E, p, 0.95, { c0: '#ff5a1a', c1: '#ffe27a', epais: 0.6, t: 0.3 });
  },
  // drone pétard de l'histoire : un petit « clac » violet à confettis et des hélices
  Petard(E, p) {
    E.vue.secouer(0.06); eclair(E, p, 1.6, '#a02fe0', '#ff9af0'); boule(E, p, { teintes: GAMMES.violette, r: 0.32, n: 6, large: 2, haut: 1.4, t: 0.6 }); E.anneau(p, 1.4, { c0: '#8a2fd0', c1: '#ffd9f6', epais: 0.3, t: 0.28 });
    morceaux(E, p, 14, 2.2, i => ({ couleur: ['#ffc62e', '#2fd0c0', '#ff7fb0', '#3b465e'][i % 4], e: i % 4 === 3 ? [0.3, 0.02, 0.06] : [0.08, 0.015, 0.08], g: 5, vrille: 20 })); E.marque(p, 0.9);
  }
};
export { boule, eclair, souffle, jupe, traits, morceaux, etoiles, polaire, FEU_BLEU, FEU };
