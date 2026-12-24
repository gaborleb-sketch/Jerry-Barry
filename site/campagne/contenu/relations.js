// CONTENU — liens entre agents. Chaque lien naît d'un événement réellement joué (Campagne.conclure) ; rien n'est tiré au sort.
// Chaque type se lit du point de vue d'un agent : « l'autre est … ». Valeurs chiffrées : config.js, groupe « relations ».
// ne : comment il apparaît ; effet(k, o) : ce que le moteur applique vraiment, selon les réglages et les systèmes actifs.
const RELATIONS = {
  camarade: { nom: 'Camarade', ne: k => `${k.relations.camarade} points : une mission ensemble en donne ${k.relations.mission}, ${k.relations.mission + k.relations.victoire} si elle réussit ; un sauvetage ${k.relations.sauvetage}, un café ou une belote aussi.`, effet: () => 'Pas encore d’effet : l’amitié approche.' },
  ami: {
    nom: 'Ami', bon: true, ne: k => `${k.relations.amitie} points.`,
    effet: (k, o) => (o.stress ? `Côte à côte (2 cases) : ${Math.abs(k.stress.partenaire)} % de stress en moins. Le voir blessé ou tomber stresse 50 % de plus.` : 'S’il meurt, son ami ne l’oublie pas.')
  },
  frere: {
    nom: 'Frère d’armes', bon: true, ne: k => `Dette de vie remboursée, ou ${k.relations.epreuves} missions dures traversées entre amis (un mort dans l’équipe, ou une victoire « Dangereuse » ou pire).`,
    effet: (k, o) => (o.aTerre ? 'S’il tombe à terre, l’autre gagne 1 action personnelle, 1 fois par mission.' : 'Sans mise à terre, pas d’effet propre.') + (o.stress ? ' Vaut aussi une amitié.' : '')
  },
  rival: {
    nom: 'Rival', bon: false, ne: k => `Seuls en tête des éliminations ${k.relations.rivalite > 1 ? `dans ${k.relations.rivalite} missions` : 'd’une mission'}, avec une d’écart au plus. Niveaux proches, pas encore amis, un seul rival à la fois.`,
    effet: (k, o) => 'Quand l’un élimine un ennemi, l’autre gagne +1 case par déplacement, 1 fois par tour.' + (o.stress ? ` Côte à côte : +${k.relations.tension} % de stress. ` : ' ') + 'Un sauvetage ou des soirées ensemble les réconcilient.'
  },
  mentor: {
    nom: 'Mentor', bon: true, ne: k => `${k.relations.lecons} missions ensemble, avec ${k.relations.ecart} niveaux d’écart ou plus. Un seul élève à la fois.`,
    effet: k => `En mission avec lui : +${k.relations.mentorat} % d’XP. S’il meurt, son élève reçoit ${k.relations.heritage} XP en héritage.`
  },
  eleve: { nom: 'Élève', bon: true, ne: () => 'L’autre côté du mentorat. Prend fin quand l’élève a presque rattrapé son maître.', effet: (k, o) => (o.stress ? `Quand l’élève élimine un ennemi : −${k.relations.fierte} de stress pour le mentor.` : 'Il apprend plus vite en mission avec son mentor.') },
  dette: { nom: 'Lui doit la vie', titre: 'Dette de vie', bon: true, ne: () => 'L’autre l’a relevé en mission.', effet: (k, o) => 'Le relever est gratuit. Ce jour-là, la dette est payée et ils deviennent frères d’armes.' + (o.stress ? ` S’il meurt avant : +${k.relations.regret} de stress.` : '') },
  creancier: { nom: 'Lui a sauvé la vie', bon: true, ne: () => 'L’autre côté de la dette de vie.', effet: () => 'Si l’agent tombe à terre, cet allié le relève gratuitement.' },
  protege: { nom: 'Protégé', bon: true, ne: k => `Relevé ${k.relations.protection} fois par le même agent.`, effet: () => 'Quand il relève son protégé : 2 PV au lieu de 1.' },
  protecteur: { nom: 'Protecteur', bon: true, ne: () => 'L’autre côté de la protection.', effet: () => 'Relevé par lui, l’agent repart avec 2 PV au lieu de 1.' }
};
