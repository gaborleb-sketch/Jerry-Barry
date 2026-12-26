# Décisions du projet

## 24 décembre 2026 — Nouvelle interface du 1 contre 1 (en test)

- Demande de Gabin : refaire toute l'interface du 1 contre 1 hors campagne, en suivant les consignes « interface qui ne fait pas générée par une IA ». Pas de fusion dans `main` sans son accord.
- **Idée retenue : l'écran prend la couleur du camp qui joue.** Bleu = Jerry, rouge = Barry, béton = personne (menu). Le noir marque ce qui est choisi, le blanc ce qu'on peut toucher, le jaune le geste attendu. Pas d'autre couleur en dehors du plateau. Écartées : l'affiche de match et la planche en carton.
- Deux polices livrées avec le jeu (`site/public/polices/`, licence libre OFL) : Protest Strike pour les titres, Barlow pour le reste. Rien sous 13 px. Phrases courtes, pas d'infos collées avec « · ».
- Téléphone : plateau, équipe et actions d'abord ; camp adverse, journal, comptes et légende plus bas.
- Aucune règle changée. Une reddition s'affiche enfin comme telle à la fin de la manche (avant : « Équipe adverse éliminée »).
- L'accueil, la campagne et ses combats gardent leur apparence : tout le style est limité à `body.duel`. Les fenêtres Règles et Nouveautés, communes aux deux, changent partout.

## 24 décembre 2026 — Mise en ligne de la Guerre secrète

- Accord explicite de Gabin : publier tout ce qui était sur la page d'essai (campagne phases 1 et 2, difficulté, personnages redessinés, rythmes, tir réaliste, retour en arrière). La refonte de l'interface n'en fait pas partie.
- Vérifié avant : salon à deux navigateurs en temps réel, reprise d'un salon et d'une partie locale commencés sur l'ancienne version.

## 15 décembre 2026 — Deux joueurs sur la tablette : retour en arrière et triche (phase de test)

- Demande de Gabin : un bouton pour annuler ses dernières actions et un panneau de triche en partie à deux.
- Seulement en partie locale à deux (`fresh(false)`) : jamais contre Barry, ni en ligne, ni en replay.
- Retour en arrière : une photo de la partie après chaque action de la manche. Le tour passe tout seul après 2 actions, donc on peut revenir sur le tour qui vient de se terminer. Le chronomètre ne recule pas (le compteur de tours, lui, revient avec la partie).
- Triche, pour l'équipe choisie : +500 € (comptés dans l'argent de départ du round, donc gardés si on annule les achats), +1 unité (10 au plus par équipe, placée dans la zone de départ en jeu), +1 action, soigner, armure lourde. Chaque triche est écrite dans le journal.
- Affichage : les personnages passent au-dessus des murs, caisses et véhicules, pour que leurs points de vie et leur armure restent visibles.

## 15 décembre 2026 — Rythme rapide / moyen / lent et mode « tir réaliste » (phase de test)

- Demande de Gabin : trois rythmes pour les deux modes de jeu, et un mode réaliste où le tir n'est plus limité aux 8 directions « comme la dame aux échecs ». En phase de test : page d'essai, pas de fusion dans `main` sans demande.
- **Rythme** : chronomètre 3 / 5 / 10 min pour poser et autant pour désamorcer ; compteur de tours 20 / 30 / 40 tours avant et après la pose. « Lent » = le réglage d'avant (10 min, 40 tours) et reste le choix par défaut ; il n'ajoute rien à l'état de la partie, donc les parties de référence et le niveau normal gelé ne changent pas. Les « paramètres avancés » du compteur restent possibles. Le choix vaut aussi pour les salons en ligne et est gardé au match suivant.
- **Tir réaliste** : option séparée (« Tir classique / Tir réaliste »), combinable avec les deux modes et les trois rythmes. Tir à 360° : une arme à feu peut viser toute case dans un **cercle** de rayon égal à sa portée (écart en largeur² + écart en hauteur² ≤ portée²). Précisé et confirmé par Gabin : l'AK (portée 4) couvre 48 cases ; pistolet 28, pompe 12, AWP 196. Conséquence acceptée : en diagonale pure, la portée est plus courte qu'en mode classique (2 cases pour une portée 3 ou 4). Une première version (carré de 7 × 7 pour une portée 3) était une erreur de compréhension. La ligne de tir va du centre du tireur au centre de la cible ; quand elle passe pile par un coin, elle se comporte comme une diagonale ordinaire. Murs, caisses, fumée et ennemis sur la ligne bloquent ; les alliés non, comme en ligne droite. Pour un tir aligné, le résultat est exactement celui d'avant.
- Demande de Gabin : en mode réaliste, **tout ce qui tire** passe à 360°. Lance-flammes : il vise toute case du cercle de 3 et brûle la ligne tireur → case visée, prolongée jusqu'au bord du cercle (arrêtée par un mur ou un obstacle, pas par les unités ni la fumée). Lasso : cercle de 3. Taser et couteau : les 8 cases voisines, déjà dans toutes les directions.
- Restent comme avant (à confirmer par Gabin) : surveillance (une direction = une ligne, pas tout un quart du plateau) et grenades (losange de 4 cases, déjà dans toutes les directions).
- Barry difficile comprend les tirs hors alignement (coups proposés et estimation des menaces). Le niveau normal est gelé : il joue ces tirs (le moteur les propose) mais estime encore les menaces en ligne droite. Oméga (facile) ne les cherche pas.
- Bouclier : un tir hors alignement est bloqué selon sa direction approchée (signe de l'écart en largeur et en hauteur), comme pour les autres attaques.

## 15 décembre 2026 — Se rendre, Barry ne bloque plus devant les pièges, chiens en trop

- **Règle (demande de Gabin) :** à son tour, une équipe peut se rendre (`abandon` dans `site/regles/regles.js`, bouton « Se rendre » avec confirmation, aussi en salon en ligne : action `surrender`). L'adversaire gagne la manche ; les unités en vie gardent leur équipement.
- **Barry se rend seulement sans aucune chance** (`sans_espoir` dans `cerveau/src/difficile/ai.rs`) : en attaque, même par le plus court chemin il ne peut plus poser à temps ET il ne peut plus éliminer la défense ; en défense, aucun kit ne peut atteindre la bombe à temps. Marge d'un tour (16 s) en sa défaveur. Le niveau normal (gelé) ne se rend jamais.
- **Barry ne bloque plus devant une mine :** ses trajets contournent mines (+8 cases) et barbelés (+2) ; quand la pose ou le désamorçage n'est plus possible à temps, la position vaut presque une défaite (évaluation ×0,25 hors de la tanh). Le calcul du temps restant suit l'horloge réelle de simulation (8 s par appel d'action). Sur la scène de Gabin (mine sur une entrée, surveillances sur l'autre), Barry pose à temps ; l'ancien attendait jusqu'à la fin.
- **Objets :** une unité dopée ou tasée n'est plus vue comme une menace de tir ; 4 nouveaux poids (garder un objet de soins, contrôle, pièges, mobilité) réglés par SPSA sur 119 essais : 0,075 · 0,108 · 0,033 · 0,064.
- **Mesure :** 100 parties nouveau Barry contre celui du site : 47 % des matchs, 49 % des manches, Elo −21 (±70) : pas de différence de force mesurable. 33 abandons sur 403 manches.
- **Objets dans la recherche :** sur 1 096 positions réelles, un tour avec objet était le meilleur selon Barry lui-même dans ~150 cas, mais jamais examiné (classé ~340e au premier coup d'œil, seuls les 32 premiers sont approfondis). Barry examine maintenant aussi les 2 meilleurs tours de chaque objet (8 au plus). Objets utilisés sur 16 parties : 35 → 61 ; force inchangée (100 parties contre le site : 50 %).
- **Choix de Gabin :** à force égale, garder la version qui utilise le plus d'objets (diversité). Un 2e réglage SPSA (120 essais) donnait 50 % mais seulement 34 objets utilisés : écarté. Outil d'analyse : commande `DIAG` du cerveau (meilleur tour avec objet contre meilleur tour).
- **Correction de règle (choix par défaut, à confirmer) :** la zone de départ n'a que 16 cases ; avec 4 Nonos ou plus, les chiens en trop ne sont plus créés. Avant, le dernier chien restait « vivant » hors de la carte (équipe impossible à éliminer, cerveau Rust qui plante).

## 14 décembre 2026 — Première série de 10 objets

- **Décision :** ajouter Dopant, Trousse de soins, Lasso, Barbelés, Mine, Caisse, Outil de brèche, Jetpack, Taser et Ceinture explosive (prix et effets : `OBJETS` et `utiliserObjet` dans `site/regles/regles.js`). Un objet prend une place d'accessoire, réservé aux humains, assuré à la mort comme les grenades.
- **Choix de Gabin :** Lasso à trajet libre (le trajet peut tourner, revenir vers le lanceur) ; une unité qui survit à une mine continue son déplacement ; dopé = seulement se déplacer et frapper au poing (ni grenade, ni objet, ni ramassage, ni don, ni pose, ni désamorçage) ; le taser coupe la surveillance tout de suite et un bouclier tourné vers l'attaquant le bloque.
- **Précisions de Gabin (après essai) :** l'outil de brèche ne retire pas les véhicules (seulement les caisses simples, barbelés et mines) ; la ceinture explose sur tout dégât mortel, quelle que soit la source (tir, poing, flammes, feu, roquette, grenade, mine, barbelés, autre ceinture), sauf le couteau ; un bouclier tourné vers le lanceur bloque le lasso (l'objet est utilisé) ; la caisse ne se pose ni sur un objet au sol ni sur la mallette (confirmé).
- **Choix par défaut (à confirmer) :** les explosions ne détruisent ni mines ni barbelés ; le dopé ne peut pas non plus utiliser le jetpack ni un autre objet  ; « voisin » = 8 directions sans mur entre les deux ; une case de pose doit être libre (pas de mur, caisse, unité, piège, ni case de la bombe ) ; le lasso vise en ligne dégagée comme un tir ; un coup de poing mortel rapporte la prime normale.
- **IA :** le cerveau Rust sait exécuter tous les objets (le moteur Rust est contrôlé coup par coup contre les règles, objets compris) ; la recherche du niveau difficile les envisage comme les autres coups, et sa boutique en achète un peu. Le niveau normal reste gelé : il n'en achète pas. Oméga (facile) n'achète ni n'utilise d'objets.

## 13 décembre 2026 — Niveau « cerveau difficile », le niveau normal gelé comme référence

- **Décision :** créer un niveau difficile, l'IA Rust la plus forte possible, sans toucher au niveau normal actuel.
- **Mise en œuvre :** le code du niveau normal est dans `cerveau/src/normal/` (gelé), le difficile dans `cerveau/src/difficile/`. Le moteur de règles (`engine.rs`) reste commun. Le serveur choisit le niveau au lancement (`cerveau serve normal|difficile`).
- **Contrôle :** `cerveau/tests/empreinte-normal.txt` garde toutes les réponses du niveau normal sur 4 parties ; `node js/empreinte.cjs verifier` doit donner 0 différence. Seul un changement de règles du jeu autorise à régénérer l'empreinte (`node js/empreinte.cjs generer`), dans la même pull request.
- **Suite prévue :** arène (centaines de parties difficile contre normal et contre Omega, score Elo), puis recherche plus profonde, correction des défauts connus, réglage automatique de l'évaluation, éventuellement un réseau de neurones.

## 12 décembre 2026 — Moderniser le rendu du jeu web par étapes

- **Décision :** garder le jeu dans le navigateur et faire évoluer progressivement le rendu vers Phaser + TypeScript; utiliser Tiled comme piste pour composer les maps.
- **Motif :** améliorer la map, les calques visuels, les animations, les contrôles et le mode spectateur sans abandonner le site jouable.
- **Contrainte :** conserver le moteur de règles comme référence partagée entre le site et l'IA. Le rendu ne doit pas réimplémenter les règles.
- **Portée actuelle :** direction choisie; migration non commencée. Construire une petite scène de preuve de concept avant de remplacer l'interface actuelle.
- **Réévaluation :** si la priorité devient un jeu natif/Unreal plutôt qu'un jeu web, comparer à nouveau les moteurs avant un portage.

## 12 décembre 2026 — Déploiement Vercel relié à GitHub

- **Décision :** le projet Vercel `jerry-contre-barry-online` est relié au dépôt GitHub. `main` est la branche de production, chaque autre branche reçoit une page d'essai.
- **Motif :** tester chaque changement sur une adresse séparée avant de toucher au vrai site.
- **Contrainte :** fusionner dans `main` revient à mettre en production : uniquement avec l'accord de Gabin. Les pages d'essai utilisent un stockage Blob de test distinct (`jb-online-salons-test`).

## 12 décembre 2026 — Règles écrites à un seul endroit

- **Décision :** les règles du jeu sont dans `site/regles/regles.js`, seule source. Le site (page, Omega, serveur) est construit à partir de ce fichier par `site/construire.cjs` ; l'IA Rust « cerveau » en tire ses tables à la compilation et son moteur JS d'entraînement le charge directement.
- **Motif :** changer une règle une fois et qu'elle s'applique partout ; dépôt public lisible par tout agent (Claude, ChatGPT/Codex).
- **Contrôles :** 80 parties de référence (site) et comparaison coup par coup Rust/JS (cerveau), lancés par GitHub Actions.
- **Conséquences :** l'ancien simulateur Python V2.2 (règles périmées) et les anciens scripts de build sont archivés. Le cerveau doit être utilisé depuis le dépôt.
- **Limite :** la logique Rust reste une traduction ; une nouvelle mécanique doit être recopiée dans `cerveau/src/engine.rs` (le contrôle signale tout oubli).

## 13 décembre 2026 — Cerveau Rust sur le site, à pleine puissance

- **Décision :** le site propose Barry au niveau difficile (par défaut), normal ou Oméga (facile). Le cerveau est compilé en WebAssembly (`cerveau/src/lib.rs`) et tourne dans le navigateur, sans serveur.
- **Pleine puissance :** une copie du cerveau par cœur (workers) ; chaque tour est partagé entre elles (`cerveau/js/partage.cjs`, demandes `PART`/`FIN` de `cerveau/src/session.rs`). Le choix est exactement celui du programme du PC, avec la même réflexion. Seul le temps de réflexion dépend de l'ordinateur du joueur.
- **Exactitude :** `node js/test-partage.cjs` (aussi lancé par GitHub) rejoue 296 demandes : réponses identiques à pleine réflexion. Le navigateur calcule exp/tanh avec une autre bibliothèque que Windows : quand deux tours sont presque à égalité, le choix peut rarement différer (1 réponse sur 296 à la réflexion réduite du test).
- **Normal du site :** joué par `src/reference/` (copie rapide exacte du normal gelé), qui sait partager sa réflexion ; le normal gelé lui-même n'est pas modifié.
- **Origine :** reprend le travail de la PR #7 (Codex : cerveau dans un worker, adaptateur, compilation sur Vercel), adapté aux deux niveaux, ainsi que sa règle de surveillance (ci-dessous).

## 13 décembre 2026 — La surveillance n'est pas une attaque directe

- **Décision (Gabin) :** impossible de mettre une surveillance dans une direction où un ennemi est déjà touchable ; une surveillance ne se déclenche que pendant le tour adverse.
- **Motif :** avec le Double (2 dégâts en surveillance), surveiller un ennemi déjà en vue revenait à une attaque à 2 dégâts pour 1 action ; l'IA s'en servait.
- **Origine :** commit de Codex (PR #7), repris dans la PR #14.

## 13 décembre 2026 — Interdit de passer son tour

- **Décision (Gabin) :** on ne peut terminer son tour avant d'avoir joué ses 2 actions que si aucune de ses unités ne peut se déplacer.
- **Motif :** éviter les situations où personne n'avance.
- **Où :** `canPass()` dans `site/regles/regles.js` (bouton, serveur des salons, Oméga) et `State::can_pass` dans `cerveau/src/engine.rs` (le contrôle Rust/JS compare les choix). La fin automatique quand les actions sont épuisées et les sécurités d'Oméga (fin de tour si son coup est refusé) sont inchangées.

## 13 décembre 2026 — Bombe et kit réservés à leur camp

- **Décision (Gabin) :** la bombe ne peut être ramassée que par l'attaque et le kit de désamorçage que par la défense. Un kit tombé au sol (porteur éliminé) peut toujours être ramassé par la défense.
- **Motif :** une partie perdue parce que l'attaque avait volé le kit ; la bombe et le kit sont propres à chaque équipe.
- **Où :** `objetDuCamp()` dans `site/regles/regles.js` (utilisé par `pickup`, le bouton « Ramasser », le serveur des salons et Oméga) et `State::objet_du_camp` dans `cerveau/src/engine.rs`. Tests dans `cerveau/js/regles.cjs`.

## 13 décembre 2026 — Mode de jeu « Compteur de tours »

- **Décision (Gabin) :** à la création d'une partie, choix entre le chronomètre actuel (inchangé) et un compteur de tours : 40 tours des attaquants pour poser, puis 40 tours des défenseurs pour désamorcer (réglables). Le compteur ne baisse qu'à la fin d'un vrai tour du camp sous pression.
- **Motif :** donner de la profondeur stratégique et limiter le camping : la pression change de camp à la pose, et le temps de réflexion ne pénalise plus personne.
- **Où :** règle dans `site/regles/regles.js` (seule source) ; le mode est stocké dans l'état de la partie, donc suivi par le serveur des salons, les reconnexions, le spectateur et les manches suivantes. Les conditions de victoire existantes gardent leur priorité : une pose, un désamorçage ou une élimination pendant le dernier tour passe avant l'expiration.
- **Limite :** le cerveau Rust n'a pas de mode « tours » à lui ; il reçoit le compteur traduit en secondes (16 s par tour), cohérent avec sa simulation.


## 13 décembre — Effets de combat côté navigateur

La vue consomme une seule fois chaque objet événement. Elle regroupe les pertes par case et par lot de rendu, avec le détail armure et PV si les deux états existent. Les minuteries d'affichage restent indépendantes du moteur.

## 13 décembre — Silhouette A

Le plateau et l’atelier utilisent le même personnage SVG articulé. Le moteur fournit les événements et les états des unités. Les animations ne retardent pas les actions. Aucun équipement de démonstration n’est ajouté aux règles.

## 14 décembre — Portrait de la fiche

La fiche réutilise le modèle du plateau et reçoit les mêmes poses à chaque image. Elle lit l’inventaire courant et conserve les restrictions de sélection de la partie.

## 14 décembre — Version du site

La construction attribue le même horodatage UTC à la page, au manifeste de version et aux liens JS et CSS du gabarit. L’actualisation reste volontaire et conserve les paramètres du lien.

## 14 décembre 2026 — Jetpack réutilisable et Stéroïde

Le jetpack reste dans son emplacement après chaque vol. Chaque vol coûte toujours une action et respecte la portée, les restrictions de déplacement et les effets à l’atterrissage déjà en vigueur. Les transferts et les pertes d’équipement restent inchangés.

Le nom affiché devient « Stéroïde ». La clé Dopant reste stable pour les salons, le codec Rust et les replays. Le rendu reprend le même dessin SVG en boutique, sur la fiche et au sol. La caisse utilise le fichier de la carte.

## 14 décembre 2026 — Boutique unifiée

La rubrique Équipements regroupe visuellement les armures, les accessoires et les objets. Leurs tables restent distinctes dans le moteur pour conserver leurs identifiants. Le nombre d’emplacements et les prix sont inchangés. Le plastron représente les points d’armure restants.

## 20 décembre 2026 — Campagne « Guerre secrète », phase 1 (en test)

- **Décision (Gabin) :** ajouter une campagne solo à côté de l'escarmouche, sans toucher à l'équilibrage compétitif. La phase 1 pose seulement les fondations : accueil, menus, quartier général, sauvegarde, missions asymétriques de démonstration.
- **Un seul moteur :** une mission est un combat ordinaire avec un bloc `s.mission` dans l'état (carte, zones, renforts, conditions de fin, camp du joueur). Sans ce bloc, tout se comporte comme avant.
- **Cerveaux d'escarmouche non réutilisés en campagne :** le cerveau Rust et Oméga sont construits pour la carte 17 × 17, cinq unités et la bombe. La campagne a sa propre IA (`site/campagne/ia.js`), déterministe, avec les mêmes noms de niveaux (facile, normal, difficile). Elle réutilise les évaluations de tir et de déplacement du moteur.
- **Extensions prévues :** `u.mods` (dégâts, portée, déplacement, PV par unité) pour les aptitudes, équipements et implants ; `mission.actions` pour un nombre d'actions différent par camp ; `CONDITIONS_MISSION` pour de nouveaux objectifs ; `MIGRATIONS` pour faire évoluer les sauvegardes.
- **Réglages provisoires, dans `Campagne.CONFIG` :** recrue à 200 €, 12 agents au maximum, agent éliminé de retour au QG au pistolet, Nonos et Kit absents de l'armurerie, primes des missions.
- **Deux actions par tour pour chaque camp,** même à 15 ennemis, comme dans les règles actuelles.

## 22 décembre 2026 — Campagne « Guerre secrète », phase 2 RPG (en test)

- **Décision (Gabin) :** ajouter une couche RPG complète à la campagne, sur une branche expérimentale, sans rien changer à l'escarmouche ni au multijoueur.
- **Effets en données :** traits, aptitudes, implants et modifications partagent un seul vocabulaire (`site/campagne/effets.js`). Moteur, IA, prévisions de dégâts et descriptions lisent la même source.
- **Actions en plus = actions personnelles :** l'équipe garde 2 actions par tour. Une action gagnée n'appartient qu'à celui qui l'a gagnée, avec un plafond, pour éviter les tours sans fin.
- **Aucun hasard en combat.** Le tirage à graine sert seulement aux recrues, aux visages, aux missions et aux événements.
- **Limite d'agents :** 10 au lieu de 12 en phase 1. Un agent mort l'est pour de bon (interrupteur « Mort permanente »).
- **Une partie de la phase 1 est convertie** à l'ouverture ; l'original est copié à part au premier enregistrement.
- **Laboratoire :** travaille sur une campagne à part, jamais enregistrée.
- **Personnages (demande de Gabin, 23 décembre) :** aucun bras ne doit barrer le corps. Seule exception : l'avant-bras levé devant les yeux quand le personnage est ébloui. Les mains se règlent par arme dans `poses` ; les coudes se placent seuls.
- **Difficulté (demande de Gabin, 23 décembre) :** l'IA qui anticipe fait foi, pour l'ennemi à toutes les difficultés comme pour les mesures. Facile, Normal et Difficile changent la force de la troupe. Deux valeurs du cahier des charges sont ajustées, comme il le permet : 3 PV au lieu de 2 pour les agents du joueur, 3 tours pour relever au lieu de 2. Réglables dans le laboratoire. Chiffres : `CAMPAGNE-RPG.md`.
- **Relations (demande de Gabin, 22 décembre) :** six liens nés d'événements réels, un petit effet chacun, jamais d'obligation. Les seuils ont été abaissés après mesure : aux premières valeurs, l'amitié apparaissait 1 fois en 336 missions et la rivalité jamais.

## 25 décembre 2026 — Combat au doigt sur téléphone (en test)

- **Demande de Gabin :** tout avoir à portée de doigt sans descendre, et se déplacer en glissant, comme dans 2048.
- **Une glissade = une case.** L'action part quand on lève le doigt : la case visée s'affiche avant, et revenir au point de départ annule. Toucher une case marche toujours.
- **Pas d'action dépensée par erreur :** une glissade faite pendant l'animation ne peut que continuer le déplacement en cours. Après la dernière case, il faut attendre un court instant (0,7 s) avant d'entamer l'action suivante.
- **La glissade suit l'action choisie :** déplacement, ligne à surveiller (8 directions), côté du bouclier (4 directions), ennemi visé.
- **L'agent joué en dernier est déjà choisi** au début du tour.
- **Le moins utile est dans « Plus » :** donner, fiche de l'agent, camp adverse, objets au sol, journal, comptes, se rendre.
- **Aucune règle du jeu ne change.** La disposition sur ordinateur ne bouge pas.

## 25 décembre 2026 — La même interface dans tous les modes (en test)

- **Demande de Gabin :** l'interface de l'escarmouche partout, « vraiment tous » les modes, puis publication.
- **Un seul écran de combat.** Les missions passent par `combat()` et `enPoche()` de `duel.js`, comme l'escarmouche. Ce qui change en mission : tour et ennemis restants à la place du score, objectif de la mission, noms des agents, stress, pas d'argent ni de chronomètre.
- **Couleurs, un rôle chacune :** fond bleu ou rouge = camp qui joue (ou camp de la campagne), blanc = se touche, noir = choisi, jaune = geste attendu, béton = menus neutres. La rareté d'un agent se lit au nombre de losanges, pas à une couleur.
- **Zoom** sur les cartes dont les cases sont trop petites pour le doigt (moins de 27 px). Vue entière pendant le tour adverse.
- **Un appui de moins :** « Relever » et les objectifs agissent tout de suite quand une seule cible est possible.
- **Fenêtres du jeu** à la place des fenêtres du navigateur dans la campagne et pour la ceinture explosive.
- **Correction, introduction de la campagne :** si tous les agents sont blessés, on peut attendre une semaine ; s'il en manque, la direction envoie des volontaires. Avant, la campagne restait bloquée. Hors introduction, rien ne change.

## 25 décembre 2026 — Essai d'un plateau 15 × 15 (en test)

- **Demande de Gabin :** des cases plus grandes sur téléphone, en retirant les cases du fond sans influencer le jeu.
- **On retire une rangée sur les quatre côtés**, pas seulement deux : le plateau reste carré, et sur un téléphone c'est la largeur qui limite la taille des cases (environ +13 %).
- **Ce qui ne bouge pas :** murs, portes, véhicules, sites, mallette, et les distances entre eux.
- **Ce qui change :** trois caisses du bord disparaissent ; la zone de départ de la défense près de A descend d'une case, celle de l'attaque près de A se décale d'une case vers la gauche. Toujours 16 cases par camp.
- **À décider par Gabin après essai :** garder le choix, passer tout le monde en 15 × 15, ou revenir en arrière. L'équilibre attaque / défense n'a pas été mesuré.

## 25 décembre 2026 — La caméra devient un réglage

- **Avis de Gabin après essai :** la caméra est « un peu galère ». Elle reste possible, mais comme réglage.
- **« Entière » par défaut** : le plateau s'affiche en entier, comme avant. « Rapprochée » se choisit dans le menu de partie, et le téléphone s'en souvient.
- **En vue rapprochée :** un doigt joue, deux doigts regardent, la mini-carte montre tout le monde, une flèche signale un ennemi hors de vue qui peut tirer.

## 25 décembre 2026 — Très grande carte : marcher ensemble, se battre par morceaux (en test)

- **Demande de Gabin :** voir ce que donnerait une carte beaucoup plus grande pour l'histoire.
- **On ne traverse pas 36 cases agent par agent.** Tant que personne ne t'a vu, un toucher fait marcher toute l'équipe et rien ne coûte d'action.
- **Les ennemis attendent en groupes.** Un seul groupe se bat à la fois, sauf si un tir en réveille un autre. Le combat garde donc sa taille habituelle.
- **Pas de surprise :** les cases vues par l'ennemi sont rouges, l'équipe s'arrête avant d'y entrer, et tu joues en premier si tu es repéré.
- **On ne conduit pas la caméra :** elle suit l'équipe, puis se cale sur le combat.

## 25 décembre 2026 — Bâtiment en salles : une salle, un écran (en test)

- **Demande de Gabin :** ne pas voir tout le terrain lui paraît étrange. Essayer des salles de 12 × 12 et de 10 × 10 reliées par des portes.
- **Une salle tient toujours entière à l'écran**, donc pas de caméra. Un grand lieu est fait de plusieurs salles.
- **On passe une porte tous ensemble, au calme seulement.** Portes fermées tant qu'il reste un garde, et on ne laisse pas un agent à terre.
- **Le joueur commence** en entrant dans une salle gardée, et les gardes sont placés loin des portes.
- **Le plan annonce les gardes et les objectifs :** choisir son chemin est une vraie décision. Par le hall, c'est court mais gardé ; par la réserve, plus long avec de petits combats.
- **Blessures, armures et objets suivent l'équipe.** Une salle quittée reste comme on l'a laissée.
- **À décider par Gabin après essai :** 12 × 12 ou 10 × 10, et salles ou très grande carte.

## 25 décembre 2026 — Règles pour dessiner une carte de combat (en test)

- **Demande de Gabin :** se renseigner sur les bonnes cartes d'escarmouche, puis refaire les salles autour d'une bombe à poser, avec un centre qui compte et des points d'intérêt, en 12 × 12 et en 10 × 10.
- **Sources :** surtout Counter-Strike (wiki de Valve) et les jeux de figurines (Goonhammer), lues par extraits. Peu de choses existent sur le tour par tour : les règles ci-dessous sont une adaptation.
- **Un centre qui compte :** il coupe la vue, et c'est là que se trouve ce qu'il y a à prendre.
- **Toujours deux chemins séparés au moins** entre deux portes, et entre une porte et l'objectif. Aucune case ne suffit à tout bloquer.
- **Pas de longue ligne droite à découvert :** 8 cases au plus en 12 × 12, 6 en 10 × 10.
- **Un abri près de chaque porte**, et des abris au centre qui protègent d'un côté, jamais de tous.
- **Le site de la bombe a deux portes, plus un accès réservé aux renforts.** Il est dessiné au sol.
- **Poser la bombe ne finit pas la mission :** l'attaquant devient défenseur pendant 3 tours. Les renforts entrent par la porte la plus éloignée de l'équipe.
- **Le détour rapporte :** le hall est court mais le plus gardé ; l'autre chemin donne gilets, soins et alarme coupée.

## 25 décembre 2026 — Cartes d'essai du 1 contre 1 et éditeur de terrain (en test)

- **Demande de Gabin :** avant de refaire les cartes de l'histoire, des cartes d'essai pour le 1 contre 1 contre le bot ; puis pouvoir construire son propre terrain.
- **Deux plans, deux tailles :** le Carrefour (les sites en vis-à-vis, le centre entre les deux) et les Trois Voies (l'attaque d'un côté, la défense de l'autre, trois couloirs). Le Hangar ne change pas.
- **L'équilibre se mesure :** le bot joue contre lui-même. Une première version donnait 23 à 36 % des manches à l'attaque, parce que la défense partait à une case des sites. En la reculant à 3 ou 4 pas, on arrive entre 52 et 65 %.
- **Repères retenus :** attaque à 5 à 7 pas de son site, défense à 3 ou 4, au moins 6 pas entre les camps, et les départs ne se voient pas.
- **Un terrain de joueur est libre mais jouable :** sites, départs et mallette existent toujours, on ne fait que les déplacer. Rien ne se chevauche et tout est accessible, sinon la partie ne se lance pas. Le reste (équilibre, lignes de vue) est laissé au joueur, l'éditeur donne seulement les distances.
- **Barry reçoit le plan entier** à chaque tour au lieu d'être entraîné sur une carte : il calcule ses chemins sur le terrain qu'on lui donne.

## 25 décembre 2026 — La Place : une carte ouverte, un seul départ par camp (en test)

- **Avis de Gabin sur le Carrefour et les Trois Voies :** le milieu libre lui plaît, mais c'est trop fermé. Il veut un seul départ par camp, face à face, pour que rien n'indique vers quel site on va.
- **Précision de Gabin :** les départs sont dans deux coins opposés, l'attaque en haut à gauche, la défense en bas à droite. Deux premières versions (haut et bas, puis gauche et droite) ont été remplacées.
- **Miroir exact le long de la diagonale :** A et B, vers les deux autres coins, sont à la même distance de chaque départ. Un nombre impair de cases (13 ou 11) met la mallette pile au centre.
- **Aucun mur :** des caisses seulement, un véhicule casserait le miroir. Elles coupent aussi les diagonales entre les départs, pour qu'aucun tir à longue portée ne parte dès le début.

## 25 décembre 2026 — Drapeaux et armure du milieu (en test)

- **Demande de Gabin :** une raison de rester au milieu, avec une armure à la place de la mallette, et une deuxième façon de gagner : un drapeau dans un des départs de chaque camp, à ramener dans un des siens. Barry difficile doit savoir y jouer. L'essai se fait sur sa carte, Terrain 1.
- **Le drapeau gagne la manche, pas le match :** comme la bombe. À confirmer par Gabin.
- **Gestes :** voler et sauver un drapeau ne coûte pas d'action, il suffit de passer dessus. Un chien ne peut pas. Porteur mort, drapeau à terre.
- **L'armure revient**, sinon le milieu ne servirait qu'une fois, comme la mallette. Un délai de 6 tours au lieu de 3 a été essayé : il n'équilibre pas mieux, on garde 3.
- **Le risque de drapeau se compte à part dans le bot :** au début, il s'ajoutait à la note de la position. Avec la bombe posée, cette note était déjà au maximum, et Barry laissait rentrer un voleur qu'il pouvait abattre. Maintenant ce risque réduit la note finale. Au placement, il laisse aussi quelqu'un dans le départ où est son drapeau.
- **Facile et Normal n'y jouent pas :** Normal est gelé, et Facile ne verrait pas les drapeaux. Mieux vaut l'interdire que laisser gagner sans adversaire.

## 26 décembre 2026 — Le drapeau devient une option, l'armure du milieu est abandonnée

- **Décision de Gabin :** la partie normale reste avec la bombe et la mallette. Le drapeau sera peut-être une condition de victoire dans l'histoire, ou une possibilité dans les réglages du début de partie.
- **Fait :** le réglage « Drapeaux » reste, coupé par défaut partout. L'armure n'est plus proposée. Son code reste inactif dans les règles, il ne change rien aux parties.

## 26 décembre 2026 — Poser ses objets avant la manche, à tour de rôle (à l'essai)

- **Demande de Gabin :** pouvoir poser dans sa moitié du terrain, avant la manche, tout ce qui se pose : mines, barbelés, caisses.
- **Décision de Gabin, après un premier essai où la pose était cachée :** les camps posent chacun leur tour, et chacun voit ce que l'autre pose.
- **Choix faits pour l'essai :** un objet à la fois, l'attaque commence, un objet posé ne se reprend pas, on peut garder le reste. Les agents se placent après, en secret. La pose ne coûte aucune action. La campagne n'est pas concernée.

## 26 décembre 2026 — Poser partout sauf chez l'adversaire, et essai d'un terrain en hauteur

- **Décision de Gabin :** poser dans sa seule moitié gênait surtout son propre camp. Chacun pose maintenant partout, sauf dans les 5 premières lignes de l'adversaire. Cela remplace la règle « sa moitié ».
- **Choix fait pour l'essai :** quand les départs adverses ne sont pas tous sur le même bord (haut ou bas), les 5 lignes n'ont pas de sens ; on interdit alors les cases proches de ses départs.
- **Demande de Gabin :** regarder ce que donnerait un terrain en hauteur.
- **Choix faits pour l'essai :** une carte à part, la butte, une case de portée en plus d'en haut, montée par deux rampes. À garder, changer ou retirer après essai.
- **Décision de Gabin, le même jour :** des escaliers aussi sur les côtés de la butte, et des buttes et escaliers à poser dans l'éditeur de terrain.

## 26 décembre 2026 — Les objets restent d'une manche à l'autre et avantagent leur camp (à l'essai)

- **Demandes de Gabin :** les caisses et barbelés posés restent aux manches suivantes ; les barbelés avantagent celui qui les a mis ; Barry s'équipe pour les enlever quand il en voit beaucoup.
- **Choix faits pour l'essai :** la règle vaut aussi pour les mines. Un piège ne touche que le camp d'en face. Le terrain n'est pas retourné, les équipes changent de bout ; la règle des 5 lignes s'applique de nouveau à chaque manche, donc un objet trop près du nouveau départ adverse est retiré, sans remboursement. Les caisses et véhicules du décor détruits reviennent à chaque manche.

## 26 décembre 2026 — Types d'obstacles : trous et boue (à l'essai)

- **Demande de Gabin :** des obstacles distingués par couleur, comme dans les jeux Star Wars, et des terrains difficiles, à mettre dans l'éditeur.
- **Choix :** rouge = mur (ni passer ni tirer, indestructible) ; jaune = caisse, véhicule (ni passer ni tirer, destructible) ; violet = trou (pas passer, tirer oui, indestructible) ; boue = passer en comptant double.
- **Les couleurs restent dans l'éditeur et les règles.** Sur le plateau, le rouge et le bleu désignent déjà les camps : là, c'est le dessin qui fait reconnaître l'obstacle.
- **À décider plus tard :** buisson (on y entre, il cache), vitre (on voit, un tir la casse).
- **Décision de Gabin, le même jour :** les barbelés n'arrêtent pas l'agent qui marche dedans. Il perd 1 PV et continue, comme avant.
