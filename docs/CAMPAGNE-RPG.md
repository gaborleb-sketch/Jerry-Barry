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

137 traits (128 naturels, 9 acquis en jouant), 62 aptitudes dans 6 familles (20 actives, 42 passives), 34 implants sur 8 emplacements, 14 modifications et 7 objets uniques, 20 types d'ennemis (dont 4 élites et 3 figures), 8 activités, 10 événements, 17 titres, 9 réactions de craquage.

Les descriptions affichées sont produites à partir des effets eux-mêmes : un texte ne peut pas promettre autre chose que ce que fait le moteur.

## Ajouter un trait

Une ligne dans `contenu/traits.js`, avec des effets déjà connus de `effets.js`. Le validateur (test « contenu ») refuse un identifiant en double, une référence inconnue ou un effet invalide.

## Règles à connaître

- **Actions personnelles** : utilisées avant les deux actions de l'équipe, par leur porteur seulement. Au plus 2 gagnées par tour et par agent.
- **Mise à terre** : 2 tours alliés complets pour relever, depuis une case voisine non diagonale. Relevé à 1 PV. Un secours par mission ; la deuxième chute est mortelle.
- **Fin de mission** : victoire sur une zone tenue, les agents à terre sont récupérés. Évacuation ou défaite, un agent resté au sol est perdu.
- **Stress** : le craquage est annoncé un tour avant et la réaction dépend des traits, sans hasard.
- **Bilan** : appliqué une seule fois (`mission.comptee`), même après rechargement.

## Ce qui n'existe pas

- Mentorat, rivalités, dette de vie : seule l'amitié existe.
- Discrétion au sens « ennemi qui ne t'a pas vu » : les traits discrets évitent des tirs de surveillance.
- Mutilations, cartes procédurales, carte du monde, boss persistants, recherche.
- Choix case par case des positions de départ dans le laboratoire, escouades enregistrées.

## Tests

`node tests/rpg.mjs` (parties : `contenu`, `combat`, `campagne`, `longues`), lancé par `npm test` et par GitHub.
