# État partagé du projet

Mis à jour le 13 décembre 2026.

## Maintenant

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

## Règle du 13 décembre : interdit de passer son tour

- On ne peut terminer son tour avant d'avoir joué ses 2 actions que si aucune de ses unités ne peut se déplacer (`canPass` dans `site/regles/regles.js`, `can_pass` dans `cerveau/src/engine.rs`). Le bouton « Terminer le tour » est grisé sinon ; le serveur des salons, Oméga et le cerveau refusent aussi. Évite les rounds où personne n'avance. Les 80 parties de référence et l'empreinte du normal ont été régénérées.
- Niveau difficile : en reprise sans kit, il va chercher le kit au sol puis désamorce (avant, il ne comptait que la distance entre le kit et la bombe, et tournait en rond). Test : `node js/test-kit.cjs`, lancé aussi par GitHub.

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
