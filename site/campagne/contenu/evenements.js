// CONTENU — activités et événements du quartier général. Toutes les conséquences sont annoncées avant le choix.
// activité : cout par agent et par semaine, stress, xp, lien (points de relation entre participants)
const ACTIVITES = {
  repos: { nom: 'Repos', cout: 0, detail: 'Un lit de camp, une couverture qui gratte.' },
  cafe: { nom: 'Café du sous-sol', cout: 10, stress: -8, lien: 1, detail: 'Tiède, mais on discute.' },
  arcade: { nom: 'Borne d’arcade', cout: 20, stress: -14, detail: 'Un seul jeu, et le bouton B colle.' },
  sport: { nom: 'Gymnase', cout: 25, stress: -8, xp: 10, detail: 'Le punching-ball ressemble au colonel.' },
  consultation: { nom: 'Consultation', cout: 60, stress: -35, detail: 'Le docteur dort parfois, mais ça marche.' },
  meditation: { nom: 'Méditation', cout: 15, stress: -12, detail: 'Dans la chaufferie. Il y fait bon.' },
  soiree: { nom: 'Soirée belote', cout: 30, stress: -15, lien: 2, detail: 'Finit toujours en dispute, puis en chanson.' },
  entrainement: { nom: 'Entraînement', cout: 60, stress: 5, xp: 45, repos: false, detail: 'Parcours d’obstacles dans le parking. Ne repose pas.' }
};
// choix : { nom, faire } ; faire : { argent, stress, xp, lien, objet, rivaux (points de lien entre rivaux), xpEleves }
// si : l'événement n'arrive que dans cette situation ('rivaux', 'mentor', 'deuil')
const EVENEMENTS_QG = [
  { id: 'chaudiere', titre: 'La chaudière tousse', texte: 'Elle fait le bruit d’un chien contrarié.', choix: [
    { nom: 'Faire réparer', faire: { argent: -80, stress: -5 } }, { nom: 'Mettre un pull', faire: { stress: 5 } }] },
  { id: 'colis', titre: 'Un colis sans expéditeur', texte: 'Il ne fait pas tic-tac. C’est déjà ça.', choix: [
    { nom: 'L’ouvrir', faire: { objet: 'Trousse de soins', stress: 4 } }, { nom: 'Le vendre fermé', faire: { argent: 60 } }] },
  { id: 'inspection', titre: 'Inspection administrative', texte: 'Un homme en gris demande le formulaire du formulaire.', choix: [
    { nom: 'Lui offrir le déjeuner', faire: { argent: -50 } }, { nom: 'Remplir les 40 pages', faire: { stress: 8, xp: 10 } }] },
  { id: 'chat', titre: 'Un chat s’installe', texte: 'Il a choisi la caisse de munitions.', choix: [
    { nom: 'L’adopter', faire: { argent: -30, stress: -10 } }, { nom: 'Le confier au voisin', faire: { argent: 20 } }] },
  { id: 'loto', titre: 'La cagnotte du loto', texte: 'Ils ont gagné. Pas beaucoup, mais ils ont gagné.', choix: [
    { nom: 'La caisse commune', faire: { argent: 120 } }, { nom: 'Une fête', faire: { stress: -15, lien: 1 } }] },
  { id: 'panne', titre: 'Panne de courant', texte: 'La borne d’arcade a perdu tous les scores.', choix: [
    { nom: 'Raconter des histoires', faire: { lien: 1, stress: 3 } }, { nom: 'Louer un groupe', faire: { argent: -60, stress: -4 } }] },
  { id: 'stage', titre: 'Stage de tir au pigeon', texte: 'Les pigeons sont en plastique. On a vérifié.', choix: [
    { nom: 'Y envoyer tout le monde', faire: { argent: -120, xp: 25 } }, { nom: 'Décliner', faire: {} }] },
  { id: 'surplus', titre: 'Surplus de l’armée', texte: 'Un camion entier. De quoi, exactement ?', choix: [
    { nom: 'Prendre un lot', faire: { argent: -70, objet: 'Explosive' } }, { nom: 'Prendre une caisse', faire: { argent: -10, objet: 'Caisse' } }, { nom: 'Passer', faire: {} }] },
  { id: 'chanson', titre: 'Quelqu’un chante la nuit', texte: 'Juste. C’est encore plus inquiétant.', choix: [
    { nom: 'Chanter avec', faire: { lien: 1, stress: -6 } }, { nom: 'Acheter des bouchons', faire: { argent: -25, stress: -10 } }] },
  { id: 'journaliste', titre: 'Une journaliste au portail', texte: 'Elle enquête sur « un garage très bruyant ».', choix: [
    { nom: 'Payer son silence', faire: { argent: -100, stress: -5 } }, { nom: 'Jouer les garagistes', faire: { argent: 40, stress: 6 } }] },
  { id: 'scores', si: 'rivaux', titre: 'Le tableau des scores', texte: 'Deux agents comptent leurs éliminations à la craie. L’un efface celles de l’autre.', choix: [
    { nom: 'Leur offrir un verre', faire: { argent: -40, rivaux: 2 } }, { nom: 'Fournir plus de craie', faire: { xp: 10, stress: 4 } }] },
  { id: 'cahier', si: 'mentor', titre: 'Le cahier de l’élève', texte: 'Trente pages. La moitié dit : « ne pas mourir ».', choix: [
    { nom: 'Acheter un deuxième cahier', faire: { argent: -30, xpEleves: 40 } }, { nom: 'Le lire à voix haute', faire: { stress: -5 } }] },
  { id: 'chaise', si: 'deuil', titre: 'La chaise vide', texte: 'Personne ne s’assied à cette place depuis la mission.', choix: [
    { nom: 'Se taire ensemble', faire: { lien: 1, stress: -6 } }, { nom: 'Reprendre l’entraînement', faire: { xp: 15, stress: 6 } }] }
];
