// ARMES ET OBJETS : la porte d'entrée de l'arsenal. Les modèles sont dans armes/ (voir docs/GRAPHISMES.md, section 2).
//   armes/modeles.js : les 10 armes      armes/objets.js : objets au sol, posés, lancés
//   armes/portes.js  : ce que porte un personnage, armures      armes/mains.js : objets tenus pendant un geste
import { T, M, maille } from './style.js';
import { V, geo } from './armes/outils.js';
import { ARMES } from './armes/modeles.js';
import { ANIME } from './armes/mecanismes.js';

// Une arme prête à tenir. `jeu` : ce que les gestes (animations-armes.js) demandent aux pièces mobiles, image par image.
export function creerArme(nom, matiere = M.jouet) {
  if (!ARMES[nom]) nom = 'Pistolet';
  const d = ARMES[nom], groupe = new T.Group(), m = {};
  const monter = (dans, suffixe = '') => {
    dans.add(maille(geo('arme' + nom, d.fixe), matiere));
    for (const [k, [f, p]] of Object.entries(d.mobiles || {})) { const x = m[k + suffixe] = maille(geo('arme' + nom + k, f), matiere, !['veilleuse', 'barillet'].includes(k)); x.position.set(...p); x.userData.p = p; dans.add(x); }
  };
  monter(groupe);
  if (d.ecart) { m.gauche = new T.Group(); m.gauche.position.x = d.ecart; monter(m.gauche, 'G'); groupe.add(m.gauche); }
  const a = { nom, groupe, canon: V(...d.canon), appui: d.ecart ? V(d.ecart, 0, 0) : d.appui ? V(...d.appui) : null, tenue: d.tenue, visee: d.visee, recul: d.recul, tuyau: d.tuyau ? V(...d.tuyau) : null, m, jeu: {}, d };
  if (ANIME[nom]) a.maj = (perso, dt = 0.016) => { ANIME[nom](a, a.jeu, perso, dt); a.jeu = {}; };
  return a;
}
export { creerObjet, existe } from './armes/etats.js';
export { creerPorte } from './armes/portes.js';
export { creerMain, accrocher, OBJET_DU_GESTE } from './armes/mains.js';
