// CONTENU — ennemis de la campagne. `d` : danger, sert à composer une mission selon sa difficulté. Aucun n'est calé
// sur le niveau de tes agents. rpg : mêmes traits, aptitudes et implants que les agents. conduite : campagne/ia.js.
const ENNEMIS = {
  stagiaire: { nom: 'Stagiaire', role: 'Un seul PV, premier jour', d: 0.6, w: 'Pistolet', mods: { pv: -1 } },
  recrue: { nom: 'Recrue', role: 'Débutant au pistolet', d: 1, w: 'Pistolet' },
  vigile: { nom: 'Vigile', role: 'Garde sa zone, gilet léger', d: 1.6, w: 'Pistolet', armure: 'Légère', conduite: 'defenseur' },
  cogneur: { nom: 'Cogneur', role: 'Avance avec un fusil à pompe', d: 2.2, w: 'Pompe', conduite: 'assaillant' },
  fantassin: { nom: 'Fantassin', role: 'Fusil d’assaut', d: 2, w: 'Assaut' },
  tireur: { nom: 'Tireur', role: 'Longue portée, garde ses distances', d: 2.6, w: 'AWP', conduite: 'prudent' },
  grenadier: { nom: 'Grenadier', role: 'Deux grenades explosives', d: 2.2, w: 'Pistolet', inv: ['Explosive', 'Explosive'] },
  pyromane: { nom: 'Chauffagiste', role: 'Lance-flammes', d: 2.4, w: 'Flammes', conduite: 'assaillant' },
  bouclier: { nom: 'Portier', role: 'Bouclier, protège ses voisins', d: 2.4, w: 'Bouclier', armure: 'Légère', conduite: 'assaillant', rpg: { t: ['protecteur'] } },
  medecin: { nom: 'Infirmier', role: 'Soigne ses alliés', d: 2, w: 'Pistolet', conduite: 'soutien', rpg: { a: ['secours', 'medecinCombat'], act: ['secours', 'medecinCombat'] } },
  coureur: { nom: 'Coureur', role: 'Très mobile, double pistolet', d: 2.2, w: 'Double', conduite: 'assaillant', rpg: { t: ['leger'] } },
  lourdaud: { nom: 'Blindé', role: 'Armure lourde', d: 2.6, w: 'Assaut', armure: 'Lourde', conduite: 'defenseur' },
  mitrailleur: { nom: 'Mitrailleur', role: 'Minigun', d: 2.8, w: 'Minigun', conduite: 'defenseur' },
  // élites
  veteran: { nom: 'Vétéran', role: 'Élite : riposte et frappe juste', d: 4, elite: true, w: 'Assaut', armure: 'Légère', conduite: 'veteran', rpg: { t: ['precision'], a: ['riposte', 'concentre'], act: ['concentre'] } },
  cyborg: { nom: 'Prototype', role: 'Élite : implants de combat', d: 4.5, elite: true, w: 'Pompe', conduite: 'assaillant', rpg: { i: ['blindage', 'bioniques', 'artificiel'] } },
  commandant: { nom: 'Commandant', role: 'Élite : fait agir ses hommes', d: 4.5, elite: true, w: 'Assaut', armure: 'Lourde', conduite: 'soutien', rpg: { a: ['ordre', 'chef'], act: ['ordre', 'chef'] } },
  spectre: { nom: 'Spectre', role: 'Élite : esquive les surveillances', d: 4, elite: true, w: 'Double', conduite: 'agressif', rpg: { t: ['fantome'], a: ['surprise', 'repli'] } },
  // figures : une par mission au plus
  contremaitre: { nom: 'Le Contremaître', role: 'Figure : insensible au feu et aux explosions', d: 6, elite: true, figure: true, w: 'Minigun', armure: 'Lourde', conduite: 'defenseur', rpg: { t: ['demenageur'], a: ['artificierDef', 'endurance'], i: ['isolation'] } },
  tata: { nom: 'Tata Ginette', role: 'Figure : ses hommes l’adorent, elle ne meurt pas du premier coup', d: 6, elite: true, figure: true, w: 'Pompe', armure: 'Légère', conduite: 'soutien', rpg: { t: ['instinctSurvie'], a: ['ordre', 'medecinCombat'], act: ['ordre', 'medecinCombat'] } },
  horloger: { nom: 'L’Horloger', role: 'Figure : agit une fois de plus par tour', d: 6.5, elite: true, figure: true, w: 'AWP', conduite: 'prudent', rpg: { i: ['synaptique', 'optique'] } }
};
function ennemi(k) {
  const e = ENNEMIS[k];
  return {
    type: k, nom: e.nom, w: e.w, armor: { 'Légère': 1, Lourde: 2 }[e.armure] || 0, inv: [...(e.inv || [])], conduite: e.conduite || 'soldat',
    ...(e.mods ? { mods: { ...e.mods } } : {}),
    rpg: { t: [], a: [], act: [], i: [], ...e.rpg, ...(e.elite ? { elite: true } : {}) }
  };
}
