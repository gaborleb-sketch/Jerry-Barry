---
title: "Jerry contre Barry — dossier technique"
subtitle: "Moteur V2.2 • Apprentissage PPO • 9 décembre 2026"
lang: fr
---

# Synthèse

Jerry contre Barry est un jeu tactique déterministe en équipe, sur grille, avec économie entre les manches. Le projet cherche à faire émerger des stratégies par autojeu, à repérer les déséquilibres et à revoir les parties avec l’interface du jeu. Le réseau choisit les achats, le placement et les actions. Le moteur arbitre chaque choix. L’aléa vient notamment de la sélection des actions par l’IA.

**Diagnostic.** Sur les 500 derniers BO5 documentés, l’attaque gagne 44,3 % des manches contre 4,2 % au début. Les poses deviennent fréquentes. Pourtant, 85,1 % des manches se terminent au temps et 37,7 % des passages en boutique atteignent la limite. Le réseau a changé de comportement. Sa force contre un adversaire fixe reste à établir.

**Périmètre.** Référence principale : `JerryBarry_V22.py`, moteur intégré annoncé au patch du 8 décembre. Données : `progression(2).csv`, matchs 1 à 9 185, six replays 50, 300, 2 300, 4 000, 6 000 et 8 000, anciens scripts et résultats communiqués. Le match 9 400 a été décrit par le joueur. Son fichier, les poids locaux et la version actuellement déployée sur Vercel restent à vérifier. Les règles ci-dessous décrivent le simulateur V2.2.

# Déroulement du jeu

## Match et conditions de victoire

- Jerry (J) et Barry (B) alignent chacun cinq humains de 2 PV, auxquels peuvent s’ajouter des chiens. Un BO5 se gagne en trois manches, soit trois à cinq manches jouées.
- Jerry attaque aux manches impaires, Barry aux manches paires. Chaque manche enchaîne boutique J puis B, déploiement J puis B, et jeu. La défense commence. Les observations masquent les pièces et finances adverses pendant les préparatifs.
- Chaque équipe dispose de **2 points d’action (PA) par tour**, à répartir entre ses unités ou à consacrer à une seule. Elle peut terminer son tour avant de les épuiser. Les chiens utilisent la réserve commune.
- L’attaque gagne si tous les défenseurs humains sont éliminés. Avant la pose, l’élimination de tous les attaquants humains ou l’expiration de leur temps donne la manche à la défense. Si les deux groupes disparaissent ensemble, le contrôle de la défense éliminée vient en premier.
- La pose exige un humain attaquant porteur de la bombe sur A ou B et 2 PA. L’objet quitte son inventaire. Après la pose, l’élimination des attaquants ne suffit plus. Un défenseur humain doit se trouver sur la case exacte avec un kit et 2 PA, hors du feu. La réussite clôt immédiatement la manche. Si aucun défenseur vivant ne porte de kit et qu’aucun kit n’est au sol, l’attaque gagne. L’expiration du temps de désamorçage donne aussi la victoire à l’attaque.
- Chaque phase dispose de **600 secondes simulées**. Le moteur retire 8 secondes à l’équipe sous pression pour chaque décision facturée en jeu. Les achats, le placement, la poursuite d’une même marche et sa clôture sont exemptés. Le débit intervient après l’action, selon l’état résultant. Le champ de tour de 40 secondes existe dans l’observation. La boucle V2.2 ne le décompte pas comme une troisième horloge autonome.

## Carte et déplacement

Grille fixe de 17 × 17. Les coordonnées internes commencent à 0 en haut à gauche. La colonne 0 correspond à A et la ligne 0 à 1. Les intervalles suivants sont inclusifs.

| Élément | Emplacement affiché |
|---|---|
| Objectifs | A en N4–P6, B en B13–D15 |
| Déploiement attaque | B3–C6 et N12–Q13 |
| Déploiement défense | L1–O2 et G13–H16 |
| Mallette | J8 |
| Caisses | A4, G2, J2, Q3, F10, P11, K15, A17 |
| Véhicules | C8–E8, H9–H10, M10–O10 |

Les murs séparent des cases et sont définis par les segments `hallSegments`. Les obstacles et véhicules occupent des cases. La carte, les effets, les objets au sol et la mallette sont réinitialisés à chaque manche. En déploiement, l’IA place successivement les unités dans ses zones libres, en permutant les positions provisoires, puis oriente gratuitement les boucliers selon quatre directions.

Une marche coûte 1 PA dès le premier pas. Déplacement orthogonal, sans diagonale, limité par la mobilité. Une interruption abandonne le reliquat. Les cases occupées sont exclues par `walkPaths` et `walkStep`, contrairement à l’idée initiale de traversée. Une recherche en largeur retient un chemin par destination. Les pas unitaires permettent d’ajuster le trajet. Chaque pas peut déclencher du feu et des réactions.

## Résolution des actions

Un tir ordinaire exige un axe horizontal, vertical ou diagonal parmi huit directions. La portée alignée utilise le maximum des écarts de coordonnées. Murs, obstacles, fumée et unités intermédiaires bloquent normalement la ligne. En diagonale, le moteur teste les quatre arêtes du coin et les deux cases latérales. Les dégâts sont fixes. L’armure absorbe les dégâts avant les PV, sauf pour le couteau. Plusieurs actions permettent de toucher un allié. Le moteur ne filtre pas systématiquement les choix défavorables.

| Équipement du jeu | Prix € | Portée | Marche | Effet codé |
|---|---:|---:|---:|---|
| Pistolet | 0 | 3 | 3 | 1 dégât |
| Pompe | 350 | 2 | 3 | 2 dégâts |
| Assaut | 300 | 4 | 3 | 1 dégât pour 1 PA ou 3 en rafale pour 2 PA |
| Double | 200 | 3 | 3 | 1 à chaque ennemi éligible en action directe sur un ennemi. En réaction, une cible. Si un allié est sélectionné, lui seul est touché |
| AWP | 500 | 8 | 2 | 2 dégâts, recharge après usage. Tir interdit si un adversaire est à 2 cases ou moins, même hors ligne de vue |
| Roquettes | 700 | 3 | 2 | 2 en zone, case ciblée obligatoirement occupée par un ennemi vivant, puis recharge |
| Flammes | 300 | 3 | 3 | 1 sur la ligne, traverse unités et fumée, laisse du feu pendant 2 tours adverses |
| Minigun | 350 | 3 | 2 | 1 puis 2 puis 3 au maximum, cadence remise à zéro au déplacement |
| Bouclier | 300 | 1 | 3 | Matraque à 1. Bloque les dégâts balistiques et le couteau dans la direction protégée et ses deux voisines. Rotation en jeu pour 1 PA |
| Nonos | 350 | 1 | 3 | 1 au contact et deux chiens par porteur à chaque déploiement |
| Chien | Invoqué | 1 | 4 | 1 PV, 1 dégât, reste présent si son maître disparaît |

- Le couteau inflige 1 dégât adjacent en ignorant l’armure. Il reste proposé en cas d’aveuglement dans ce code. Ni chien ni bouclier ne disposent de cette action. Les chiens peuvent attaquer aveuglés, transporter un objet, le ramasser ou le passer. Ils ne posent pas, ne désamorcent pas, ne lancent pas de grenade et ne surveillent pas.
- Les attaques simples, recharges, rotations, surveillances, lancers, ramassages ordinaires et dons coûtent chacun 1 PA. Le don concerne un objet d’inventaire et un allié adjacent, diagonale comprise. Au sol, il faut être sur la case. Une arme ramassée par un humain remplace la précédente, qui tombe au sol.
- La surveillance sélectionne une direction sur huit. L’unité doit être chargée, non aveuglée, sans bouclier ni Nonos et humaine. Une cible valide déjà présente peut déclencher immédiatement la réaction. Sinon la surveillance reste active jusqu’à déclenchement ou annulation par une action concernée. La cible éligible la plus proche sur l’axe est prioritaire. La réaction efface la surveillance. L’animation de mise en surveillance et une réaction effective sont deux événements distincts.

## Effets de zone

Un lancer consomme l’objet et vise une case non solide à distance de Manhattan de 1 à 4. Le test de lancer ne demande pas de ligne de vue. La zone standard couvre le centre et jusqu’à huit voisins selon les murs et les coins. Les explosions détruisent les caisses atteintes et retirent le véhicule entier si une de ses cases est atteinte.

| Objet | € | Résolution dans le moteur |
|---|---:|---|
| Explosive | 50 | En attente jusqu’à la fin du tour adverse, puis 2 dégâts de zone, alliés compris |
| Flashbang | 50 | Même délai, aveuglement pour 2 tours propres des unités concernées, sur la case ou en ligne de vue dans la limite de Manhattan 4 |
| Fumigène | 50 | Fumée créée immédiatement, gêne les lignes de vue pendant 2 tours adverses |
| Molotov | 100 | Feu créé immédiatement pendant 2 tours adverses. 1 dégât à l’entrée et en fin de tour sur la case. Aucun dégât distinct au moment du lancer dans cette fonction |

En fin de tour, le moteur applique le feu, réduit l’aveuglement du camp actif, résout les effets différés adverses, décrémente les zones adverses puis contrôle la victoire. **Une grenade différée est bien représentée avant sa résolution.** Le réseau doit encore apprendre la conséquence du prochain changement de tour.

# Économie entre les manches

- La partie standard initialise chaque équipe à 750 €. L’entraînement remplace cette valeur par un cycle de 500, 750 et 1 000 € par équipe et par BO5. Les soldes et gains persistent au sein du match. Le budget n’est pas réattribué à chaque manche.
- Chaque humain possède une arme, une armure et deux emplacements d’inventaire. La bombe et le kit prennent une place. La préparation attribue une bombe et prévoit un kit gratuit côté défense, avec remplacement possible d’un accessoire si nécessaire. Un kit supplémentaire coûte 50 €. Les chaussures rapides coûtent 150 €, donnent +1 case et ne se cumulent pas.
- Armure légère à 100 € pour 1 point, lourde à 250 € pour 2. Une amélioration coûte le plein tarif. Acheter une arme remplace l’ancienne sans crédit de revente. Les transferts de boutique échangent armes ou armures et déplacent les objets si la capacité le permet.
- La mallette rapporte immédiatement 500 € à l’équipe pour 2 PA sur J8, une fois par manche. Le code de cette action n’exclut pas les chiens.
- Les survivants conservent leur équipement restant et retrouvent 2 PV, une arme chargée et leurs états réinitialisés. Les éliminés repartent au pistolet sans armure ni inventaire avant redistribution. Les chiens sont recréés. À l’élimination, l’arme humaine, les kits, la bombe ou le chargement du chien tombent au sol. Les autres accessoires perdus sont comptabilisés pour l’assurance.
- L’assurance rembourse 50 % de la valeur enregistrée des pertes non récupérées. L’armure restante est valorisée à 100 € par point. La récupération par l’équipe propriétaire annule la perte correspondante. Le chargement encore porté par un chien survivant est comptabilisé au règlement.

| Gain d’équipe | Manche 1 | Manches 2 à 5 |
|---|---:|---:|
| Victoire | 600 € | 600 € |
| Défaite | 750 € | 750 € |
| Élimination humaine ordinaire | 50 € | 75 € |
| Élimination au couteau | 150 € | 225 € |
| Chien adverse éliminé | 25 € | 37,50 € |

Le multiplicateur de 1,5 s’applique toujours au résultat et, dès la deuxième manche, aux trois primes d’élimination. Ces montants modifient le budget de jeu. Le signal d’apprentissage est calculé séparément.

**Boutique V2.2.** Une annulation restaure l’état initial de l’équipe, son argent et son registre. La clé de configuration inclut argent, armes, armures et inventaires triés. Les transferts et achats gratuits qui reproduisent une configuration vue sont filtrés. Les achats payants restent possibles après annulation. Après 48 opérations par équipe et par manche, seule la validation reste disponible. La validation elle-même ne compte pas dans ces 48 opérations.

# Architecture logicielle

## Composants et versions

| Composant | Rôle |
|---|---|
| Site web et mode spectateur | Plateau, commandes, achats, animations et restitution des états de replay. Le site Vercel et le simulateur local ont des cycles de mise à jour distincts |
| Ancienne V1 | `Jerry-Barry-train-pytorch.py` pilote le pont `Jerry-Barry-pytorch-bridge.cjs`. `duel.py` appartient à cette génération. Le choix V1 tronque la liste à MAX_CANDIDATES |
| V2, V2.1, V2.2 | Scripts autonomes successifs. Le dossier de travail Windows est `C:\JerryBarryIA`. Le script de référence est `JerryBarry_V22.py` |
| Oméga | Adversaire JavaScript à logique programmée. La V2.2 appelle notamment `om410Shop` et `om410Choose` avec un profil fixe, un historique et un plan d’actions |
| Unreal | Piste initialement évoquée. Le système vérifié fonctionne avec JavaScript, Node et Python/PyTorch |

La copie historique `upload/src_public_index.html` affiche encore le Pompe à 3 dégâts, les Roquettes à 450 €, l’AWP à 400 € et des horloges de 360/180 s. Le simulateur contient les valeurs révisées. Ce constat concerne cette copie uniquement. Le code V2.2 fixe également la portée de l’Assaut à 4 malgré l’ancienne intention de 3.

## Flux d’une décision

1. Python extrait la chaîne `JS` du script dans un fichier temporaire `simulate.cjs`. Chaque instance de `Engine` lance un processus Node persistant. Les messages JSON transitent par entrée et sortie standard, une ligne par message.
2. `init` crée le match. `choices` génère les actions proposées. `observe` encode l’état du point de vue du camp actif et les candidats en tableaux binaires transmis en Base64.
3. `unpack` reconstruit les tableaux NumPy. `wave` regroupe les parties actives par modèle. `Policy.forward` calcule un score par choix et une valeur de l’état. `decide` tire un indice et le renvoie à Node.
4. `playAction` applique ce choix, directement ou via `aiApply`. Le moteur fait évoluer les états, horloges, scores et compteurs. Une action refusée provoque une erreur. Au-delà de 6 000 décisions, le lot est abandonné sans victoire attribuée.
5. Les BO5 terminés fournissent les trajectoires. `targets` calcule les retours, `optimize` met à jour le réseau, puis le programme sauvegarde le lot en mode entraînement.

Repères dans la copie lue : Python lignes 14–274 environ, tables du jeu 281–284, règles 302–345, horloge 494, interface V2.2 à partir de 1050, actions 1078–1185, observation 1194–1276, tests en fin de fichier. Empreinte SHA-256 du JavaScript extrait :

`9d7fdebe749fe62702d5f165dbc010ddaaba1814d061a9b984409f66a889ef48`

# Ce que le réseau reçoit

Dimensions contrôlées en lançant le moteur intégré sur un état initial à 750 €. N désigne le nombre de candidats et E les événements présents.

| Entrée | Forme | Contenu |
|---|---|---|
| `g` | 290 × 64, uint8 | 289 cases et un indice réservé. Sites, déploiements, murs, obstacles, véhicules, mallette, bombe, feu, fumée, effets en attente et zones, objets au sol, PV, armure, identité, surveillance, assurance, porteurs et coordonnées |
| `u` | 31 × 80, float32 | 30 emplacements d’unités et une référence vide. Camp, vie, position, placement, type, armure, charge, cadence, aveuglement, mobilité, marche, équipement, orientation, inventaire et assurance |
| `x` | 187, float32 | Phase, compteur de boutique, rôle, PA, manche, score, horloges, objectifs, marche, constantes économiques, caractéristiques des biens, finances et pertes par équipe |
| `events` | E × 384, float32 | Une ligne par événement encodé, au moins une ligne de remplissage si vide. Propriétaire, source, ordre, durée, valeur, position, type, identifiant, récupération et masque des 289 cases |
| `a` | N × 69, float32 | Indices acteur, cible, origine, destination, type d’action, objet ou mode, transfert, direction, prix, longueur, coordonnées, cinq directions de trajet et biais |

Les données sont exprimées relativement au camp actif. En jeu, les deux équipes apparaissent dans les données, y compris derrière la fumée. Avant le jeu, les unités adverses et leurs valeurs financières sont masquées. La V2.2 fournit **déjà** l’équipement initial en préparation ainsi que l’inventaire et le solde actuels. Elle ne fournit pas un historique détaillé de chaque opération passée. Les événements décrivent l’état courant. Aucune mémoire récurrente n’est entraînée.

## Les 21 catégories

| Phase | Identifiants dans le moteur |
|---|---|
| Boutique | `buy`, `transfer`, `shopReset`, `finishShop` |
| Placement | `deploy`, `deployShield`, `deployDone` |
| Déplacement | `move`, `step`, `walkDone` |
| Actions de plateau | `attack`, `grenade`, `hand`, `pickup`, `reload`, `watch`, `rotate` |
| Objectifs et tour | `plant`, `defuse`, `cash`, `end` |

Chaque variante constitue une ligne, par exemple un personnage, un objet et une case. Les modes couteau, tir et rafale partagent la catégorie `attack`. La liste est de taille variable. Les lignes de remplissage reçoivent un score de moins l’infini. Un biais ajouté au score vaut **−c × ln(nombre de choix de la catégorie)** avec c = 1 en boutique, 0,88 au déploiement et 0,33 en jeu. À scores appris égaux, une catégorie comptant 40 options en jeu a donc environ 11,8 fois la masse de probabilité d’une catégorie à option unique. C’est une piste à mesurer pour les choix de cases.

**Limite importante.** La liste décrit les possibilités produites par le générateur. Elle ne garantit ni tous les trajets alternatifs ni une compréhension des conséquences. Le réseau ne reçoit pas systématiquement l’état futur simulé pour chaque candidat.

# Apprentissage et hyperparamètres

## Architecture acteur-critique

- Plateau : deux convolutions 3 × 3, 64 → 24 → 24 canaux, remplissage 1 et SiLU. La représentation spatiale conserve 17 × 17 cases. Une moyenne adaptative 4 × 4 fournit 384 valeurs globales.
- Unités : couches 80 → 48 → 32 avec SiLU. Les 30 premières lignes sont aplaties en 960 valeurs. Événements : 384 → 64 → 48 avec SiLU, puis somme masquée.
- État : concaténation de 187 + 48 + 960 + 384 = 1 579 valeurs, projection vers 256, LayerNorm, SiLU, puis 96 et SiLU. Le critique passe de 96 à 64 puis à une valeur scalaire.
- Action : 64 attributs directs, deux vecteurs unité de 32 et deux vecteurs case de 24 donnent 176 entrées, projetées vers 96 puis 96. La somme du vecteur action et du vecteur global passe par 96 → 64 → 1. Le biais de catégorie est ajouté au score.
- La distribution est calculée par log-softmax puis échantillonnée avec `torch.multinomial`, **y compris contre Oméga**. Le mode évaluation désactive l’apprentissage et conserve ce tirage. Le script V1 examiné échantillonne également. Une décision surprenante ne révèle pas à elle seule le choix le mieux noté.

## Autojeu et rythme des mises à jour

Une politique partagée joue généralement les deux camps. Si des archives existent, chaque cinquième match oppose le réseau en cours à une version choisie aléatoirement parmi les huit fichiers archivés les plus récents. Le côté archivé alterne tous les cinq matchs. Seules les décisions du réseau actif ayant plusieurs choix alimentent sa trajectoire. Les deux camps contribuent lorsqu’ils utilisent ce réseau.

Avec `--parallel 4`, quatre moteurs simulent jusqu’à quatre BO5 simultanément. Les poids sont mis à jour quand le lot entier est terminé. Une ligne de console peut ne montrer que le dernier score du lot. Le CSV reçoit une ligne par match. Le nombre de moteurs change aussi le volume d’expérience par mise à jour.

## Récompenses et PPO

| Signal | Valeur |
|---|---:|
| Manche gagnée / perdue | +1 / −1 |
| BO5 gagné / perdu, une fois | +5 / −5 |
| Achat, transfert, annulation, limite de boutique | 0 direct |
| Dégâts, élimination, survie, pose, désamorçage, argent et déplacement | 0 direct, hors résultat |

Le retour est calculé à rebours séparément pour chaque camp. Le bonus final est initialisé une fois. Le résultat de chaque manche est ajouté lorsque le parcours remonte au-delà de sa fin. Une dernière décision gagnante de la manche et du match reçoit typiquement +6. Le retour est ensuite multiplié par 0,995 à chaque décision enregistrée du camp. Après 200 décisions, un signal distant conserve environ 37 % de son poids, après 500 environ 8 %. Les opérations de boutique peuvent donc éloigner le signal. Une longue séquence atténue aussi une future pénalité.

L’avantage est le retour moins la valeur prédite, standardisé sur le lot avec ε = 10⁻⁶. Le ratio PPO est l’exponentielle de la différence entre nouvelle et ancienne log-probabilité de l’action. La perte combine l’opposé de la moyenne du minimum des deux objectifs, ratio libre et ratio borné multipliés par l’avantage, avec l’erreur quadratique du critique et un bonus d’entropie. Le calcul utilise les retours complets actualisés, sans GAE explicite.

| Paramètre | V2.2 |
|---|---|
| Optimiseur et taux | Adam, 0,0003 |
| Actualisation γ | 0,995 |
| Bornes PPO | 0,8 à 1,2 |
| Époques par lot | 4 avec mélange à chaque époque |
| Mini-lot | 64 décisions, dernier éventuellement plus court |
| Coefficients | +0,5 × erreur quadratique, −0,015 × entropie |
| Norme maximale du gradient | 0,5 avec erreur si non finie |
| Exécution | CUDA si disponible, sinon CPU. Un fil PyTorch CPU |
| Moteurs | 2 par défaut, de 1 à 16, essais à 4 |

La perte PPO est un indicateur d’optimisation interne. Son signe et sa baisse ne mesurent pas la force de jeu.

# Résultats et problèmes rencontrés

## Comparaison des générations

- Les premiers essais V1 ont produit des actions refusées par le moteur puis, sur une autre version, une erreur de syntaxe du pont JavaScript. Le message Python « Le moteur Node n’a pas répondu » était alors une conséquence de l’arrêt de Node.
- Lors des duels rapportés contre Oméga, la V1 à 50 parties a perdu 0/6. À 21 006 parties, le modèle a gagné 6/6 et 18 manches contre 4. À 25 120, le résultat rapporté est de 0/6 et 0 manche contre 18. Chaque série couvre les deux côtés à 500, 750 et 1 000 €. Six BO5 constituent un petit échantillon. Les règles et l’économie ont évolué entre les essais. L’oubli de stratégies, le changement de règles et un effet de l’adversaire restent à départager.
- La première V2 a démarré indépendamment. Sur 100 matchs à quatre moteurs, le débit cumulé a culminé à 1,164 BO5/s avant de terminer à 0,781. L’origine du ralentissement n’a pas été isolée. Cette mesure ne prédit pas le débit de V2.2.
- Les évolutions V2.1 et V2.2 ont notamment conduit à deux horloges de dix minutes et à la boutique actuelle sans bonus direct d’achat. Les V1 et V2 ne constituent pas une série statistique continue.

## V2.2 en autojeu

Le CSV contient 9 185 BO5 et 38 855 manches. Jerry gagne 3 692 matchs. Sur l’ensemble, l’attaque gagne 12 651 manches, on compte 15 898 poses, 34 671 fins au temps et 17 237 limites de boutique. Le taux de victoire de Jerry mélange les rôles et dépend du côté de départ.

| Indicateur | 1–500 | 4 001–4 500 | 8 686–9 185 |
|---|---:|---:|---:|
| Manches | 2 423 | 2 006 | 2 058 |
| Victoires de l’attaque | 4,2 % | 40,6 % | 44,3 % |
| Poses par manche | 4,0 % | 56,2 % | 57,9 % |
| Fins au temps | 99,8 % | 82,6 % | 85,1 % |
| Décisions de boutique par BO5 | 162,0 | 195,1 | 245,9 |
| Boutiques au plafond sur deux par manche | 15,3 % | 20,5 % | 37,7 % |

Sur les 500 derniers BO5, **467 sur 500** atteignent au moins une fois la limite, soit 93,4 %. Les 1 550 limites concernent 4 116 passages possibles. Le problème apparaît aux trois budgets et aussi sans adversaire archivé. Sur 2 058 manches, 1 752 finissent au temps, 284 par désamorçage, 19 par élimination de la défense et 3 faute de kit. Une fin au temps peut correspondre à un objectif tenu après la pose. La seule colonne de temps ne prouve donc pas l’inactivité.

## Observation des replays

- Sur les six replays étudiés, sept passages atteignent 48 opérations. Leurs 336 décisions se répartissent en 212 transferts, 115 achats et 9 annulations. Cinq de ces sept passages contiennent une annulation. Cet échantillon illustre les mécanismes sans estimer leur fréquence globale.
- Au match 8 000, manche 3, Jerry effectue 8 achats et 40 transferts. La bombe circule de J1 à J4 puis J5 et revient à J1. Manche 4, Barry annule à sa 48e opération et doit valider l’état restauré. Les achats bruts surestiment l’équipement finalement conservé.
- Le joueur signale au match 9 400 des attaques rares et des lancers apparemment incohérents. Les six fichiers analysés ont tous Barry comme ancienne version. Les replays numérotés d’entraînement sont sauvegardés tous les 50 matchs, toujours un multiple pair de 5. Au match 9 400, **Barry devrait donc aussi être l’archive** si le script est inchangé et une archive disponible. Vérifier la colonne `ancienne_version` de la ligne 9400. Le camp Jerry permettrait alors d’observer le réseau en cours.
- Les causes possibles incluent l’exploration, le poids cumulé des nombreux choix de cases, une récompense éloignée, l’adaptation au partenaire d’autojeu et les boucles de boutique. On ignore encore leur part respective. Voir un effet dans le tenseur ne garantit pas que le modèle l’exploite.

# Exploitation et vérification

## Configuration connue et commandes

Windows PowerShell, Ryzen 7 9800X3D, RTX 5080, Python 3.12.10, PyTorch 2.11.0+cu128, CUDA détecté, NumPy 2.5.5, Node 26.14.0, npm 11.21.3. L’appel direct à Python dans l’environnement virtuel évite les difficultés d’activation PowerShell. Le simulateur autonome ne nécessite pas de lancer le serveur du site.

~~~powershell
cd C:\JerryBarryIA
# Contrôles et deux matchs en mémoire, sans sauvegarde
.\.venv\Scripts\python.exe .\JerryBarry_V22.py
# Évaluation contre Oméga, si current.pt existe
.\.venv\Scripts\python.exe .\JerryBarry_V22.py --omega 120 --parallel 4
# Entraînement facultatif, ajoute 100 matchs et modifie la sauvegarde
.\.venv\Scripts\python.exe .\JerryBarry_V22.py --games 100 --parallel 4
~~~

En évaluation, le nombre de BO5 doit être multiple de deux fois le nombre de budgets. À 120, on obtient 20 matchs pour chacune des six combinaisons côté/budget. Les duels écrivent leurs propres fichiers et laissent les poids inchangés.

## Où vérifier les sauvegardes

Tous les chemins suivants sont relatifs au dossier `JerryBarry-V2.2`, créé à côté du script.

| Chemin | Contenu |
|---|---|
| `checkpoints/current.pt` | Poids, état Adam, compteur et signature du moteur, remplacés après chaque lot |
| `checkpoints/archive/policy-XXXXXXXX.pt` | Poids, numéro et signature, sans optimiseur. Sauvegarde initiale et aux franchissements de paliers de 50, au numéro de fin du lot |
| `progression.csv` | Une ligne par BO5 d’entraînement, écriture vidée après chaque ligne. Les duels et tests en mémoire ne l’alimentent pas |
| `replays/dernier.json` | Dernier replay enregistré, remplacé régulièrement |
| `replays/match-9400.json` | Exemple de replay numéroté, contenant score, budget, séquence d’actions et états |
| `duels/<horodatage>/` | Résultats et replays des évaluations Oméga |

~~~powershell
cd C:\JerryBarryIA
$p = '.\JerryBarry-V2.2\progression.csv'
Get-Item $p | Select-Object FullName,LastWriteTime,Length
Get-Content $p -Tail 3
Import-Csv $p | Where-Object match -eq '9400' | Format-List
~~~

Si le fichier semble bloqué à 18 h, contrôler ce chemin, le mode lancé et la dernière ligne. Une copie envoyée dans le chat reste figée. Le journal fourni s’arrête au match 9 185, ce qui ne permet pas de confirmer l’état du PC au match 9 400. En cas d’arrêt par Ctrl+C, le dernier lot déjà sauvegardé est conservé. Un verrou protège l’entraînement concurrent.

## Contrôles effectués et suite proposée

Le contrôle Node du moteur V2.2 extrait a été relancé pour ce dossier. Il a renvoyé **21 catégories, 3 233 exécutions et jusqu’à 199 choix testés**. Le résultat de 3 238 exécutions concernait la première V2. Ces tests vérifient des situations préparées. Ils ne constituent pas une preuve d’exhaustivité, de parité avec le site ni de niveau de jeu. Aucun réentraînement GPU ni duel inédit n’a été réalisé pour ce dossier.

1. **Mesurer avant de modifier.** Conserver une copie du modèle courant et des archives. Évaluer plusieurs versions contre le même Oméga à règles identiques. Enregistrer le côté, le budget, l’adversaire exact et les résultats par manche.
2. **Expliquer les décisions.** Dans un mode d’audit, conserver les candidats disponibles, les cinq meilleures probabilités, le choix tiré, les objectifs, les changements d’état et le résultat des effets différés. Comparer les attaques choisies aux occasions réellement proposées. Distinguer une action absente, une action mal classée et un tirage peu probable.
3. **Corriger le biais de spectateur.** Conserver aussi des matchs sans archive et varier les côtés. Comparer l’échantillonnage actuel à un mode sélectionnant le score maximal. Ce mode reste à développer et peut lui-même créer des répétitions.
4. **Tester la boutique séparément.** Journaliser équipement de départ et de sortie, annulations, transferts, dépenses nettes et solde. Les pénalités envisagées de −0,005 par transfert, −0,05 par annulation et −0,20 au plafond sont expérimentales. Les tester séparément afin de détecter les effets indésirables, notamment les validations prématurées.
5. **Comparer une éventuelle V2.3.** Protocole proposé : 120 BO5 V2.2 contre Oméga, 2 000 d’entraînement sur une branche distincte, 120 V2.3 contre Oméga et 300 duels directs équilibrés à implémenter. Ajouter un témoin V2.2 poursuivi sur le même nombre de matchs pour distinguer l’effet du changement de celui de l’entraînement supplémentaire. Suivre la force, les fins de manche et le taux de boutiques au plafond, avec un objectif exploratoire inférieur à 5 %.
6. **Préserver la compatibilité.** Le chargement contrôle le SHA-256 du moteur JS. Un changement du moteur impose une migration explicite. Modifier les dimensions peut nécessiter un transfert partiel des poids. Inversement, changer uniquement la récompense Python peut laisser la signature inchangée. Versionner aussi le code Python, les hyperparamètres et les données de test.

**Décision recommandée.** Priorité au diagnostic du match 9 400 et à un test contre adversaire fixe. La boutique présente un défaut mesuré, mais la corriger seule ne suffit pas à démontrer une amélioration des décisions sur le plateau.
