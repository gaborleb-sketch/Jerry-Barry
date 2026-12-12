# Inventaire du moteur de règles

État au 12 décembre 2026, mesuré sur la sortie du build de production (`site/build-reference/`).

## Où sont écrites les règles aujourd'hui

| Copie | Fichier | Qui l'utilise | Contenu |
| --- | --- | --- | --- |
| 1. Page web | `site/public/index.html` | navigateur : partie locale, IA de secours, surlignages, aperçus en ligne | 71 fonctions de règles mélangées à environ 210 fonctions d'affichage (282 fonctions en tout) |
| 2. Worker Omega | `site/public/omega-410-worker.js` | IA Omega dans le navigateur (recherche) | les mêmes règles, plus environ 150 fonctions d'IA de plusieurs générations (m9, e3, a3, exp, v2, om410, tour, evo…) |
| 3. Serveur | `site/lib/engine.js` | `api/room.js` et `api/realtime.js` : arbitre des salons en ligne | les mêmes règles, plus l'API `game(initial)` → `get`, `apply(équipe, action)`, `advance`, `resetRound`, `events`, `trace`, `legalPaths` |
| 4. Scripts de build | `site/harmonise.cjs`, `balance.cjs`, `equilibrage.cjs`, `regles1212.cjs` | build Vercel | équilibrages et nouvelles règles appliqués **par remplacement de texte** sur les copies 1 à 3 |
| 5. Simulateur Python | `ia/JerryBarry_V22.py` | entraînement PyTorch local | moteur JS intégré dans le fichier Python, exécuté par Node. **Périmé** : Roquettes à 700 €, Minigun à 350 €, sans les règles du 8 et du 12 décembre |
| 6. IA Rust « cerveau » | `C:\JerryBarryIA\cerveau` (hors dépôt) | IA locale | portage en Rust. D'après `PROJECT-STATUS.md`, il a été vérifié sans différence avec le moteur JS. Non visible depuis le dépôt |

En ligne, le serveur (copie 3) arbitre la partie. Le navigateur reçoit l'état et se sert de sa propre copie des règles (copie 1) pour afficher les cases accessibles, les portées et les aperçus.

## Écart mesuré entre les copies JS (1, 2 et 3)

Analyse syntaxique des trois fichiers compilés (`acorn`) :

- **61 fonctions sur 71 sont identiques au caractère près** : déplacement, tir, dégâts, bouclier, explosions, feu, surveillance, bombe, économie, assurance, fin de tour…
- Les **62 variables de règles** (armes, prix, carte, murs, véhicules, zones, mallette, chronos…) sont identiques.
- Fonctions qui diffèrent :
  - affichage seulement : `render`, `groundPanel`, `shotRange`, `showLedger` (page web) ;
  - `throwGrenade` (page web) : ajoute l'animation du lancer, sans effet sur les règles ;
  - `collectCash` : seul un `;` diffère ;
  - `aiStep` (IA de secours) : la page web vérifie le résultat de `collectCash` avant de s'arrêter, le serveur ne le fait pas. Cette IA n'est pas utilisée en ligne ;
  - `nextShop` / `prepareRound` / `shopReset` : la sauvegarde qui permet d'annuler les achats (`shopOrigin`) n'existe pas dans le worker, et la page web l'efface aussi pour l'équipe B ;
  - `showLedger` : le texte « chien +25 € » est périmé dans le serveur et le worker (affichage seulement, la règle dit 0 €).
- Le moteur est **déterministe** : pas de `Math.random`. `Date.now()` ne sert qu'à l'horodatage des animations.
- Dans la page web, deux chemins mènent à un `/omega-worker.js` qui n'existe pas : c'est du code mort.

Conclusion : les copies JS ne divergent pas vraiment, elles sont **dupliquées**. Le risque vient du maintien de 3 copies, plus 4 scripts qui les modifient par remplacement de texte.

## Filet de sécurité : parties de référence

`site/tests/parties-reference.mjs` joue 80 parties pseudo-aléatoires avec une graine fixe, sur l'API du serveur (44 276 actions acceptées, 169 manches, 8 matchs complets). Toutes les armes, les quatre grenades, la pose et le désamorçage de la bombe, la mallette, la surveillance, les transferts et le chrono sont exercés. Des actions illégales sont aussi tentées. Après chaque action, une empreinte de l'état, des événements et des refus est calculée, puis enchaînée avec des points de contrôle toutes les 25 actions.

```bash
node site/tests/parties-reference.mjs verifier
```

Contrôle : passer le prix du Minigun de 500 € à 450 € fait échouer 37 parties sur 80.

## Découpage proposé

### Étape A — une seule source, sans changer l'architecture (faite le 12 décembre 2026)

1. `site/regles/regles.js` : **le seul endroit** où les règles sont écrites (les 62 variables et les 61 fonctions communes), avec les équilibrages des 8 et 12 décembre déjà intégrés.
2. Les copies 1, 2 et 3 deviennent des gabarits avec un marqueur. Le build y insère `regles.js`. Chaque copie garde seulement ce qui lui est propre : l'affichage pour la page web, l'IA pour le worker, l'API `apply` pour le serveur.
3. Les petites différences listées plus haut passent par des points d'accroche (« crochets ») : animation du lancer, annulation des achats. Pour chacune, on garde le comportement actuellement utilisé à cet endroit.
4. `harmonise.cjs`, `balance.cjs`, `equilibrage.cjs` et `regles1212.cjs` sortent du build (conservés dans `archives/`).
5. Vérifications : parties de référence identiques. Le worker est aussi testé sur des positions fixes : mêmes coups choisis par Omega avant et après. Enfin, une page d'essai jouée dans un navigateur sans interface, sans erreur.

### Étape B — un vrai module pour le nouvel affichage

`site/regles/` exporte une API sans état global : `nouvellePartie`, `appliquer`, `actionsLegales`, `portee`, `degatsProchainTir`, `objetsAuSol`… Il est accompagné de types TypeScript (`.d.ts`). Le nouvel affichage Phaser (objectif 3) n'utilise que ce module. Le serveur passe dessus ensuite. La page web et le worker actuels peuvent rester sur l'étape A tant que l'ancien site existe.

### IA Rust et simulateur Python

- **Rust** : le générateur exporte aussi un jeu de vecteurs de conformité (état initial, actions, états complets attendus). `cargo test` les rejoue dans le cerveau. Il faut que le dossier `cerveau` soit accessible : dans le dépôt, ou via Remote Control.
- **Fait :** le cerveau lit `regles.js` (tables Rust générées, moteur JS d'entraînement chargé depuis la source) et `js/verifier.cjs` contrôle le moteur Rust coup par coup. Le Python V22 est archivé.
- **Python V22** (ancienne analyse) : il lance déjà Node. Il suffit de lui faire charger le moteur commun au lieu de sa copie intégrée. Attention, cela **change les règles de son entraînement**, qui deviennent celles du 12 décembre. Sinon, on l'archive.
