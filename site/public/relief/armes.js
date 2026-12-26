// ARMES ET OBJETS : la porte d'entrée de l'arsenal. Tout est construit dans armes/ (voir docs/GRAPHISMES.md, section 2).
//   modeles.js : les 10 armes      mecanismes.js : leurs pièces mobiles      objets.js : les petits objets et les armures
//   etats.js : au sol, posés, armés, dégoupillés      portes.js : ce que porte un personnage      mains.js : tenus pendant un geste
import { T, M, maille } from './style.js';
import { V, geo } from './armes/outils.js';
import { ARMES } from './armes/modeles.js';
import { ANIME, ajuster } from './armes/mecanismes.js';
export { existe } from './armes/etats.js';
export { creerPorte } from './armes/portes.js';
export { creerMain, accrocher, OBJET_DU_GESTE } from './armes/mains.js';
import { creerObjet as poser } from './armes/etats.js';
import { creerMain } from './armes/mains.js';

// etat : 'sol', 'piege' (posé), 'arme' (piège armé), 'attente' (dégoupillé), 'bombe', 'vol' (lancé), 'main' (tenu : l'origine est la paume)
export const creerObjet = (k, matiere = M.jouet, etat = 'sol') => (etat === 'main' ? creerMain(k, matiere).groupe : poser(k, matiere, etat));

// Une arme prête à tenir. `jeu` : ce que les gestes (animations-armes.js) demandent aux pièces mobiles, image par image.
export function creerArme(nom, matiere = M.jouet) {
  if (!ARMES[nom]) nom = 'Pistolet';
  const d = ARMES[nom], groupe = new T.Group(), m = {};
  const monter = (dans, suffixe = '') => {
    dans.add(maille(geo('arme' + nom, d.fixe), matiere));
    for (const [k, [f, p]] of Object.entries(d.mobiles || {})) { const x = m[k + suffixe] = maille(geo('arme' + nom + k, f), matiere, !['veilleuse', 'barillet'].includes(k)); x.position.set(...p); x.userData.p = p; dans.add(x); }
  };
  if (d.ecart) for (const [k, x] of [['', 0], ['G', d.ecart]]) { const g = m['main' + k] = new T.Group(); g.position.x = x; monter(g, k); groupe.add(g); } // une arme dans chaque main
  else monter(groupe);
  const a = { nom, groupe, canon: V(...d.canon), appui: d.ecart ? V(d.ecart, 0, 0) : d.appui ? V(...d.appui) : null, tenue: d.tenue, visee: d.visee, recul: d.recul, tuyau: d.tuyau ? V(...d.tuyau) : null, m, d, jeu: {} };
  a.maj = (perso, dt = 0.016) => {
    ajuster(a, perso);
    if (!a.jeu.appui && a.appui && d.appui && nom !== 'Bouclier') a.appui.set(...d.appui); // la main gauche revient à sa place
    (a.m.main || groupe).rotation.x = a.jeu.tour || 0;
    ANIME[nom]?.(a, a.jeu, perso, dt); a.jeu = {};
  };
  return a;
}
