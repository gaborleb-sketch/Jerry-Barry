# Règles du jeu : source unique

`regles.js` est **le seul endroit** où les règles de Jerry contre Barry sont écrites : carte, armes, prix, économie, déplacements, tirs, dégâts, bouclier, grenades, bombe, chrono, assurance…

## Qui utilise ce fichier

`node construire.cjs` (lancé aussi par Vercel à chaque déploiement) insère `regles.js` à la place du marqueur `/*@@REGLES@@*/` dans les trois gabarits :

| Gabarit | Fichier produit | Rôle |
| --- | --- | --- |
| `gabarits/index.html` | `public/index.html` | la page de jeu (affichage, partie locale, aperçus en ligne) |
| `gabarits/omega-410-worker.js` | `public/omega-410-worker.js` | l'IA Omega dans le navigateur |
| `gabarits/engine.js` | `lib/engine.js` | le serveur qui arbitre les salons en ligne (`api/room.js`) |

L'IA Rust `cerveau/` utilise aussi ce fichier :

| Utilisateur | Comment |
| --- | --- |
| `cerveau/js/engine.cjs` | moteur JS d'entraînement et de vérification : charge `regles.js` dans `cerveau/js/gabarit-moteur.cjs` |
| `cerveau/build.rs` | à la compilation, `cerveau/js/regles-rust.cjs` lit `regles.js` et génère les tables Rust (armes, prix, armures, économie, zones, véhicules, caisses) |
| `cerveau/js/jouer.cjs` | sert la page de jeu construite depuis les gabarits, avec la boîte « CERVEAU — pourquoi » |

La *logique* du moteur Rust (`cerveau/src/engine.rs`) reste une traduction : si tu changes une mécanique (pas seulement un chiffre), recopie-la dans `engine.rs`, puis `cd cerveau && cargo build --release && node js/verifier.cjs` doit afficher 0 différence. Si une arme, un accessoire ou une armure est ajouté ou retiré, `regles-rust.cjs` s'arrête avec un message : il faut alors adapter le cerveau.

Les fichiers produits ne sont pas enregistrés dans Git : ils sont toujours reconstruits depuis `regles.js`. Les gabarits ne contiennent **aucune règle**, seulement l'affichage, l'IA ou l'API propres à chacun.

## Changer une règle

1. Modifier `regles.js`.
2. `cd site && npm test` : reconstruit le site et rejoue les 80 parties de référence.
   - Si tu changes volontairement une règle, des écarts sont attendus. Régénère alors la référence avec `node tests/parties-reference.mjs generer` et enregistre le nouveau `tests/parties-reference.json` dans la même pull request.
   - Si tu ne voulais rien changer aux règles (nettoyage, renommage…), il ne doit y avoir **aucun** écart.
3. Si c'est une mécanique (pas seulement un chiffre), la recopier dans `cerveau/src/engine.rs` (voir plus haut).
4. Ouvrir une pull request. La vérification GitHub (`.github/workflows/regles.yml`) refait ces contrôles, et Vercel crée une page d'essai.

## Points d'accroche

Les règles appellent quelques fonctions que chaque gabarit définit à sa façon :

- `render()` : redessiner (ne fait rien sur le serveur) ;
- `onToss(u, p, k)` : animation du lancer de grenade (page web seulement) ;
- `noteCause(c)`, `onKill(u)` : statistiques d'élimination (moteur du cerveau seulement) ;
- `groundPanel`, `shotRange`, `showLedger`, `aiStep` : affichage et IA de secours, propres à chaque gabarit.

## Historique

Avant le 12 décembre 2026, les règles étaient copiées dans les trois fichiers et modifiées au build par remplacement de texte. Ces scripts sont rangés dans `archives/build-avant-centralisation/`. La sortie de production de cette époque est conservée dans `site/build-reference/`. Les parties de référence ont été enregistrées sur cette sortie : le passage à la source unique n'a changé aucune règle.
