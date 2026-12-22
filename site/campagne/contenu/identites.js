// CONTENU — noms, surnoms, visages, épitaphes.
const PRENOMS = `Marcel Kevin Gérard Robert Jean-Michel Bernard Roger Arthur Maurice Francis Alphonse Patrick Raymond Lucien Fernand
René Gilbert Hubert Norbert Philibert Thierry Didier Serge Alain Christian Jean-Claude Jean-Pierre Jean-Luc Marc-Antoine Yves Yvon
Bruno Franck Steve Jordan Dylan Kylian Enzo Léo Hugo Lucas Théo Gaspard Barnabé Anatole Achille Hector Ulysse Gustave Edmond Ernest
Eugène Félix Firmin Gaston Honoré Isidore Jules Justin Léon Léopold Lionel Ludovic Mathurin Octave Oscar Prosper Raoul Régis Rodolphe
Sylvain Théophile Urbain Victor Wilfried Xavier Zéphyr Dominique Camille Claude Sacha Maxence Boris Igor Ahmed Karim Mehdi Samir
Moussa Ibrahim Diego Paco Manuel Luigi Marco Giovanni Otto Klaus Sven Olaf Piotr Yannick Loïc Gwendal Erwan Corentin Aymeric`.split(/\s+/);
const NOMS = `Dupont Boulon Piston Dubois Dufusil Brique Boulard Moreau Canon Marteau Leblanc Bouchon Tournevis Lebrun Leroux Grandjean
Petitjean Lagâchette Ducouteau Poirier Pruneau Cornichon Saucisson Camembert Rillette Ragoût Tartine Moutarde Chaudron Casserole
Fourchette Tabouret Placard Radiateur Clou Rivet Écrou Boudin Pignon Courroie Carburo Durand Martin Bernardin Lefèvre Garnier Rousseau Fontaine
Chevalier Mercier Guérin Boyer Lambert Bonnet Faucher Picard Renard Loiseau Lelièvre Corbeau Poulain Taupin Goujon Brochet Merlan
Delacaisse Duplâtre Dugravier Dubéton Duparpaing Delabarre Desmines Delaguerre Lapaix Latrouille Labravoure Lafleur Latulipe Laviolette
Ladouceur Laterreur Vaillant Couard Hardi Lentille Pochard Bidon Grognard Bougon Ronchon Gravier Mortier Vidange Fusible Disjoncteur
Verrou Cadenas Paillasson Moquette Papillon Tournesol Pissenlit Kowalski Schmidt Rossi Garcia Lopez Nguyen Diallo Benali Traoré`.split(/\s+/);
const SURNOMS = `Moustache|Ghost|Boulon|Bulldozer|Monsieur Propre|Papy|Le Comptable|Le Facteur|Tonton|Biscotte|Pastis|La Fouine|Le Notaire bis|Gros Calibre
|Petit Beurre|Béton|Turbo|Diesel|Le Stagiaire|Chaussette|Le Professeur|Raclette|Zigzag|Le Muet|Radio|Casque|Bretelle|Mistral|Le Boucher|Poussin
|Tic-Tac|Vis Platine|Double Rate|Cratère|Le Curé|Sans-Plomb|Mégaphone|Trottinette|La Taupe|Grand-Huit|Pantoufle|Kebab|Le Grutier|Sardine
|Dernier Métro|Choucroute|Pince-Monseigneur|Courant d’air|Vendredi 13|La Science`.replace(/\n/g, '').split('|');
// Visage : une valeur par calque. Le dessin est dans campagne/visages.js.
const VISAGE = {
  peau: ['#f3d2b3', '#e8b98f', '#c98d5f', '#9c6540', '#6b4229', '#f7e0cc'],
  poil: ['#2b1d14', '#5a3820', '#8c5a2b', '#c8963e', '#d9d4cc', '#8d8d92', '#b5432a', '#17171c'],
  cheveux: ['chauve', 'ras', 'court', 'brosse', 'raie', 'long', 'crete', 'iroquois', 'couronne', 'queue', 'bol', 'boucles', 'banane', 'meche'],
  moustache: ['', '', '', 'fine', 'epaisse', 'guidon', 'crayon', 'morse', 'chevron', 'brosse'],
  barbe: ['', '', '', 'bouc', 'courte', 'longue', 'favoris', 'collier', 'troisJours', 'tresse'],
  sourcils: ['normaux', 'epais', 'fronces', 'hauts', 'mono'],
  yeux: ['points', 'plisses', 'ronds', 'cernes', 'clin'],
  bouche: ['neutre', 'sourire', 'rictus', 'moue', 'serre'],
  lunettes: ['', '', '', '', 'rondes', 'carrees', 'aviateur', 'monocle'],
  marque: ['', '', '', '', 'cicatriceJoue', 'cicatriceOeil', 'pansement', 'grain', 'rougeur', 'dentOr']
};
const EPITAPHES = [
  'Il avait dit « je reviens ». Il exagérait.', 'Son casier contient encore un demi-sandwich.', 'Regretté par tous, surtout par son créancier.',
  'Il détestait les lundis. C’était un lundi.', 'A enfin trouvé un endroit calme.', 'Il voulait voir le terrain de près.',
  'Son dernier rapport comportait onze fautes.', 'Le café aura le même goût. Mais quand même.', 'Mort comme il a vécu : sans lire le plan.',
  'Il manquera à la belote du jeudi.', 'L’administration lui réclame toujours son badge.', 'Brave jusqu’au bout. Le bout était proche.',
  'Ses chaussettes ont été réparties équitablement.', 'On lui avait pourtant dit : à gauche.', 'Une minute de silence. Puis la sirène a sonné.'
];
