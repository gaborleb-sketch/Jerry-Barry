// OBJETS TENUS EN MAIN PENDANT UN GESTE. creerMain(nom, matiere) → { nom, groupe, prise }
//   groupe : l'origine est la paume de la main droite, +z vers le bout des doigts, +y vers le haut ; userData.maj(dt) s'il bouge
//   prise  : { appui } = où se pose la main gauche (null : une seule main), { pointe } = d'où part l'effet (lame, électrodes, aiguille…)
import { T, C, M, piece as P, maille, ou, boule } from '../style.js';
import { V, Q, K, geo, fil } from './outils.js';
import { OBJETS, ALIAS, mettre, mat } from './objets.js';
import { flamme, ARMES } from './modeles.js';
import { creerObjet } from './etats.js';

// quel objet montrer pour quel geste (animations.js). `quoi` : ce que le jeu annonce (grenade lancée, piège posé…)
export const OBJET_DU_GESTE = {
  couteau: 'Couteau', lancer: quoi => quoi || 'Explosive', dopage: 'Dopant', soigner: 'Trousse de soins', soin: 'Trousse de soins', pose: 'Bombe', desamorce: 'Pince', piege: quoi => quoi || 'Mine',
  lasso: 'Lasso', tase: 'Taser', breche: 'Outil de brèche', ceinture: 'Télécommande', ramasse: quoi => quoi || null, donner: quoi => quoi || null
};
const MAIN = {
  Couteau: { m: ou(0, -0.06, 0.02), pointe: [0, 0.02, 0.48] }, Taser: { m: ou(0, -0.07, 0.02), pointe: [0, 0.12, 0.26] }, Télécommande: { m: ou(0, -0.08, 0.02, 0.2), pointe: [0.04, 0.32, 0] },
  Dopant: { m: ou(0, 0.24, 0.02), pointe: [0, -0.22, 0.02] }, 'Trousse de soins': { m: ou(0, -0.28, 0.02), pointe: [0, -0.1, 0.1] }, Kit: { m: ou(0, -0.27, 0.02), pointe: [0, -0.1, 0.1] }, Pince: { m: ou(0, -0.03, 0.06), pointe: [0, 0, 0.26] },
  'Outil de brèche': { m: ou(0, -0.12, 0.02), appui: [0.02, 0.14, 0.02], pointe: [0, 0.38, 0.05] },
  Explosive: { m: ou(0, -0.05, 0.07), pointe: [0, 0.1, 0.07] }, Fumigène: { m: ou(0, -0.08, 0.06), pointe: [0, 0.1, 0.06] }, Flashbang: { m: ou(0, -0.08, 0.06), pointe: [0, 0.1, 0.06] }, Molotov: { m: ou(0, -0.06, 0.05), pointe: [0, 0.27, 0.05] },
  Mine: { m: ou(0.13, -0.02, 0.05), appui: [0.26, 0, 0.03], pointe: [0.13, 0, 0.05] }, Barbelés: { m: ou(0.12, -0.165, 0.03), appui: [0.24, 0, 0.03], pointe: [0.12, 0, 0.1] },
  Bombe: { m: ou(0.24, -0.16, 0.05), appui: [0.48, 0, 0.03], pointe: [0.24, 0.1, 0.1] }, Caisse: { m: ou(0.17, -0.14, 0.05), appui: [0.34, 0, 0.03], pointe: [0.17, 0, 0.1] },
  Mallette: { m: ou(0, -0.36, 0.02).multiply(ou(0, 0, 0, 0, Q)).multiply(ou(0, 0.24, 0, -Q)), pointe: [0, -0.1, 0] }
};
export function creerMain(nom, matiere = M.jouet) {
  nom = ALIAS[nom] || nom[0].toUpperCase() + nom.slice(1); nom = ALIAS[nom] || nom;
  const g = new T.Group(); g.name = 'main ' + nom;
  if (nom === 'Lasso') { // la réserve de corde dans la main, la boucle qui tourne au-dessus
    const b = maille(geo('boucle', () => [P(new T.TorusGeometry(0.24, 0.022, 6, 26), C.boisClair, ou(0, 0, 0, Q), mat), P(fil([[0.24, 0, 0], [0.16, -0.02, 0.02], [0.05, -0.08, 0.01], [0, -0.2, 0]], 0.02, 8, 5), C.boisClair, null, mat), P(boule(0.036, 8), C.orange, ou(0.24, 0, 0), mat)]), matiere);
    g.add(maille(geo('mainLasso', () => mettre(OBJETS.Lasso(), ou(0, -0.1, 0.02, Q, 0, 0, 0.8))), matiere), b); b.position.y = 0.3; let t = 0;
    g.userData.maj = dt => { t += dt; b.rotation.set(Math.sin(t * 11) * 0.18, -t * 13, Math.cos(t * 11) * 0.18); };
    return { nom, groupe: g, prise: { appui: null, pointe: V(0, 0.3, 0) } };
  }
  const d = MAIN[nom];
  if (!d) { // arme ou chose inattendue : le même modèle qu'au sol, plus petit
    const o = creerObjet(nom, matiere); o.scale.setScalar(ARMES[nom] ? 0.8 : 1); o.position.y = -0.1; delete o.userData.maj; g.add(o); return { nom, groupe: g, prise: { appui: null, pointe: V() } };
  }
  g.add(maille(geo('main' + nom, () => mettre(OBJETS[nom](), d.m)), matiere));
  if (nom === 'Molotov') { const f = maille(geo('chiffon', () => flamme(0.055, 0.2)), matiere, false); f.position.set(0, 0.24, 0.05); g.add(f); let t = 0; g.userData.maj = dt => { t += dt; f.scale.y = 1 + Math.sin(t * 31) * 0.2; f.rotation.z = Math.sin(t * 17) * 0.2; }; }
  return { nom, groupe: g, prise: { appui: d.appui ? V(...d.appui) : null, pointe: V(...d.pointe) } };
}
// Met l'objet dans la main droite du personnage ; il la suit tout seul jusqu'à retirer(). Une seule ligne à écrire : const x = accrocher(perso, creerMain('Couteau'));
export function accrocher(perso, objet) {
  const g = objet.groupe, o = { nom: 'main', groupe: g, lieu: 'main', prise: objet.prise, maj(p, dt) { const m = p.mains[0]; g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.userData.maj?.(dt); } };
  perso.racine.add(g); perso.accessoires.push(o); o.maj(perso, 0);
  o.retirer = () => { g.removeFromParent(); const i = perso.accessoires.indexOf(o); if (i >= 0) perso.accessoires.splice(i, 1); };
  return o;
}
export { K };
