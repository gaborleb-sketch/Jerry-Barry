// SCÈNES : les petits théâtres animés de l'interface (écran-titre, victoire, salles de la base…).
// La page les demande par `Reliefs.scene(nom, options)` (stick.js) ; elles partagent le moteur de rendu des portraits.
import { brancherScene } from './portraits.js';
import { Accueil } from './scenes/accueil.js';
import { Victoire, Attente } from './scenes/victoire.js';

const SCENES = { accueil: Accueil, victoire: Victoire, attente: Attente };
export function creer(canevas, nom, options) {
  const s = new SCENES[nom](options);
  brancherScene(canevas, s);
  return s;
}
