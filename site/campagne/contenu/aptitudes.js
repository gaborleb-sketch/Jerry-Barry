// CONTENU — aptitudes, achetées avec les points de l'agent. Passives (effets) ou actives (actif).
// actif : { cout, cible: 'soi' | 'allié' | 'à terre' | 'ennemi' | 'case', portee, vue (ligne dégagée), tour / mission (limites), faire }
const FAMILLES = { offensive: 'Offensive', mobilite: 'Mobilité', defense: 'Défense et survie', soutien: 'Soutien et commandement', technologie: 'Technologie', discretion: 'Discrétion et reconnaissance' };
const PALIERS = ['basique', 'avancee', 'experte', 'elite', 'ultime'];
const APTITUDES = (() => {
  const A = {};
  const ajouter = (famille, liste) => {
    for (const [id, nom, palier, cout, prerequis, mot, corps] of liste) A[id] = { id, nom, famille, palier, cout, prerequis, mot, ...(Array.isArray(corps) ? { effets: corps } : { effets: [], actif: corps }) };
  };
  ajouter('offensive', [
    ['concentre', 'Tir concentré', 'basique', 1, [], 'Inspire. Vise. Expire.', { cout: 1, cible: 'soi', tour: 1, faire: { etat: 'concentre', tours: 1 } }],
    ['maitriseCouteau', 'Maîtrise du couteau', 'basique', 1, [], 'Beurre compris.', [S('degats', 1, { genre: 'couteau', tour: 1 })]],
    ['achever', 'Coup de grâce', 'avancee', 1, ['concentre'], 'On ne laisse pas un travail à moitié fait.', [S('degats', 1, { si: 'cibleBlessee', tour: 1 })]],
    ['enchainement', 'Enchaînement', 'avancee', 1, [], 'Le second ne l’a pas vu venir.', [E('elimination', { elan: 2, recharge: true }, { tour: 1 })]],
    ['maitrisePistolet', 'Maîtrise du pistolet', 'avancee', 2, [], 'Le petit calibre a sa fierté.', [S('degats', 1, { armes: ['Pistolet'], tour: 1 })]],
    ['maitriseDouble', 'Maîtrise du double pistolet', 'avancee', 1, [], 'Un pour chaque narine.', [S('portee', 1, { armes: ['Double'] })]],
    ['maitrisePompe', 'Maîtrise du pompe', 'avancee', 1, [], 'Recule d’une case, s’il te plaît.', [R('repousse', { armes: ['Pompe'] })]],
    ['maitriseAssaut', 'Maîtrise de l’assaut', 'avancee', 1, [], 'Posé, il touche un cran plus loin.', [S('portee', 1, { armes: ['Assaut'], si: 'immobile' })]],
    ['maitriseSniper', 'Tir à bout portant', 'avancee', 1, [], 'Le mode d’emploi dit non. Lui dit oui.', [R('boutPortant', { armes: ['AWP'] })]],
    ['percee', 'Percée', 'experte', 1, ['achever'], 'Il y a toujours une couture.', [R('percee', { si: 'immobile', tour: 1 })]],
    ['soif', 'Soif de sang', 'experte', 2, ['enchainement'], 'Encore un. Un dernier.', [E('elimination', { pa: 1 }, { tour: 1 })]],
    ['riposte', 'Contre-attaque', 'experte', 1, [], 'Tu tires, il répond.', [R('riposte', { tour: 1 })]],
    ['artilleur', 'Expert en explosifs', 'experte', 1, [], 'Lance d’une main, compte de l’autre.', [R('cout', { quoi: 'grenade', v: -1, tour: 1 })]],
    ['doubleFrappe', 'Double frappe', 'ultime', 2, ['soif'], 'Deux fois, c’est mieux.', [E('attaque', { pa: 1 }, { tour: 1, mission: 3 })]]
  ]);
  ajouter('mobilite', [
    ['elan', 'Élan', 'basique', 1, [], 'Trois pas d’élan, et hop.', { cout: 0, cible: 'soi', mission: 1, faire: { elan: 2 } }],
    ['urgence', 'Course d’urgence', 'basique', 1, [], 'Laissez passer !', [S('mobilite', 2, { si: 'allieATerre' })]],
    ['extraction', 'Sortie de secours', 'basique', 1, [], 'Il connaît toujours la sortie.', [R('cout', { quoi: 'evacuer', v: -1 }), S('mobilite', 1, { si: 'objectifFait' })]],
    ['repli', 'Tirer et filer', 'avancee', 1, ['elan'], 'Déjà parti.', [E('attaque', { elan: 1 }, { tour: 1 })]],
    ['marcheForcee', 'Marche forcée', 'avancee', 1, [], 'Une, deux. Une, deux.', { cout: 1, cible: 'soi', mission: 2, faire: { elanAllies: 1, elan: 1, rayon: 3 } }],
    ['acrobate', 'Acrobate', 'avancee', 1, [], 'Deux saisons au cirque de Limoges.', [R('piege'), S('mobilite', 1, { si: 'sansArmure' })]],
    ['courseCombat', 'Course de combat', 'experte', 2, ['repli'], 'Le premier pas est offert.', [R('cout', { quoi: 'deplacement', v: -1, tour: 1, mission: 2 })]],
    ['esquive', 'Esquive tactique', 'experte', 1, ['elan'], 'Un pas de côté.', [R('esquive', { tour: 1, mission: 2 })]],
    ['bond', 'Bond', 'elite', 2, ['acrobate'], 'Les caisses sont une suggestion.', { cout: 1, cible: 'case', portee: 3, mission: 2, faire: { bond: true } }]
  ]);
  ajouter('defense', [
    ['tenace', 'Survivant expérimenté', 'basique', 1, [], 'Tomber, il connaît.', [S('delai', 1)]],
    ['position', 'Position fortifiée', 'basique', 1, [], 'Un sac de sable avec des jambes.', [R('blindage', { si: 'immobile', mission: 2 })]],
    ['forteresse', 'Forteresse', 'avancee', 1, ['position'], 'Rien ne passe. Lui non plus.', { cout: 1, cible: 'soi', tour: 1, mission: 3, faire: { etat: 'forteresse', tours: 1 } }],
    ['interposition', 'Interposition', 'avancee', 1, [], 'Pas lui. Moi.', [R('protege', { tour: 1 })]],
    ['guet', 'Surveillance élargie', 'avancee', 2, [], 'Regarde aussi sur les côtés.', [R('angle')]],
    ['artificierDef', 'Tenue de déminage', 'avancee', 1, [], 'Marche comme un manchot, survit comme un cafard.', [R('souffle'), R('feu', { mission: 1 })]],
    ['controle', 'Autocontrôle', 'avancee', 1, [], 'Compte jusqu’à dix. Lentement.', [S('seuil', 20)]],
    ['doubleGuet', 'Doigt sur la détente', 'experte', 1, ['guet'], 'Le premier tir n’était qu’un avertissement.', [R('doubleReaction', { tour: 1 })]],
    ['bouclier', 'Maîtrise du bouclier', 'experte', 1, ['interposition'], 'Avance, mur. Avance.', [S('mobilite', 1, { armes: ['Bouclier'] }), R('feu', { armes: ['Bouclier'], mission: 2 })]],
    ['flegme', 'Flegme', 'experte', 1, ['controle'], 'Finit son café avant de riposter.', [S('stressGain', -30)]],
    ['endurance', 'Endurance', 'elite', 2, ['tenace'], 'Un cœur gros comme ça.', [S('pv', 1)]],
    ['derniereChance', 'Dernière chance', 'ultime', 2, ['endurance'], 'Non.', [R('survie', { mission: 1 }), E('blessure', { elan: 2 })]]
  ]);
  ajouter('soutien', [
    ['secours', 'Premiers secours', 'basique', 1, [], 'Appuie là. Fort.', { cout: 1, cible: 'allié', portee: 1, mission: 1, faire: { soin: 1, stress: -5 } }],
    ['encouragement', 'Encouragement', 'basique', 1, [], '« T’es pas si nul. »', { cout: 1, cible: 'allié', portee: 3, tour: 1, faire: { stress: -20 } }],
    ['stabiliser', 'Stabilisation', 'basique', 1, [], 'Reste avec nous, Gérard.', { cout: 1, cible: 'à terre', portee: 1, tour: 1, faire: { delai: 2 } }],
    ['partage', 'Redistribution', 'basique', 1, [], 'Tiens, prends la mienne.', [R('cout', { quoi: 'don', v: -1 })]],
    ['reanimation', 'Réanimation rapide', 'avancee', 1, ['stabiliser'], 'Debout. Maintenant.', [R('cout', { quoi: 'relever', v: -1, tour: 1 })]],
    ['inspiration', 'Inspiration', 'avancee', 1, ['encouragement'], 'Vous avez vu ça ?', [E('elimination', { stressAllies: -6, rayon: 3 }, { tour: 1 })]],
    ['instructeur', 'Instructeur', 'avancee', 1, [], 'Pose ce lance-roquettes. Lentement.', [S('xpRecrues', 30)]],
    ['ordre', 'Ordre tactique', 'experte', 2, [], 'Toi. Là. Maintenant.', { cout: 1, cible: 'allié', portee: 5, tour: 1, faire: { pa: 1, elan: 1 } }],
    ['medecinCombat', 'Médecin de combat', 'experte', 1, ['secours'], 'Opère à genoux, dans la boue.', { cout: 1, cible: 'allié', portee: 1, mission: 2, faire: { soin: 2, stress: -10 } }],
    ['treuil', 'Grappin de secours', 'experte', 1, ['stabiliser'], 'Ça tire un peu.', { cout: 1, cible: 'à terre', portee: 4, vue: true, mission: 2, faire: { ramener: true } }],
    ['egide', 'Présence rassurante', 'experte', 1, ['encouragement'], 'Rien que d’être à côté, ça va mieux.', [R('auraStress')]],
    ['ralliement', 'Ralliement', 'elite', 1, ['inspiration'], 'Avec moi !', { cout: 1, cible: 'soi', mission: 1, faire: { stress: -20, stressAllies: -20, elanAllies: 1, rayon: 99 } }],
    ['chef', 'Chef d’orchestre', 'ultime', 2, ['ordre'], 'Tout le monde joue. En même temps.', { cout: 1, cible: 'soi', mission: 1, faire: { paAllies: 1, rayon: 2 } }]
  ]);
  ajouter('technologie', [
    ['technicien', 'Technicien', 'basique', 1, [], 'As-tu essayé d’éteindre et de rallumer ?', [R('cout', { quoi: 'interagir', v: -1 })]],
    ['caissePliante', 'Caisse pliante', 'basique', 1, [], 'Montage en quatre secondes. Il manque une vis.', { cout: 1, cible: 'case', portee: 1, mission: 2, faire: { caisse: true } }],
    ['optimisation', 'Optimisation cybernétique', 'avancee', 1, [], 'Débranche ce qui ne sert à rien. Le bip, surtout.', [S('capacite', 3)]],
    ['rustine', 'Réparation d’urgence', 'avancee', 1, ['technicien'], 'Du ruban, encore du ruban.', { cout: 1, cible: 'allié', portee: 1, soi: true, mission: 2, faire: { armure: 1 } }],
    ['brouillage', 'Brouillage', 'experte', 1, ['technicien'], 'Bzzzt.', { cout: 1, cible: 'ennemi', portee: 6, mission: 2, faire: { brouille: true } }],
    ['petard', 'Drone pétard', 'elite', 2, ['brouillage'], 'Six hélices et une très mauvaise idée.', { cout: 1, cible: 'ennemi', portee: 5, mission: 1, faire: { degats: 1 } }],
    ['surcharge', 'Surcharge', 'ultime', 2, ['optimisation'], 'Le voyant rouge, c’est normal.', { cout: 0, cible: 'soi', mission: 1, faire: { pa: 2, stress: 30 } }]
  ]);
  ajouter('discretion', [
    ['observation', 'Observation', 'basique', 1, [], 'Lit les rapports. Même les annexes.', [R('renseignement')]],
    ['marquage', 'Marquage', 'basique', 1, [], 'Celui-là. Oui, lui.', { cout: 1, cible: 'ennemi', portee: 6, vue: true, tour: 1, faire: { etat: 'marque', tours: 2 } }],
    ['embuscade', 'Embuscade', 'avancee', 1, [], 'Surprise.', [S('degats', 1, { si: 'reaction', tour: 1 })]],
    ['effacement', 'Déplacement discret', 'avancee', 1, [], 'Personne ne le vise en premier.', [R('discret')]],
    ['ecran', 'Écran de fumée', 'experte', 1, ['effacement'], 'Et… disparu.', { cout: 1, cible: 'soi', mission: 1, faire: { fumee: true } }],
    ['surprise', 'Approche silencieuse', 'experte', 1, ['effacement'], 'Il regardait ailleurs.', [S('degats', 1, { si: 'cibleDistraite', tour: 1 })]],
    ['evaporation', 'Évaporation', 'ultime', 2, ['ecran'], 'On n’est même plus sûr qu’il existe.', [E('elimination', { etat: 'forteresse', tours: 1, elan: 1 }, { tour: 1 })]]
  ]);
  return A;
})();
