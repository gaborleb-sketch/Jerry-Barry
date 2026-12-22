# Campagne « Guerre secrète », phase 2 RPG

22 décembre 2026. Branche `claude/guerre-secrete-rpg`, posée sur la phase 1 (`claude/guerre-secrete`). **En test : ne pas publier sans l'accord de Gabin.**

L'escarmouche, le multijoueur et le mode spectateur n'utilisent rien de tout ça : le moteur RPG ne s'allume que si `s.mission.rpg` existe.

## Où est quoi

| Fichier (`site/campagne/`) | Rôle |
| --- | --- |
| `config.js` | Toutes les valeurs d'équilibrage, 18 interrupteurs, 4 préréglages |
| `contenu/*.js` | Traits, aptitudes, implants, modifications, identités, ennemis, événements : des données, pas de code |
| `effets.js` | Vocabulaire des effets : conditions, limites, textes, validateur du catalogue |
| `rpg.js` | Combat : actions personnelles, dégâts, mise à terre, secours, stress, craquages, aptitudes actives |
| `agents.js` | Identité, tirage, caractéristiques expliquées, niveaux, traits acquis, titres |
| `missions.js` | Cinq cartes, huit types de missions, objectifs secondaires |
| `campagne.js` | Argent, recrutement, soins, relations, calendrier, bilan, sauvegardes et conversion |
| `ia.js` | Adversaire de campagne (déterministe) |
| `archetypes.js` | Treize exemples d'agents, campagne de démonstration, simulateur de recrues |
| `visages.js`, `combat.js`, `interface.js`, `salles.js`, `laboratoire.js` | Affichage |

## Contenu

137 traits (128 naturels, 9 acquis en jouant), 62 aptitudes dans 6 familles (20 actives, 42 passives), 34 implants sur 8 emplacements, 14 modifications et 7 objets uniques, 20 types d'ennemis (dont 4 élites et 3 figures), 8 activités, 13 événements (dont 3 liés aux relations), 6 sortes de liens entre agents, 17 titres, 9 réactions de craquage.

Les descriptions affichées sont produites à partir des effets eux-mêmes : un texte ne peut pas promettre autre chose que ce que fait le moteur.

## Ajouter un trait

Une ligne dans `contenu/traits.js`, avec des effets déjà connus de `effets.js`. Le validateur (test « contenu ») refuse un identifiant en double, une référence inconnue ou un effet invalide.

## Règles à connaître

- **Actions personnelles** : utilisées avant les deux actions de l'équipe, par leur porteur seulement. Au plus 2 gagnées par tour et par agent.
- **Mise à terre** : 2 tours alliés complets pour relever, depuis une case voisine non diagonale. Relevé à 1 PV. Un secours par mission ; la deuxième chute est mortelle.
- **Fin de mission** : victoire sur une zone tenue, les agents à terre sont récupérés. Évacuation ou défaite, un agent resté au sol est perdu.
- **Stress** : le craquage est annoncé un tour avant et la réaction dépend des traits, sans hasard.
- **Bilan** : appliqué une seule fois (`mission.comptee`), même après rechargement.

## Relations

Aucun lien n'est tiré au sort : tous naissent de ce qui s'est passé en mission (`Campagne.conclure` → `nouerLiens`). Textes dans `contenu/relations.js`, valeurs dans `config.js` (groupe « relations »), interrupteur « Relations entre agents ».

| Lien | Origine | Effet |
| --- | --- | --- |
| Ami | 5 points (mission +1, réussie +2, sauvetage +3, soirées) | −25 % de stress côte à côte, mais plus touché s'il est blessé |
| Frère d'armes | dette remboursée, ou 2 missions dures entre amis | s'il tombe, l'autre gagne 1 action personnelle (1 par mission) |
| Rival | seuls en tête des éliminations, à une près | quand l'un élimine, l'autre gagne +1 case ce tour ; +10 % de stress côte à côte |
| Mentor et élève | 2 missions ensemble, 4 niveaux d'écart | +20 % d'XP pour l'élève ; à la mort du mentor, 50 XP d'héritage |
| Dette de vie | avoir été relevé | relever son sauveur est gratuit ; s'il meurt avant, +15 de stress |
| Protecteur | avoir relevé 2 fois le même agent | il le relève à 2 PV |

Aucun lien ne force une équipe ni ne fait refuser une mission. Fréquence mesurée sur 24 campagnes de 14 missions jouées par l'ordinateur : 41 amitiés, 18 rivalités, 13 dettes de vie, mais 1 seul duo de frères d'armes, 1 seul mentor et aucun protecteur, car l'ordinateur perd beaucoup d'agents. À vérifier avec de vrais joueurs.

Les parties commencées avant cette version gagnent un champ `attaches` vide ; leurs amitiés sont conservées.

## Ce qui n'existe pas

- Discrétion au sens « ennemi qui ne t'a pas vu » : les traits discrets évitent des tirs de surveillance.
- Mutilations, cartes procédurales, carte du monde, boss persistants, recherche.
- Choix case par case des positions de départ dans le laboratoire, escouades enregistrées.

## Tests

`node tests/rpg.mjs` (parties : `contenu`, `combat`, `campagne`, `longues`), lancé par `npm test` et par GitHub.
