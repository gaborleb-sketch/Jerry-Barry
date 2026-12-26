# État partagé du projet

Mis à jour le 26 décembre 2026.

## Maintenant

- **Trous et boue (26 décembre, en test, publié le 26 décembre avec la demande 32)** : deux nouveaux terrains, en escarmouche, sur la carte « Les trous » (`gouffre1`) et dans l'éditeur « Mes terrains ».
  - Règles : « TROUS ET BOUE » dans `site/regles/regles.js` (`trou`, `coutCase`, `plein`, `carteSpeciale`), miroir dans `cerveau/src/engine.rs` (`trou`, `cout_case`, `plein`). Un trou : on n'y entre pas, on n'y pose rien, on n'y lance pas de grenade, on tire par-dessus, rien ne le détruit, le jetpack passe au-dessus. La boue : y entrer à pied compte pour 2 cases ; le jetpack et le lasso ne la sentent pas.
  - `solid` reste ce qui arrête les tirs ; `plein` (`solid` ou un trou) est ce qui empêche de se tenir sur une case.
  - Un plan de terrain a deux listes facultatives, `trous` et `boues`. Une carte sans trou ni boue n'a pas ces champs.
  - Éditeur : outils Trou et Boue, et une couleur par type d'obstacle : rouge (mur, indestructible), jaune (caisse et véhicule, destructibles), violet (trou). Pas de couleur sur le plateau de jeu, où le rouge veut dire Barry.
  - Barry : seul le niveau difficile sait y jouer, il est choisi d'office. La campagne n'a ni trou ni boue.
  - Mesure (Difficile contre lui-même, réflexion réduite) : quelqu'un au milieu dans 37 % des tours et 29 manches sur 43 à l'attaque avec deux entrées dans la boue ; 13 % et 52 sur 74 avec les quatre entrées dans la boue ; 2 % et 31 sur 49 avec tout le milieu dans la boue. Beaucoup de boue vide un endroit. Terrain 1 sur la même mesure : 40 % et 15 sur 24.
  - Contrôles : `cerveau/js/test-trous.cjs`, `cerveau/js/verifier.cjs` (carte et terrain de joueur), `cerveau/js/test-cartes.cjs`, `site/tests/placement.mjs`.
- **Le terrain garde les objets posés d'une manche à l'autre (26 décembre, en test, publié le 26 décembre avec la demande 32)** : mines pas encore explosées, barbelés et caisses restent à leur place, en escarmouche. Le reste du décor revient à neuf.
  - Le terrain n'est pas retourné entre les manches : ce sont les équipes qui changent de bout, l'attaque part toujours du même côté. Un objet qui se retrouve dans un départ, ou dans la zone interdite de l'adversaire de son propriétaire (`chezLui`), est retiré ; une caisse qui fermerait un passage aussi (`remettreObjets` dans `site/regles/regles.js`).
  - **Changement de règle, partout (campagne comprise)** : une mine ou des barbelés ne font rien aux agents de celui qui les a posés (`piegeContre`, `piege_contre` dans `cerveau/src/engine.rs`). L'explosion d'une mine déclenchée blesse toujours tout le monde autour. Sur le plateau, le fond bleu ou rouge du piège dit à qui il est.
  - Barry difficile : ses trajets ne contournent plus que les pièges d'en face, et il achète plus d'outils de brèche selon les pièges adverses déjà posés (`gene_pieges` dans `cerveau/src/difficile/econ.rs`) : 0 sans piège, 0,3 avec deux, 1,5 avec huit en moyenne. Les niveaux facile et normal ne s'adaptent pas.
  - Mesure (Terrain 1, réflexion réduite, un camp achète 8 barbelés par manche) : l'autre Barry retire des pièges avec ses outils (44 en 17 parties), mais ne gagne pas plus de manches que l'ancien Barry (14 sur 37 contre 16 sur 38). Accumuler les barbelés ne fait pas gagner plus non plus : 49 manches sur 75 pour le camp aux barbelés, 44 sur 65 sans. L'attaque gagne 69 % des manches sans barbelés sur cette carte avec 750 € au départ.
  - Contrôles : `site/tests/placement.mjs` (manche 2 sur cinq cartes), `cerveau/js/test-rounds.cjs`, `cerveau/js/test-objets.cjs`.
- **Les buttes, terrain en hauteur (26 décembre, en test, publié le 26 décembre avec la demande 32)** : carte `butte1` (« La butte » dans le menu), Terrain 1 avec une butte de 3 × 3 cases à la place de la maison du milieu et un escalier sur chacun des quatre côtés. Le Terrain 1 de Gabin n'est pas modifié.
  - Règles (« TERRAIN EN HAUTEUR » dans `site/regles/regles.js`, miroir dans `cerveau/src/engine.rs`) : on monte et on descend seulement par un escalier ; d'en haut les armes à feu portent une case plus loin (pas le lance-flammes ni le corps à corps) ; une butte arrête les tirs entre deux cases basses.
  - Éditeur « Mes terrains » : outils « Butte » (forme libre, à la case) et « Escalier » (contre une butte), modèle « La butte ». Dans un plan, ce sont les listes facultatives `buttes` et `escaliers`. Refusés : véhicule sur une butte, escalier loin d'une butte, pièce inaccessible à pied. Une butte sans escalier est permise, l'éditeur prévient.
  - Barry : niveau difficile seulement, sur toute carte avec une butte. Les niveaux normal et référence restent gelés et ne connaissent pas les hauteurs.
  - Mesure (difficile contre lui-même, réflexion réduite) :

    | | Terrain 1 | Butte, 2 escaliers | Butte, 4 escaliers |
    |---|---|---|---|
    | Manches | 74 | 88 | 75 |
    | Manches gagnées par l'attaque | 59 % | 50 % | 67 % |
    | Tours où le milieu est occupé | 31 % | 9 % | 42 % |
    | Morts causées depuis le milieu | 8 sur 243 | 23 sur 294 | 34 sur 276 |
    | Mallette prise | 11 | 2 | 20 |

    Les escaliers des côtés font vraiment servir la butte, surtout à la défense. Les écarts de victoire sont trop petits pour conclure sur l'équilibre.
  - Contrôles : `cerveau/js/test-butte.cjs`, `verifier.cjs` (avec un terrain de joueur à buttes), `test-cartes.cjs`.
- **Pose des objets avant la manche (26 décembre, en test, publié le 26 décembre avec la demande 32)** : en escarmouche, après les achats, chaque camp pose à tour de rôle une mine, des barbelés ou une caisse, partout sauf dans les départs et les 5 premières lignes de l'adversaire. L'attaque commence, tout est visible des deux joueurs, rien ne se reprend, et on peut garder le reste. Ensuite chacun place ses agents en secret.
  - Règles : étape `pose`, « POSE DES OBJETS » dans `site/regles/regles.js` (`ouvrirPose`, `jouerPose`, `garderReste`, `caseDepart`). Zone interdite (`chezLui`) : les 5 lignes du bord adverse quand ses départs sont tous en haut ou tous en bas ; sinon (Hangar, Place, Carrefour) les cases à 3 cases ou moins d'un départ adverse, 2 sur les cartes de 10 à 12 cases. Une mine posée là est déjà armée. Une caisse ne peut pas fermer le dernier passage. L'étape est sautée si personne n'a rien à poser.
  - Serveur : opérations `poser` et `garder` (`site/gabarits/engine.js`). Les agents et l'argent de l'autre restent cachés pendant cette étape.
  - Écran : `pose` dans `site/public/duel.js`. Un premier toucher montre l'objet, un second le pose.
  - Moteur Rust : rien à changer, l'état lui arrive avec les objets déjà posés.
  - Barry : `poserDepartBot` met ses mines et barbelés sur les chemins de l'adversaire vers les sites, en attaque comme en défense. Il achète peu de ces objets, garde ses caisses, et choisit la place de ses agents avant la pose. Gain non démontré, mesuré avec l'ancienne zone (sa moitié) : 7 manches défendues sur 36 avec la pose, 4 sur 21 en gardant les objets dans le sac, réflexion réduite sur Terrain 1.
  - Contrôles : `site/tests/placement.mjs` (toutes les cartes), `site/tests/salon-tours.mjs` (en ligne).
  - Reste à faire : avis de Gabin, essai sur un vrai téléphone, apprendre à Barry à acheter et à poser pour cette étape.
- **Drapeaux, une option (26 décembre, en test, publié le 26 décembre avec la demande 32)** : réglage « Drapeaux » de l'escarmouche, coupé par défaut sur toutes les cartes, Terrain 1 comprise (la carte dessinée par Gabin, dernière de `CARTES`). La partie normale garde la bombe et la mallette. L'armure du milieu a été essayée puis retirée du menu par Gabin ; son code reste, inactif.
  - Règles : « DRAPEAUX ET ARMURE DU MILIEU » dans `site/regles/regles.js`. `s.test` = { drapeau, armure } ; absent, l'état et le jeu ne changent pas. Miroir dans `cerveau/src/engine.rs` (`entrer_drapeau`, `peut_prendre_milieu`).
  - Bot : le niveau difficile seulement (`valeur_test` et `DRAPEAUX` dans `cerveau/src/difficile/ai.rs`). Le menu impose ce niveau quand les drapeaux sont actifs. Sans eux, ses réponses sont identiques à avant (353 comparées sur la version finale).
  - Contrôles : `cerveau/js/test-drapeaux.cjs` (règles), `cerveau/js/verifier.cjs` avec `JB_TEST=da` (moteur Rust identique).
  - Mesuré sur Terrain 1 avec les drapeaux et l'armure, réflexion réduite. Contre un joueur scripté qui fonce sur le drapeau : 69 manches gagnées sur 69 (24 sur 32 avant de compter ce risque à part). Contre le bot d'avant les drapeaux : 12 sur 16. Contre sa propre première version : 45 sur 99, donc à égalité.
  - Équilibre : l'attaque ne gagne qu'une manche sur trois (99 manches), alors que sans ces règles elle en gagnait 61 % sur la même carte. L'armure est prise environ 4 fois sur 5 par la défense. Environ un quart des manches finit par un drapeau. Les camps changent à chaque manche, donc le match reste équitable.
  - Reste à faire : mesurer l'équilibre avec les drapeaux seuls ; Gabin envisage aussi le drapeau comme condition de victoire dans l'histoire.
- **Mes terrains, l'éditeur de carte (25 décembre, en test, publié le 26 décembre avec la demande 32)** : menu de l'escarmouche, « Carte », « Mes terrains ». Murs, caisses, véhicules, sites, départs et mallette se posent au doigt ou à la souris, en 10, 11, 12, 13, 15 ou 17 cases. On joue dessus contre Barry (trois niveaux), à deux sur l'écran ou en ligne.
  - Écran : `site/public/terrain.js`. Les terrains restent dans le navigateur (`jb-terrains`) : ils ne passent pas d'un appareil à l'autre.
  - Règles : « TERRAINS DES JOUEURS » dans `site/regles/regles.js`. `s.carte` contient alors le plan entier en texte JSON ; `problemesTerrain` le contrôle, page et serveur, et un plan injouable est refusé.
  - Cerveau Rust : le plan voyage avec chaque état (`ser` dans `cerveau/js/common.cjs`, `terrain` dans `engine.rs`).
- **Cartes d'essai du 1 contre 1 (25 décembre, en test, publié le 26 décembre avec la demande 32)** : réglage « Carte » de l'escarmouche, la Place en 13 × 13 et 11 × 11, le Carrefour et les Trois Voies en 12 × 12 et 10 × 10. Règles inchangées. Le Hangar reste la carte par défaut.
  - Données : `CARTES` dans `site/regles/regles.js` ; `s.carte` = la clé, absent = le Hangar. Le cerveau Rust les reçoit à la compilation, leur ordre est leur numéro : ajouter une carte à la fin.
  - Contrôles : `cerveau/js/test-cartes.cjs` (dessin et terrains des joueurs), `cerveau/js/verifier.cjs` (moteur Rust identique sur chaque carte).
  - Équilibre mesuré avec le bot contre lui-même, réflexion réduite : manches gagnées par l'attaque, Carrefour 58 % (12) et 65 % (10), Trois Voies 55 % (12) et 52 % (10), Place 54 % (13) et 47 % (11), Hangar 17 64 %. Petites séries de 31 à 45 manches, donc à 8 points près environ.
  - Départ unique (la Place) : le moteur garde deux zones par camp, ici deux moitiés qui se touchent ; `zonesAffichees` n'en montre qu'une.
  - Reste à faire : essai sur un vrai téléphone, avis de Gabin sur la Place et sur les tailles.
- **Bâtiment en salles (25 décembre, en test, publié le 26 décembre avec la demande 32)** : menu de campagne, « Bâtiment en salles de 12 × 12 (essai) » et « de 10 × 10 (essai) ». Le même bâtiment de 6 salles dans les deux tailles, 17 gardes, une bombe à poser dans la salle des serveurs, un point d'intérêt au centre de chaque autre salle gardée. Rien n'est enregistré.
  - Bombe de mission : bloc « BOMBE » de `site/regles/regles.js` (point `genre: 'bombe'` avec un `site`, `mission.vagues`, condition `bombe explosée`). Elle saute au 3e tour, ou dès qu'il ne reste personne pour la désamorcer. Elle est désamorcée si un garde est à côté sans aucun agent au début du tour du joueur.
  - Points d'intérêt, dans `campagne/rpg.js` (`interagir`) : `gilets`, `soins`, `alarme` (un groupe de renforts au lieu de trois), `coffre`.
  - Plans des salles : `PLANS` dans `campagne/missions.js`. `tests/campagne.mjs` contrôle les règles de conception.
  - Règle `mission.salles` dans `site/regles/regles.js` (« SALLES »), données dans `Missions.batiment(cote)`. Une salle est une petite carte entière ; l'IA Rust n'est pas concernée.
  - Sur téléphone, le plateau prend toute la largeur : portraits serrés, deux rangées de commandes, et le plan à leur place hors combat. Cases d'environ 31 px en 12 × 12 et 37 px en 10 × 10 sur un écran de 390 px.
  - Reste à faire : essai sur un vrai téléphone, réglage de la difficulté, choix de la taille.
- **Très grande carte de campagne (25 décembre, en test, publié le 26 décembre avec la demande 32)** : menu de campagne, « Très grande carte (essai) ». 36 × 30 cases, 15 ennemis en 5 groupes, 3 terminaux à saboter, avec l'escouade du laboratoire. Rien n'est enregistré.
  - Règle `mission.groupes` dans `site/regles/regles.js` (« GRANDES CARTES ») : un groupe dort jusqu'à voir un agent (6 cases), entendre un tir (8 cases) ou être touché. Tant que tout dort, rien ne coûte d'action et l'équipe marche ensemble vers la case touchée. Au réveil, le joueur a un tour complet.
  - Carte et groupes : `Missions.grande()` dans `site/campagne/missions.js`. Elle n'est ni dans le tableau d'opérations ni dans les campagnes enregistrées.
  - Missions seulement : l'IA Rust ne joue que l'escarmouche, rien à reporter dans `cerveau/`.
  - Mesuré : un dessin prend à peu près le temps de la carte 22 × 16. À régler avec Gabin : nombre d'ennemis, soins entre deux combats.
- **Vue rapprochée sur téléphone (25 décembre, en test, publié le 26 décembre avec la demande 32)** : réglage « Vue du plateau » du menu de partie. « Entière » par défaut, « Rapprochée » pour des cases d'environ 48 px, une vue qui suit l'action et une mini-carte. Le bouton « Zoom » fait la même chose pour la partie en cours.
  - Tout est dans `site/public/camera.js` (affichage seulement). `duel.js` lui dit quoi montrer (`filmer`).
  - Sur une très grande carte, la vue se cale seule : autour de l'équipe en marche, puis sur le combat.
- **Petit plateau 15 × 15 (25 décembre, publié le 25 décembre à la demande de Gabin)** : réglage « Plateau » du menu de l'escarmouche, 15 × 15 par défaut, ou 17 × 17. Hors campagne.
  - Moteur : `s.bord = 1` retire une rangée tout autour (`bord()`, `inside`, `largeurCarte` dans `site/regles/regles.js`). Les cases gardent leurs coordonnées de 0 à 16 ; `nomCase()` donne le nom affiché. Sans `s.bord`, rien ne change.
  - Le cerveau Rust reste compilé en 17 × 17 : `cerveau/js/adaptateur.cjs` lui montre le bord retiré comme des caisses, `cerveau-web.js` déplace ses cases de départ retirées, et Oméga joue si un coup était refusé. Si le 15 × 15 est adopté, le mieux sera de le compiler et de le régler pour cette taille.
- **Interface commune à tous les modes (25 décembre, branche `claude/interface-duel`, publiée le 25 décembre à la demande de Gabin)** : missions de campagne, base et ses dix salles, menus, création, rapport, laboratoire, paramètres et accueil suivent le style de l'escarmouche.
  - En mission, `QG.habiller()` et `CombatRpg.decorer()` ajoutent d'abord leurs éléments au rendu commun, puis `duel.js` range le tout. `mission()` dans `duel.js` dit si on est en mission ; classe `body.duelMission`. Zoom : `cadrer()`.
  - Style de la campagne : `site/public/campagne.css` (écrans `#ecran.qg`), même palette que `duel.css`. Fenêtres : `Duel.demander`, `Duel.informer`, `Duel.saisir`.
  - Vérifié avec des écrans simulés (téléphone debout et couché, tablette, ordinateur), dans les deux camps ; pas encore sur un vrai téléphone.
- **Nouvelle interface du 1 contre 1 (24 décembre, même branche)** : menu de l'escarmouche, salon en ligne, boutique, passage d'écran, placement, combat, fin de manche et de match, règles, nouveautés, spectateur.
  - `site/public/duel.js` construit les écrans, `site/public/duel.css` leur style, limité à `body.duel`. `duel.js` réorganise ce que dessine `render()` dans `site/gabarits/index.html` ; les actions et les règles restent où elles étaient.
  - À garder en tête : `duel.js` retrouve certains éléments de l'ancien rendu par leur classe ou leur texte de bouton. Si on renomme un bouton du menu dans le gabarit, adapter `menuDuel`.
  - **Combat sur téléphone (25 décembre, même branche)** : tout tient sur un écran sans défilement, et on joue au doigt. `enPoche()` dans `duel.js` range les éléments de `combat()` (bandeau, plateau, équipe, consigne, tuiles, volet « Plus ») ; style sous `body.mobile` (écran debout, moins de 760 px de large ou moins de 480 px de haut). Glissades : `ecouterDoigt()`, `intention()`, `lever()`. Elles passent par `actionCell`, donc par les mêmes règles qu'un appui. Vérifié avec des écrans simulés de 375×553 à 1180×820, pas encore sur un vrai téléphone.
  - Pas encore essayé par Gabin, ni sur un vrai téléphone ou une vraie tablette.

- **Campagne « Guerre secrète », phase 2 RPG (22 décembre, branche `claude/guerre-secrete-rpg`, publié le 24 décembre avec l'accord de Gabin, encore à l'essai)** : agents à identité persistante, traits, niveaux, aptitudes, implants, stress, mise à terre, base à dix salles, Recrut-O-Matic, laboratoire, campagne de démonstration. Branche construite par-dessus la phase 1. Détails, contenu exact et liste de ce qui n'existe pas : `docs/CAMPAGNE-RPG.md`.
  - Escarmouche, multijoueur, spectateur : inchangés (80 parties de référence identiques). Le cerveau Rust n'a pas été modifié et ne joue pas la campagne.
  - Personnages redessinés le 23 décembre (`site/public/stick.js`, commun à tout le jeu) : corps de profil, un seul contour pour le torse, le bras et la jambe de devant, membres du fond derrière et plus sombres, coudes calculés à partir d'une longueur de bras fixe. Seul l'affichage change. À voir dans `/?studio=1`.
  - Difficulté réglée le 23 décembre sur l'IA qui anticipe : tableau et limites dans `docs/CAMPAGNE-RPG.md`. À confirmer par Gabin en jouant.

- **Campagne « Guerre secrète », phase 1 (20 décembre, branche `claude/guerre-secrete`, publié le 24 décembre avec l'accord de Gabin, encore à l'essai)** : écran d'accueil animé, menu principal (Guerre secrète, Escarmouche, Paramètres), création de campagne, quartier général, armurerie, recrutement, sauvegardes multiples dans le navigateur, missions de démonstration de 3 à 15 ennemis sur deux cartes (14 × 11 et 22 × 16), renforts. Branche construite par-dessus `claude/modes-rythme-realiste` (PR #26, pas encore fusionnée).
  - Moteur : section « MISSIONS » à la fin de `site/regles/regles.js`. Tout passe par `s.mission` ; sans lui, rien ne change (80 parties de référence identiques).
  - Campagne : `site/campagne/` (`missions.js` cartes et missions, `campagne.js` données et sauvegardes, `ia.js` adversaire, `interface.js` et `accueil.js` écrans), style dans `site/public/campagne.css`.
  - Tests : `site/tests/campagne.mjs` (3v3, 3v5, 5v10, 5v15, sous-effectif, renforts, sauvegarde), lancés par `npm test` et GitHub.
  - À décider : règles Ironman, mort des agents, limite d'agents possédés, actions des grandes équipes ennemies, chiens en campagne.

- **Rythme et tir réaliste (15 décembre, branche `claude/modes-rythme-realiste`, publié le 24 décembre, encore à l'essai)** : rythme rapide / moyen / lent pour le chronomètre (3, 5, 10 min) et le compteur de tours (20, 30, 40) ; mode « tir réaliste » où les armes à feu tirent à 360° dans un cercle de rayon égal à la portée (AK : 48 cases). Règles dans `site/regles/regles.js`, recopiées dans `cerveau/src/engine.rs`. Tests : `cerveau/js/test-modes.cjs`. Détails dans `docs/DECISIONS.md`.

- **Se rendre + Barry objets (15 décembre, branche `claude/abandon-ia-objets`, page d'essai avant fusion)** : bouton « Se rendre », Barry se rend seulement sans aucune chance, ne bloque plus devant mines et surveillances, chiens en trop (4 Nonos ou plus) corrigés. Détails dans `docs/DECISIONS.md`.

- **Objets, série 1 (14 décembre, branche `claude/objets-serie-1`, page d'essai avant fusion)** : 10 objets achetables (rubrique « Objets » de la boutique), utilisables en jeu avec choix de la cible, animations et pièges visibles sur la carte. Règles dans `site/regles/regles.js`, recopiées dans `cerveau/src/engine.rs`. Tests : `cerveau/js/test-objets.cjs` (51 scénarios, dont jetpack et surveillance, surveillance du double pistolet, lasso sur mine armée, lasso bloqué par un bouclier, jetpack puis action restante, taser en 1 contre 1, ceinture sur tir, poing et roquette mortels, outil refusé sur un véhicule, et parties au hasard avec objets comparées au moteur Rust) et `site/tests/objets-serveur.mjs` (serveur des salons). Décisions : voir `docs/DECISIONS.md`.

- **Les règles du jeu sont écrites à un seul endroit : `site/regles/regles.js`.** Le site (page, IA Omega du navigateur, serveur des salons en ligne) et l'IA Rust « cerveau » sont tous construits à partir de ce fichier. Mode d'emploi : `site/regles/LISEZMOI.md`.
- Le site est publié sur Vercel. Le projet Vercel est relié au dépôt GitHub (branche de production `main`, Root Directory `site`) : chaque branche poussée obtient une page d'essai (Preview). **Toute fusion dans `main` part en production.** Les Previews utilisent le stockage Blob `jb-online-salons-test`; la production garde `jb-online-salons`.
- Au déploiement, Vercel lance `bash construire-vercel.sh` : il installe Rust, compile le cerveau en WebAssembly (`node construire-cerveau.cjs` → `public/cerveau.wasm`, `public/cerveau-worker.js`), puis lance `node construire.cjs`, qui assemble `public/index.html`, `public/omega-410-worker.js` et `lib/engine.js` à partir de `site/regles/regles.js` et des gabarits `site/gabarits/`. Ces fichiers sont générés et ne sont pas dans Git.
- `site/build-reference/` garde la copie exacte de l'ancien site de production, pour comparaison.
- Tests automatiques (GitHub Actions, `.github/workflows/regles.yml`) à chaque push :
  - site : 80 parties de référence rejouées (`cd site && npm test`) ;
  - cerveau : compilation Rust, tests de règles et comparaison coup par coup du moteur Rust avec le moteur JS (`node js/verifier.cjs`), niveau normal gelé, et cerveau du site identique au programme du PC (`node js/test-partage.cjs`).
- L'IA Rust « cerveau » est dans `cerveau/`. Ses tables (armes, prix, zones, véhicules, caisses) sont générées depuis `regles.js` à la compilation. Les poids et parties enregistrées restent hors dépôt.
- L'ancien simulateur Python (`JerryBarry_V22.py`) et les anciens scripts de build sont archivés dans `archives/` : ils ne font plus foi.

## Cerveau : niveaux normal et difficile (13 décembre)

- Le cerveau a maintenant deux niveaux : `cerveau serve normal` (par défaut, celui du site local et de `match.cjs`) et `cerveau serve difficile`.
- **Le niveau normal est gelé** (`cerveau/src/normal/`, avec `styles.txt` et la réflexion 60,32,30 de `JOUER.bat`) : il sert de référence pour mesurer le niveau difficile. `node js/empreinte.cjs verifier` rejoue 4 parties enregistrées (296 demandes) et exige des réponses identiques ; GitHub refait ce contrôle.
- Le niveau difficile (`cerveau/src/difficile/`) part d'une copie du normal et est amélioré pas à pas, chaque changement mesuré dans l'arène.
- **Arène** (`cerveau/js/arene.cjs`) : parties BO5 en parallèle (une par cœur), par paires à camps échangés, écart et classement Elo avec intervalle de confiance. Le normal y est joué par `src/reference/`, copie exacte du normal avec une recherche 6 fois plus rapide (mêmes 296 réponses, vérifié aussi par GitHub).
- **Réglage automatique** (`cerveau/js/reglage.cjs`) : les 23 poids d'évaluation du difficile sont ajustés par parties entre variantes (méthode SPSA).
- `JOUER-DIFFICILE.bat` : jouer contre le niveau difficile sur le PC.
- **Sur le site** : le menu propose Cerveau (difficile), Cerveau (normal) et Oméga (facile). Le cerveau tourne dans le navigateur (WebAssembly), une copie par cœur du processeur, et chaque tour est partagé entre elles. Même réflexion que sur le PC (120,64,60 en difficile, 60,32,30 en normal) : rien n'est réduit, seul le temps dépend de l'ordinateur (moins d'une seconde par tour sur le PC de Gabin). `node js/test-partage.cjs` vérifie que les réponses sont celles du programme du PC.
- **Poids réglés (13 décembre)** : 500 essais de réglage automatique, gravés comme poids par défaut du difficile (`src/difficile/ai.rs`). Contre le normal : 148 matchs sur 200 (74 %), **+181 Elo** (−51 / +60) à la même réflexion 60,32,30.
- **Poids réglés + recherche 2 fois plus large** (120,64,60) : 89 matchs sur 100 (89 %), 282 manches sur 378, **+356 Elo** (−88 / +148). C'est la réflexion de `JOUER-DIFFICILE.bat`.
- Premières mesures (13 décembre, 48 parties chacune) : recherche 2 fois plus large +72 Elo (± 100, non significatif), recherche à 3 tours −28 Elo. Omega est trop faible pour servir de mesure (le normal gagne 8 matchs sur 8, 24 manches sur 25).

## Mode de jeu « Compteur de tours » (13 décembre)

- Au menu, « Mode de jeu » : **Chronomètre** (inchangé, par défaut) ou **Compteur de tours**. Le choix vaut pour Barry (cerveau difficile/normal, Oméga), les deux joueurs sur la tablette et les salons en ligne créés ensuite ; il est retenu par le navigateur.
- Compteur de tours : 40 au départ, −1 à la fin de chaque tour des attaquants ; à la pose de la bombe il repart à 40 et baisse à la fin de chaque tour des défenseurs. À 0 : défenseurs gagnants si la bombe n'est pas posée, explosion (attaquants gagnants) sinon. Le temps réel ne compte pas. Les deux valeurs se règlent dans « Paramètres avancés » (1 à 99).
- Moteur : `site/regles/regles.js` (`s.mode`, `s.tours`, `s.toursMax`, baisse dans `endTurn` après les éliminations, remise à la pose dans `plant`). Le serveur des salons reçoit le mode à la création (`options`) et n'applique plus le temps réel dans ce mode. Affichage : `site/gabarits/compteur-tours.js`.
- Les IA lisent le compteur comme un chronomètre (1 tour = 16 s, plafonné à 600 s), ce qui correspond à leur simulation (8 s par action) : pas de changement du cerveau Rust. L'arène IA contre IA du PC (`cerveau/js/arene.cjs`) reste en mode chronomètre.
- Tests : `site/tests/compteur-tours.mjs` (28 cas : baisses, pose et désamorçage au dernier tour, expiration, éliminations, manches, changement de camp, surveillance) et `site/tests/salon-tours.mjs` (salon en ligne avec un faux stockage : synchronisation, temps réel sans effet, reconnexion, manche suivante). Lancés par `npm test` et GitHub.

## Règle du 13 décembre : interdit de passer son tour

- On ne peut terminer son tour avant d'avoir joué ses 2 actions que si aucune de ses unités ne peut se déplacer (`canPass` dans `site/regles/regles.js`, `can_pass` dans `cerveau/src/engine.rs`). Le bouton « Terminer le tour » est grisé sinon ; le serveur des salons, Oméga et le cerveau refusent aussi. Évite les rounds où personne n'avance. Les 80 parties de référence et l'empreinte du normal ont été régénérées.
- Niveau difficile : en reprise sans kit, il va chercher le kit au sol puis désamorce (avant, il ne comptait que la distance entre le kit et la bombe, et tournait en rond). Test : `node js/test-kit.cjs`, lancé aussi par GitHub.

## Règle du 13 décembre : bombe et kit réservés à leur camp

- Seule l'attaque peut ramasser la bombe, seule la défense peut ramasser un kit (`objetDuCamp` dans `site/regles/regles.js`, `objet_du_camp` dans `cerveau/src/engine.rs`). Un kit tombé reste récupérable par la défense. Le contrôle Rust/JS est conforme ; les 80 parties de référence et l'empreinte du normal sont inchangées.

## Règle du 13 décembre : surveillance

- On ne peut plus mettre une surveillance dans une direction où un ennemi est déjà touchable (la surveillance n'est pas une attaque directe : avec le Double, elle faisait 2 dégâts d'un coup). Une surveillance ne tire que pendant le tour adverse. Écrit dans `site/regles/regles.js`, recopié dans `cerveau/src/engine.rs` ; test dans `cerveau/js/regles.cjs`. L'empreinte du niveau normal a été régénérée (521 demandes).

## Règles du 12 décembre (en production)

- Bouclier total sur ses 3 directions (sauf feu sous ses pieds et grenade derrière lui), chiens à 0 € et Nonos à 3 chiens, Minigun à 500 € avec paliers 1-2-3, Double à 2 dégâts en surveillance, feu du lance-flammes qui ignore l'armure, AWP bloquée seulement par un ennemi adjacent, tir à travers les alliés.

## Décision de direction

Le propriétaire souhaite améliorer l'aspect visuel et les outils de création de map sans quitter le web. La piste acceptée est Phaser + TypeScript pour le rendu et Tiled pour composer les cartes. Aucune migration n'a encore été codée.

## Plan validé en cours (12 décembre)

0. Sources Vercel complètes dans le dépôt, build vérifié (fait, fusionné dans `main`).
1. Projet Vercel relié au dépôt GitHub (fait).
2. Règles centralisées dans `site/regles/regles.js`, utilisées par le site, le serveur et le cerveau Rust, contrôlées par les tests (fait, en PR). Inventaire : `docs/INVENTAIRE-MOTEUR.md`.
3. Nouvel affichage Phaser + TypeScript servi sur `/v2`, à côté de l'ancien site (prochaine étape, sur accord du propriétaire).

## Limites connues

- La logique du moteur Rust reste une traduction du moteur JS : les tables sont générées automatiquement, mais un changement de *mécanique* (pas seulement un chiffre) doit être recopié dans `cerveau/src/engine.rs`. Le test `verifier.cjs` signale tout écart.
- Les textes d'aide affichés dans la page (descriptions des armes) sont écrits à la main dans `site/gabarits/index.html`.

Mettre cette page à jour après chaque changement de statut, décision ou livraison importante afin que chaque agent retrouve rapidement le contexte.

## 13 décembre — Effets tactiques en revue

Branche ui/effets-tactiques sur 476a9b1. Rendu du hangar classique, sans dépendance à la refonte Phaser. Vérifier le gabarit à la fusion des branches surveillance et inventaire.

La branche effets inclut main f545fc3, supprime le libellé de réaction et présente le résultat de manche et de match avec un effet distinct pour explosion et désamorçage.
La prévisualisation réunit les inventaires de la PR #10 et les animations de la PR #13 avec le compteur de tours de main (9e4b193).

## 13 décembre — Personnages articulés en essai

La branche ui/stickmen inclut la fiche de la PR #16 et la règle de la PR #17. Ouvrir /?studio=1 pour tester les poses et /?fiche=demo pour le duel local avec inventaire. Le jetpack est une option purement graphique de l’atelier. L’apostrophe dans le texte d’aide de la PR #17 est corrigée dans ce gabarit pour permettre le chargement du site.

Les chiens ont leur propre silhouette articulée et une fiche de transport à un emplacement. Tester les deux camps dans /?studio=1&chien=1 et la morsure suivie de la chute dans /?chien=demo (Mordre puis I7).

## 14 décembre — Fiche et personnages animés

Sur ui/stickmen, /?rpg=demo ouvre le plateau avec B2 équipé et les chiens des deux équipes. La fiche de l’unité active suit la pose du pion. Sur petit écran, seul cet exemple ouvre le tiroir au démarrage.

La punaise de la fiche s’applique à toutes les sélections jusqu’au retour au menu. « Équipement » rétablit le suivi, y compris pour les chiens.

## 14 décembre — Actualisation sur tablette

Le menu affiche la version du déploiement. Le bouton interroge /version.json sans cache puis propose une actualisation si la version a changé. Aucun rechargement en cours de partie.

## 14 décembre — Objets équipés et vol réutilisable en essai

Branche codex/sprites-steroide-vol. Les dix pictogrammes sont dans site/public/equipment.js. Les postures sont dans stick.js et les effets sur le plateau dans combat-fx.js. Le lien /?studio=1&effet=steroide montre le nouveau personnage et son coup de poing. Le sélecteur d’accessoires permet aussi de vérifier les autres objets. Pour le jetpack, les tests du serveur et du cerveau vérifient deux vols avec un exemplaire. Aucun changement de prix.

## 14 décembre — Équipements en essai

Branche codex/boutique-equipements. Le lien /?boutique=demo ouvre la boutique locale sans écraser une sauvegarde. Les cartes, la fiche et les effets de lancer partagent les SVG de public/equipment.js. L’atelier /?studio=1 permet de choisir les grenades et les deux plastrons.

## 15 décembre — Personnages et armes en essai

Branche codex/poses-stickman, basée sur la boutique unifiée. /?studio=1&arme=Double permet de comparer les poses et de changer de camp. Les dessins, points des mains et postures sont dans site/public/stick.js. Aucun changement de règles.
