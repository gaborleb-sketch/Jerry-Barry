// CONTENU — traits. Un trait = un nom, un mot d'ambiance et des effets. Le texte exact montré au joueur est écrit à
// partir des effets (Effets.decrire), il ne peut donc pas mentir. Vocabulaire des effets : campagne/effets.js.
//   S(stat, valeur, précisions)   modifie une caractéristique
//   E(événement, conséquences, précisions)   se déclenche
//   R(règle, précisions)   change une règle du combat
// précisions : si (condition ou liste), armes, genre ('couteau'), tour: n ou mission: n (nombre d'utilisations)
const S = (stat, v, o = {}) => ({ stat, v, ...o }),
  E = (quand, faire, o = {}) => ({ quand, faire, ...o }),
  R = (regle, o = {}) => ({ regle, ...o });
const LOURDES = ['AWP', 'Roquettes', 'Minigun'];
const TRAITS = (() => {
  const T = {};
  // famille, polarité, rareté minimale, [id, nom, mot, effets, incompatibles]
  const ajouter = (famille, pol, liste) => {
    for (const [id, nom, rarete, mot, effets, incompatibles = []] of liste) T[id] = { id, nom, famille, pol, rarete, mot, effets, incompatibles };
  };
  ajouter('Mobilité', '+', [
    ['demarrage', 'Démarrage explosif', 'commun', 'Déjà parti quand on dit « prêt ».', [S('mobilite', 1, { si: 'tour1' })], ['lent']],
    ['sprinteur', 'Sprinteur', 'commun', 'Vice-champion départemental du cent mètres en rangers.', [S('mobilite', 2, { si: 'premierDep' })], ['lent']],
    ['souffle', 'Second souffle', 'commun', 'Court mieux avec un trou dedans.', [S('mobilite', 1, { si: 'pv1' })]],
    ['insaisissable', 'Insaisissable', 'rare', 'Les sentinelles visent toujours l’endroit où il était.', [R('esquive', { mission: 1 })]],
    ['eclaireur', 'Éclaireur', 'commun', 'Compte les ennemis avant de partir. Et après.', [R('renseignement')]],
    ['poursuivant', 'Poursuivant', 'commun', 'Un de moins, au suivant.', [E('elimination', { elan: 2 }, { tour: 1 })]],
    ['marathonien', 'Marathonien', 'commun', 'S’échauffe pendant quatre tours.', [S('mobilite', 1, { si: 'tard' })], ['essouffle']],
    ['repliTactique', 'Repli tactique', 'commun', 'Personne ne quitte un lieu aussi vite.', [S('mobilite', 2, { si: 'objectifFait' })]],
    ['leger', 'Poids plume', 'commun', 'L’armure, c’est pour ceux qui se font toucher.', [S('mobilite', 1, { si: 'sansArmure' })], ['gilet']],
    ['piedSur', 'Pied sûr', 'rare', 'Danse entre les barbelés et les mines.', [R('piege')]],
    ['evasion', 'Porteur de civière', 'commun', 'Relève, puis s’en va très vite.', [E('sauvetage', { elan: 3, stress: -5 })]],
    ['pendule', 'Pause syndicale', 'rare', 'Un tour sur deux, il est imbattable. L’autre, il est en pause.', [S('mobilite', 2, { si: 'tourPair' }), S('mobilite', -1, { si: 'tourImpair' })]]
  ]);
  ajouter('Offensive', '+', [
    ['pistolero', 'Pistolero', 'commun', 'Fait tourner son arme. La rattrape souvent.', [S('portee', 1, { armes: ['Pistolet', 'Double'] })]],
    ['ambidextre', 'Ambidextre', 'rare', 'Deux mains gauches, mais les deux tirent.', [S('degats', 1, { armes: ['Double'], mission: 2 })]],
    ['precision', 'Précision naturelle', 'commun', 'Retient sa respiration depuis ce matin.', [S('degats', 1, { si: 'immobile', mission: 1 })]],
    ['finisseur', 'Finisseur', 'rare', 'Finit aussi les assiettes des autres.', [E('elimination', { pa: 1 }, { mission: 1 })]],
    ['duelliste', 'Duelliste', 'commun', 'Son couteau s’appelle Monique.', [S('degats', 1, { genre: 'couteau', mission: 2 })]],
    ['embusque', 'Embusqué', 'commun', 'Peut rester six heures derrière un pot de fleurs.', [S('degats', 1, { si: 'reaction', mission: 1 })], ['mauvaisReflexes']],
    ['grenadier', 'Bras de lanceur', 'commun', 'Trois ans de pétanque de compétition.', [S('lancer', 1)], ['mauvaisLanceur']],
    ['artificier', 'Artificier', 'rare', 'Range ses grenades avec ses clés.', [R('cout', { quoi: 'grenade', v: -1, mission: 1 })]],
    ['pyrotechnicien', 'Pyrotechnicien', 'commun', 'N’a plus de sourcils depuis 2009.', [R('feuPropre')], ['phobieFeu']],
    ['ouvreBoite', 'Ouvre-boîte', 'rare', 'Trouve toujours la jointure du gilet.', [R('percee', { si: 'cibleArmee', mission: 2 })]],
    ['predateur', 'Prédateur', 'rare', 'Aime les gens seuls.', [S('degats', 1, { si: 'cibleIsolee', mission: 1 })]],
    ['opportuniste', 'Opportuniste', 'commun', 'Ce qui traîne est à lui.', [R('cout', { quoi: 'ramassage', v: -1, tour: 1 })], ['maladroit']],
    ['demenageur', 'Déménageur', 'rare', 'A porté un piano sur sept étages. Pour rien.', [S('mobilite', 1, { armes: LOURDES })], ['encombre']],
    ['riposteur', 'Du tac au tac', 'epique', 'A toujours le dernier mot.', [R('riposte', { mission: 1 })]],
    ['chargeur', 'Doigts agiles', 'commun', 'Recharge en pensant à autre chose.', [E('elimination', { recharge: true })]]
  ]);
  ajouter('Défense', '+', [
    ['robuste', 'Robuste', 'commun', 'Soigne tout au saucisson.', [S('soins', -1)], ['mauvaiseCicatrisation']],
    ['protecteur', 'Protecteur', 'rare', 'Se met devant. Toujours.', [R('protege', { mission: 1 })]],
    ['rempart', 'Dernier rempart', 'rare', 'Quand tout le monde est couché, il se lève.', [E('debutTour', { pa: 1 }, { si: 'seul', mission: 2 })]],
    ['blinde', 'Bien sanglé', 'commun', 'Serre son gilet jusqu’à ne plus respirer.', [R('blindage', { si: 'avecArmure', mission: 1 })]],
    ['survivant', 'Survivant', 'commun', 'Refuse de mourir par principe.', [S('delai', 1)], ['fragile']],
    ['reflexes', 'Réflexes de blessé', 'commun', 'La douleur l’éveille.', [R('esquive', { si: 'blesse', mission: 1 })]],
    ['teteFroide', 'Tête froide', 'commun', 'Porte des lunettes de soleil la nuit.', [R('flash', { mission: 1 })], ['desoriente']],
    ['ignifuge', 'Ignifugé', 'rare', 'Ancien pompier. Ou ancien incendiaire, le dossier est flou.', [R('feu', { mission: 2 })], ['phobieFeu']],
    ['sentinelle', 'Sentinelle', 'epique', 'Ses yeux ne regardent pas dans la même direction.', [R('angle')], ['mauvaisReflexes']],
    ['instinctDefensif', 'Instinct défensif', 'commun', 'Se bat mieux quand c’est perdu.', [R('blindage', { si: 'inferiorite', mission: 1 })]],
    ['instinctSurvie', 'Instinct de survie', 'epique', 'Il y avait une médaille dans sa poche. Pile là.', [R('survie', { mission: 1 })]],
    ['peauDure', 'Peau dure', 'rare', 'Les explosions le décoiffent.', [R('souffle')]],
    ['grandeGueule', 'Grande gueule', 'commun', 'L’ennemi le vise d’abord. C’est voulu.', [R('provocation'), R('blindage', { mission: 1 })], ['discret']],
    ['discret', 'Oubliable', 'commun', 'Même ses collègues oublient qu’il est là.', [R('discret')], ['grandeGueule']]
  ]);
  ajouter('Soutien', '+', [
    ['secouriste', 'Secouriste', 'commun', 'A son brevet. Il en parle beaucoup.', [R('cout', { quoi: 'relever', v: -1, mission: 1 })]],
    ['medecin', 'Médecin naturel', 'rare', 'Vétérinaire, en vrai.', [R('soinBonus', { mission: 2 })]],
    ['charismatique', 'Charismatique', 'rare', 'Une voix de radio de nuit.', [E('debutTour', { stressAllies: -2, rayon: 2 })]],
    ['mentor', 'Mentor', 'rare', 'Commence toutes ses phrases par « de mon temps ».', [S('xpRecrues', 20)]],
    ['rassembleur', 'Rassembleur', 'commun', 'Mieux à plusieurs.', [E('debutTour', { stress: -4 }, { si: 'entoure' })], ['solitaire', 'loup']],
    ['optimiste', 'Optimiste', 'commun', 'Le verre est plein. De quoi, on verra.', [E('objectif', { stressAllies: -8, rayon: 99 })], ['pessimiste']],
    ['camarade', 'Camarade exemplaire', 'commun', 'Rend toujours les stylos.', [E('sauvetage', { stressAllies: -10, rayon: 99 })]],
    ['bricoleur', 'Doigts de fée', 'commun', 'Ouvre les serrures avec un trombone.', [R('cout', { quoi: 'interagir', v: -1, mission: 1 })], ['hesitant']],
    ['genereux', 'Généreux', 'commun', 'Donne tout, surtout ce qui explose.', [R('cout', { quoi: 'don', v: -1, tour: 1 })]],
    ['inspirant', 'Inspirant', 'commun', 'On le suit, ne serait-ce que par curiosité.', [E('elimination', { stressAllies: -6, rayon: 3 }, { mission: 2 })]],
    ['sangFroid', 'Sang-froid', 'commun', 'Pouls au repos : douze.', [S('stressGain', -20)], ['stresse', 'nerveux']]
  ]);
  ajouter('Gestion', '+', [
    ['surdoue', 'Surdoué', 'rare', 'A lu le manuel. Le premier dans l’histoire.', [S('xp', 20)], ['lentApprendre']],
    ['cybercompatible', 'Cybercompatible', 'rare', 'Capte la radio avec ses plombages.', [S('capacite', 3)], ['cyberincompatible', 'vieilleEcole']],
    ['cicatrisation', 'Bonne cicatrisation', 'commun', 'Sauf la jambe. Mais la jambe, c’est personnel.', [S('soinsGraves', -1)], ['mauvaiseCicatrisation']],
    ['mecanicien', 'Mécanicien', 'commun', 'Répare tout avec du ruban adhésif.', [S('reparation', -30)]],
    ['negociateur', 'Négociateur', 'rare', 'Son cousin connaît quelqu’un.', [S('achat', -5)]],
    ['autodidacte', 'Autodidacte', 'commun', 'S’entraîne dans le couloir.', [S('xpReserve', 20)]],
    ['adaptable', 'Adaptable', 'commun', 'Apprend vite, au début.', [S('xp', 40, { si: 'debutant' })], ['lentApprendre']],
    ['volontaire', 'Moral d’acier', 'commun', 'Se remet de tout avec une sieste.', [S('stressRepos', 50)], ['insomniaque']],
    ['econome', 'Économe', 'commun', 'Réutilise ses pansements.', [S('coutSoin', -50)], ['depensier']],
    ['ancien', 'Ancien du métier', 'epique', 'Il était déjà là quand la base était un garage.', [S('xpInitiale', 350)]],
    ['sommeil', 'Sommeil réparateur', 'commun', 'Dort dans le camion.', [S('stressMission', -6)], ['insomniaque']],
    ['prodige', 'Prodige', 'epique', 'Sait déjà. Agaçant.', [S('palier', -2)]],
    ['chouchou', 'Chouchou du colonel', 'rare', 'Le colonel signe ses notes de frais sans lire.', [S('prime', 40)]]
  ]);
  ajouter('Combat', '-', [
    ['lent', 'Lent au démarrage', 'commun', 'Il faut lui expliquer deux fois.', [S('mobilite', -1, { si: 'tour1' })]],
    ['maladroit', 'Maladroit', 'commun', 'Fait tomber ce qu’il ramasse.', [R('cout', { quoi: 'ramassage', v: 1, mission: 1 })]],
    ['encombre', 'Bras en mousse', 'commun', 'Le minigun, c’est lourd.', [S('mobilite', -1, { armes: LOURDES })]],
    ['mauvaisReflexes', 'Mauvais réflexes', 'commun', 'Dit « présent » trente secondes après l’appel.', [R('sansSurveillance', { si: 'tour1' })]],
    ['visionTunnel', 'Vision tunnel', 'commun', 'Blessé, il ne voit plus que ses chaussures.', [S('portee', -1, { si: 'blesse' })]],
    ['desoriente', 'Désorienté', 'commun', 'Se perd dans un couloir droit.', [R('flashLong')]],
    ['fragile', 'Fragile', 'commun', 'Appelle sa mère en tombant.', [S('delai', -1)]],
    ['essouffle', 'Peu endurant', 'commun', 'Au cinquième tour, il négocie une pause.', [S('mobilite', -1, { si: 'tard' })]],
    ['mauvaisLanceur', 'Mauvais lanceur', 'commun', 'Ne joue jamais aux fléchettes en intérieur.', [S('lancer', -1)]],
    ['dependantMateriel', 'Dépendant du matériel', 'commun', 'Un simple pistolet ? Sérieusement ?', [E('debutMission', { stress: 12 }, { armes: ['Pistolet'] })]],
    ['hesitant', 'Hésitant', 'commun', 'Le fil rouge ou le fil bleu ?', [R('cout', { quoi: 'interagir', v: 1 })]],
    ['douillet', 'Douillet', 'commun', 'Un pansement pour une écharde.', [E('blessure', { stress: 10 })]],
    ['tremblant', 'Tremblant', 'commun', 'Ne lui donnez rien à dégoupiller sous pression.', [R('cout', { quoi: 'grenade', v: 1, si: 'stress50' })]],
    ['gilet', 'Allergique au gilet', 'commun', 'Ça gratte.', [S('mobilite', -1, { si: 'avecArmure' })]]
  ]);
  ajouter('Caractère', '-', [
    ['stresse', 'Stressé', 'commun', 'A déjà regardé sous le lit deux fois.', [S('stressGain', 25)]],
    ['lache', 'Lâche', 'commun', 'Courageux, mais de loin.', [R('craquage', { type: 'repli' })], ['impulsif', 'teteBrulee', 'volonte']],
    ['impulsif', 'Impulsif', 'commun', 'Tire d’abord. Ne pose jamais la question.', [R('craquage', { type: 'attaque' })], ['lache', 'peureux', 'volonte']],
    ['teteBrulee', 'Tête brûlée', 'commun', '« J’y vais ! » — il y va.', [R('craquage', { type: 'avance' })], ['lache', 'peureux', 'volonte']],
    ['peureux', 'Peureux', 'commun', 'N’aime pas le noir, ni le jour.', [E('debutTour', { stress: 4 }, { si: 'isole' }), R('craquage', { type: 'cachette' })], ['loup', 'solitaire', 'volonte']],
    ['hematophobe', 'Hématophobe', 'commun', 'Tourne de l’œil devant une betterave.', [E('allieBlesse', { stress: 7 })]],
    ['phobieFeu', 'Phobie du feu', 'commun', 'Mange froid.', [E('debutTour', { stress: 9 }, { si: 'presFeu' })]],
    ['claustrophobe', 'Claustrophobe', 'commun', 'A refusé l’ascenseur de la base.', [E('debutTour', { stress: 4 }, { si: 'confine' })]],
    ['pessimiste', 'Pessimiste', 'commun', '« On va tous mourir. » Il a parfois raison.', [E('debutTour', { stress: 4 }, { si: 'inferiorite' })]],
    ['dependant', 'Dépendant', 'commun', 'Ne va nulle part sans les autres.', [E('allieATerre', { stress: 12 })], ['loup', 'solitaire']],
    ['solitaire', 'Solitaire', 'commun', 'Mange seul, par choix.', [E('debutTour', { stress: 3 }, { si: 'entoure' }), R('craquage', { type: 'isolement' })], ['volonte']],
    ['rancunier', 'Mauvais perdant', 'commun', 'Renverse encore le plateau de dames.', [S('stressDefaite', 15)]],
    ['nerveux', 'Paniqueur', 'commun', 'Sursaute quand on dit son nom.', [S('seuil', -20)], ['volonte']],
    ['superstitieux', 'Superstitieux', 'commun', 'Le tour 4 porte malheur. Tout le monde le sait.', [E('debutTour', { stress: 18 }, { si: 'tour4' })]]
  ]);
  ajouter('Gestion', '-', [
    ['lentApprendre', 'Apprentissage lent', 'commun', 'Cherche encore la page 2.', [S('xp', -20)]],
    ['cyberincompatible', 'Cyberincompatible', 'commun', 'Fait planter les distributeurs.', [S('capacite', -4)], ['cybermaniaque', 'machine']],
    ['mauvaiseCicatrisation', 'Mauvaise cicatrisation', 'commun', 'Se gratte.', [S('soins', 1)]],
    ['allergieImplant', 'Allergique au titane', 'commun', 'Il faut tout commander en or.', [S('coutImplant', 30)], ['cybermaniaque']],
    ['depensier', 'Dépensier', 'commun', 'A une note au bar. Longue.', [S('frais', 20)]],
    ['casanier', 'Casanier', 'commun', 'Deux missions de suite, c’est du harcèlement.', [S('stressSuite', 10)]],
    ['insomniaque', 'Insomniaque', 'commun', 'Compte les moutons. Les interroge.', [S('stressRepos', -50)]]
  ]);
  ajouter('Double tranchant', '±', [
    ['berserker', 'Berserker', 'rare', 'S’ennuie vite, et ça se voit.', [E('elimination', { pa: 1 }, { mission: 2 }), E('finTour', { stress: 5 }, { si: 'sansAttaque' })]],
    ['cybermaniaque', 'Cybermaniaque', 'rare', 'Garderait bien une oreille, à la rigueur.', [S('capacite', 5), S('coutImplant', 25)], ['cyberincompatible', 'vieilleEcole']],
    ['loup', 'Loup solitaire', 'rare', 'Travaille seul. Le dit à tout le monde.', [S('degats', 1, { si: 'isole', mission: 2 }), R('ermite')], ['rassembleur', 'gardeCorps']],
    ['gardeCorps', 'Garde du corps', 'epique', 'À son poste, ou perdu.', [R('protege', { tour: 1 }), S('mobilite', -1, { si: 'isole' })], ['loup']],
    ['verreCanon', 'Verre canon', 'epique', 'Tape très fort. Une pichenette l’arrête.', [S('degats', 1, { mission: 3 }), S('pv', -1)]],
    ['accro', 'Accro à l’adrénaline', 'rare', 'Vit bien, dort mal.', [S('mobilite', 1, { si: 'stress50' }), S('portee', 1, { si: 'stress50' }), S('stressRepos', -50)]],
    ['perfectionniste', 'Perfectionniste', 'commun', 'Recompte les douilles.', [E('objectif', { stress: -20 }), E('blessure', { stress: 8 })]],
    ['vieilleEcole', 'Vieille école', 'rare', 'Un canon, une crosse, et basta.', [S('portee', 1, { armes: ['Pistolet', 'Pompe', 'Assaut'] }), S('capacite', -6)], ['cybermaniaque', 'cybercompatible', 'machine']],
    ['collectionneur', 'Collectionneur', 'commun', 'Son casier ne ferme plus.', [R('cout', { quoi: 'ramassage', v: -1, tour: 1 }), S('stressDefaite', 12)], ['maladroit', 'opportuniste']],
    ['prudent', 'Prudent', 'commun', 'Met un casque pour ouvrir le courrier.', [S('stressGain', -25), S('mobilite', -1, { si: 'tour1' })], ['demarrage', 'sprinteur']],
    ['mereP', 'Mère poule', 'rare', 'A cousu les noms dans les gilets.', [R('cout', { quoi: 'relever', v: -1 }), E('allieBlesse', { stress: 8 })]],
    ['genieFragile', 'Génie fragile', 'epique', 'Cerveau de compétition, santé de brocante.', [S('xp', 40), S('soins', 1)], ['lentApprendre', 'robuste']],
    ['vengeur', 'Vengeur', 'rare', 'Tient une petite liste.', [S('degats', 1, { si: 'cibleCoupable', mission: 2 }), E('allieATerre', { stress: 10 })]],
    ['irrealiste', 'Optimiste irréaliste', 'commun', '« Ça va bien se passer. »', [E('debutMission', { stress: -20 }), S('stressGain', 30, { si: 'blesse' })], ['pessimiste']],
    ['kamikaze', 'Kamikaze', 'epique', 'Plus il en reste peu, plus il donne.', [S('degats', 1, { si: 'pv1', tour: 1 }), S('stressGain', 20)], ['verreCanon']]
  ]);
  ajouter('Signature', '+', [
    ['revenant', 'Revenant', 'legendaire', 'Déclaré mort trois fois. L’administration a renoncé.', [R('revenant'), S('delai', 1)], ['fragile']],
    ['genieMilitaire', 'Génie militaire', 'legendaire', 'Gagne aux échecs contre lui-même.', [S('pointsBonus', 1)]],
    ['commandant', 'Commandant né', 'legendaire', 'Quand il parle, même les murs se redressent.', [E('debutTour', { stressAllies: -4, rayon: 99 }), S('xpRecrues', 15)]],
    ['fantome', 'Fantôme', 'legendaire', 'Les caméras filment un courant d’air.', [R('esquive', { si: 'premierDep' }), R('discret')], ['grandeGueule']],
    ['infatigable', 'Infatigable', 'legendaire', 'N’a jamais été vu assis.', [S('mobilite', 1), S('stressMission', -10)], ['essouffle', 'casanier']],
    ['adrenaline', 'Adrénaline pure', 'legendaire', 'Le toucher est une très mauvaise idée.', [E('blessure', { pa: 1, elan: 1 }, { mission: 2 })]],
    ['dernierHomme', 'Le dernier homme', 'legendaire', 'Les films parlent de lui. Mal.', [E('debutTour', { pa: 1 }, { si: 'seul' }), S('portee', 1, { si: 'seul' })]],
    ['miracle', 'Médecin miracle', 'legendaire', 'A ranimé un congélateur.', [R('cout', { quoi: 'relever', v: -1 }), R('releveMieux')]],
    ['doubleCerveau', 'Double cerveau', 'legendaire', 'Ils ne sont pas toujours d’accord.', [S('actives', 1), S('xp', 15)], ['lentApprendre']],
    ['volonte', 'Volonté de fer', 'legendaire', 'A fait pleurer un sergent instructeur.', [R('inebranlable')], ['lache', 'impulsif', 'teteBrulee', 'peureux', 'nerveux', 'solitaire']]
  ]);
  ajouter('Signature', '±', [
    ['machine', 'Machine de guerre', 'legendaire', 'Il reste un peu d’humain. Vers le coude.', [S('capacite', 8), S('stressGain', 15)], ['cyberincompatible', 'vieilleEcole']],
    ['moustache', 'La Moustache', 'legendaire', 'Une moustache pareille, ça oblige.', [R('provocation'), R('survie', { mission: 1 }), E('elimination', { stressAllies: -8, rayon: 99 }, { mission: 2 })], ['discret', 'fantome']],
    ['kleptomane', 'Kleptomane de génie', 'legendaire', 'Il avait déjà votre montre.', [E('ramassage', { pa: 1, stress: -5 }, { tour: 1 }), S('frais', 10)], ['maladroit']]
  ]);
  // Traits acquis : jamais à la naissance, seulement après des événements réels (campagne/agents.js, ACQUIS).
  ajouter('Acquis', '+', [
    ['rescape', 'Rescapé', 'acquis', 'Revenu deux fois du sol.', [S('delai', 1), S('stressGain', -10)]],
    ['endurci', 'Vétéran endurci', 'acquis', 'Dix missions. Plus rien ne le surprend.', [S('stressGain', -15)]],
    ['heros', 'Héros de guerre', 'acquis', 'A relevé trois camarades sous le feu.', [E('sauvetage', { stressAllies: -10, rayon: 99 }), R('craquage', { type: 'heroique' })]],
    ['inebranlableAcquis', 'Inébranlable', 'acquis', 'A craqué, puis il est revenu.', [S('seuil', 20)]],
    ['confiance', 'Confiance retrouvée', 'acquis', 'Trois victoires de suite, ça aide.', [E('debutMission', { stress: -10 })]]
  ]);
  ajouter('Acquis', '-', [
    ['traumatise', 'Traumatisé', 'acquis', 'A vu tomber deux des siens.', [S('stressGain', 20)]],
    ['peurFeu', 'Peur du feu', 'acquis', 'Le feu l’a mordu deux fois.', [E('debutTour', { stress: 8 }, { si: 'presFeu' })]]
  ]);
  ajouter('Acquis', '±', [
    ['mefiant', 'Méfiant', 'acquis', 'Trois échecs, et il regarde partout.', [R('blindage', { mission: 1 }), S('stressRepos', -25)]],
    ['obsession', 'Plus jamais ça', 'acquis', 'A perdu quelqu’un qu’il aimait bien.', [R('cout', { quoi: 'relever', v: -1 }), E('allieATerre', { stress: 10 })]]
  ]);
  // l'incompatibilité vaut dans les deux sens
  for (const a of Object.values(T)) for (const b of a.incompatibles) if (T[b] && !T[b].incompatibles.includes(a.id)) T[b].incompatibles.push(a.id);
  return T;
})();
