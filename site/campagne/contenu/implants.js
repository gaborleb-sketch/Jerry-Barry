// CONTENU — implants (attachés à leur propriétaire, perdus à sa mort) et modifications d'atelier.
const EMPLACEMENTS = { cerveau: 'Cerveau', yeux: 'Yeux', coeur: 'Cœur', torse: 'Torse', brasD: 'Bras droit', brasG: 'Bras gauche', jambes: 'Jambes', nerfs: 'Système nerveux' };
const IMPLANTS = (() => {
  const I = {};
  // [id, nom, niveau requis, prix, capacité, mot, effets] ; bras : va à droite ou à gauche
  const ajouter = (place, liste) => {
    for (const [id, nom, niveau, prix, cap, mot, effets] of liste) I[id] = { id, nom, place, niveau, prix, cap, mot, effets };
  };
  ajouter('cerveau', [
    ['accelerateur', 'Accélérateur neuronal', 10, 900, 5, 'Pense au tour suivant avant le précédent.', [E('debutTour', { pa: 1 }, { si: 'tour1' })]],
    ['apprentissage', 'Module d’apprentissage', 2, 350, 3, 'Contient tous les manuels. En moldave.', [S('xp', 20)]],
    ['regulateur', 'Régulateur émotionnel', 4, 400, 3, 'Bouton « ça va aller ».', [S('stressGain', -25)]],
    ['commandement', 'Interface de commandement', 8, 600, 4, 'Parle directement dans la tête des autres.', [E('debutTour', { stressAllies: -3, rayon: 99 }), S('xpRecrues', 15)]],
    ['berceuse', 'Boucle de berceuse', 3, 250, 2, 'Une comptine, en continu. On s’y fait.', [S('seuil', 25), S('mobilite', -1, { si: 'tour1' })]]
  ]);
  ajouter('yeux', [
    ['optique', 'Optique militaire', 5, 550, 4, 'Zoom, dézoom, zoom.', [S('portee', 1, { si: 'immobile' })]],
    ['filtre', 'Filtre lumineux', 2, 200, 1, 'Les flashs font « ploc ».', [R('flash')]],
    ['analyseur', 'Analyseur balistique', 8, 650, 4, 'Entoure les points faibles en rouge.', [R('percee', { si: 'cibleArmee', tour: 1, mission: 3 })]],
    ['panoramique', 'Vision panoramique', 9, 700, 4, 'Voit ses propres oreilles.', [R('angle')]],
    ['scanner', 'Vision augmentée', 4, 300, 2, 'Lit les rapports à travers les enveloppes.', [R('renseignement'), S('degats', 1, { si: 'cibleDistraite', mission: 1 })]]
  ]);
  ajouter('coeur', [
    ['artificiel', 'Cœur artificiel', 8, 850, 5, 'Fait tic. Parfois tac.', [S('pv', 1)]],
    ['pompe', 'Pompe à adrénaline', 6, 550, 4, 'S’active quand il se passe quelque chose.', [E('blessure', { pa: 1 }, { mission: 1 })]],
    ['secoursC', 'Cœur de secours', 12, 900, 5, 'Le second démarre au troisième essai.', [R('survie', { mission: 1 }), S('stressGain', 10)]],
    ['maintien', 'Maintien vital', 3, 300, 2, 'Bip. Bip. Bip.', [S('delai', 2)]],
    ['diesel', 'Cœur diesel', 5, 400, 3, 'Long à chauffer, impossible à arrêter.', [S('mobilite', -1, { si: 'tour1' }), S('mobilite', 1, { si: 'tard' }), S('stressMission', -5)]]
  ]);
  ajouter('torse', [
    ['blindage', 'Blindage sous-cutané', 6, 600, 4, 'Passe mal les portiques.', [R('blindage', { mission: 2 })]],
    ['isolation', 'Isolation thermique', 4, 350, 2, 'Toujours un peu tiède.', [R('feu')]],
    ['structure', 'Structure renforcée', 7, 500, 3, 'Des côtes en rail de tramway.', [R('souffle'), R('blindage', { si: 'sansArmure', mission: 1 })]],
    ['compartiment', 'Compartiment médical', 5, 450, 3, 'Attention en ouvrant le tiroir.', [R('soinBonus', { mission: 2 }), R('cout', { quoi: 'relever', v: -1, mission: 1 })]],
    ['regeneration', 'Régénération lente', 3, 350, 3, 'Repousse pendant la nuit. Ça chatouille.', [S('soins', -1), S('soinsGraves', -1)]]
  ]);
  ajouter('bras', [
    ['lanceur', 'Bras de lancer', 4, 350, 3, 'Interdit au bowling de la base.', [S('lancer', 2)]],
    ['stabilisateur', 'Stabilisateur', 7, 550, 4, 'Ne renverse plus jamais sa soupe.', [S('mobilite', 1, { armes: LOURDES }), S('degats', 1, { armes: LOURDES, si: 'immobile', mission: 1 })]],
    ['manipulateur', 'Manipulateur rapide', 3, 300, 2, 'Six doigts, dont deux inutiles.', [R('cout', { quoi: 'ramassage', v: -1, tour: 1 }), R('cout', { quoi: 'don', v: -1, tour: 1 })]],
    ['lame', 'Lame rétractable', 6, 500, 3, 'Très pratique pour le fromage.', [S('degats', 1, { genre: 'couteau' })]],
    ['secouristeB', 'Bras de secouriste', 6, 500, 3, 'Défibrillateur dans la paume. Ne pas serrer la main.', [R('cout', { quoi: 'relever', v: -1 })]],
    ['reflexeB', 'Interface d’armement', 10, 700, 4, 'L’arme tire. Il signe après.', [R('doubleReaction', { tour: 1 }), S('stressGain', 10)]]
  ]);
  ajouter('jambes', [
    ['bioniques', 'Jambes bioniques', 8, 800, 5, 'Livrées sans les chaussettes.', [S('mobilite', 1)]],
    ['propulseurs', 'Propulseurs tactiques', 6, 450, 3, 'Un seul coup de gaz. Mais quel coup.', [S('mobilite', 3, { si: 'premierDep' }), S('stressGain', 5)]],
    ['silencieuses', 'Jambes silencieuses', 7, 500, 3, 'Semelles en guimauve militaire.', [R('esquive', { mission: 1 }), R('discret')]],
    ['ressorts', 'Chevilles à ressort', 4, 300, 2, 'Boing.', [R('piege'), S('mobilite', 1, { si: 'objectifFait' })]]
  ]);
  ajouter('nerfs', [
    ['reflexesN', 'Réflexes augmentés', 9, 700, 4, 'Attrape les mouches. Les relâche.', [R('riposte', { tour: 1, mission: 2 })]],
    ['inhibiteur', 'Inhibiteur de douleur', 5, 400, 3, '« C’est quoi, tout ce rouge ? »', [E('blessure', { stress: -10 }), S('mobilite', 1, { si: 'blesse' })]],
    ['synaptique', 'Accélérateur synaptique', 14, 1100, 6, 'Vit trois secondes en avance. Se dispute avec lui-même.', [S('action', 1), S('stressGain', 25), S('stressRepos', -25)]],
    ['fusible', 'Circuit de surcharge', 11, 750, 4, 'Quand tout va mal, il va vite.', [E('debutTour', { pa: 1 }, { si: 'pv1', mission: 3 }), S('stressGain', 10)]]
  ]);
  return I;
})();
const MODIFS = (() => {
  const M = {};
  const ajouter = (liste, unique) => {
    for (const [id, nom, pour, prix, mot, effets] of liste) M[id] = { id, nom, pour, prix, mot, effets, unique };
  };
  const tir = ['Pistolet', 'Assaut', 'AWP', 'Double', 'Minigun'];
  ajouter([
    ['lunette', 'Lunette', ['Pistolet', 'Assaut', 'Double'], 150, 'Voit loin, marche lentement.', [S('portee', 1), S('mobilite', -1)]],
    ['crosse', 'Crosse courte', ['Assaut', 'AWP', 'Minigun', 'Roquettes'], 180, 'Moins de crosse, plus de jambes.', [S('mobilite', 1), S('portee', -1)]],
    ['canonLourd', 'Canon lourd', ['Pistolet', 'Assaut', 'Double'], 200, 'Une balle qui compte, les autres suivent.', [S('degats', 1, { mission: 2 }), S('mobilite', -1)]],
    ['choke', 'Canon long', ['Pompe'], 150, 'Le pompe se prend pour un fusil.', [S('portee', 1), S('mobilite', -1)]],
    ['recul', 'Culasse à recul', ['Pompe', 'Double', 'Roquettes'], 150, 'Repousse tout le monde. L’épaule aussi.', [R('repousse'), S('stressGain', 5)]],
    ['bipied', 'Bipied', ['AWP', 'Minigun'], 160, 'Posé, il change de monde.', [R('percee', { si: 'immobile', mission: 2 }), S('mobilite', -1)]],
    ['tireur', 'Détente de guet', tir, 160, 'Fait pour attendre.', [S('degats', 1, { si: 'reaction', mission: 1 })]],
    ['buse', 'Gants de buse', ['Flammes'], 120, 'Le tuyau est toujours chaud. Les mains, non.', [R('feu', { mission: 2 })]],
    ['pointes', 'Bouclier à pointes', ['Bouclier'], 160, 'Ne pas s’y appuyer.', [R('repousse'), S('mobilite', -1)]],
    ['roulettes', 'Bouclier à roulettes', ['Bouclier'], 160, 'Grince un peu.', [S('mobilite', 1), S('stressGain', 10)]],
    ['legerA', 'Plaques allégées', ['Lourde'], 180, 'Il en manque la moitié. C’est voulu.', [S('mobilite', 1), R('fragiliteSouffle')]],
    ['thermique', 'Doublure thermique', ['Légère', 'Lourde'], 120, 'En laine de four.', [R('feu', { mission: 2 })]],
    ['antiSouffle', 'Gilet pare-souffle', ['Légère', 'Lourde'], 140, 'Gros, moche, vivant.', [R('souffle'), S('mobilite', -1)]],
    ['grenadiere', 'Cartouchière', ['Légère', 'Lourde'], 120, 'Une poche par bêtise.', [S('lancer', 1)]]
  ], false);
  ajouter([
    ['sifflet', 'Le Sifflet', ['Pistolet'], 600, 'Chaque tir siffle. Ensuite, il court.', [E('attaque', { elan: 2 }, { tour: 1 }), S('portee', 1)]],
    ['notaire', 'Le Notaire', ['Pompe'], 700, 'Met tout le monde d’accord. Reçu fourni.', [R('percee', { mission: 2 }), E('elimination', { recharge: true, stress: -10 })]],
    ['mamie', 'La Vieille Mamie', ['AWP'], 900, 'Carabine de 1913. Connaît la guerre.', [R('boutPortant'), S('degats', 1, { si: 'immobile', mission: 1 })]],
    ['couvercle', 'Le Couvercle', ['Bouclier'], 700, 'Porte de four de la cantine, encore tiède.', [R('protege', { tour: 1 }), R('feu')]],
    ['facteur', 'La Tenue du facteur', ['Légère'], 650, 'Personne ne tire sur le facteur. Au début.', [R('esquive', { mission: 2 }), R('discret')]],
    ['cuirasse', 'La Cuirasse de Papy', ['Lourde'], 800, 'A fait trois guerres et une brocante.', [R('blindage', { mission: 2 }), S('mobilite', -1)]],
    ['violon', 'Le Violon', ['Assaut'], 850, 'Il joue faux, mais fort.', [E('elimination', { stressAllies: -8, rayon: 5 }, { tour: 1 }), S('portee', 1)]]
  ], true);
  return M;
})();
