# Journal du projet : Jerry contre Barry

Dernière mise à jour : samedi 12 décembre 2026, 18 h 45.
Pour reprendre dans une nouvelle conversation : envoie ce fichier (ou tout `cerveau.zip`) et dis « on continue ».

## 1. Le jeu en bref
- Jeu de plateau CS:GO x échecs : grille 17 x 17, tour par tour, aucun hasard, 5 contre 5, 2 actions par tour.
- Bombe à poser et à désamorcer, armes, objets, chiens, molotovs. Manche gagnée par élimination ou par la bombe.
- BO5 : premier à 3 manches. Chaque manche a 3 phases : achats, déploiement, combat.
  Les achats et le déploiement restent secrets jusqu'au combat.
- Équipes : Jerry (J, toi) et Barry (B, l'IA).

## 2. Règles actuelles (au 12 décembre, après équilibrage)
| Arme | Dégâts | Portée | Déplacement | Prix |
|---|---|---|---|---|
| Pistolet | 1 | 3 | 3 | 0 |
| Pompe | 2 | 2 | 3 | 350 |
| Assaut | 1 (rafale 3) | 4 | 3 | 300 |
| Nonos | 1 | 1 | 3 | 350 (amène 3 chiens, déplacement 4) |
| Roquettes | 2 (zone) | 3 | 2 | 500 |
| AWP | 2 | 8 | 2 | 500 |
| Double | 1 | 3 | 3 | 200 |
| Flammes | 1 | 3 | 3 | 300 |
| Bouclier | 1 | 1 | 3 | 300 |
| Minigun | 1, 2, puis 3 | 3 | 2 | 500 |

Armures : Légère 100, Lourde 250. Accessoires : Explosive 50, Fumigène 50, Flashbang 50, Molotov 100, Kit 50, Chaussures rapides 150.

Décisions du 12 décembre :
- **Bouclier** : bloque absolument tous les dégâts qui viennent des 3 directions protégées (tirs, couteau, explosions, roquettes, tir du lance-flammes, morsures).
  Il ne bloque PAS le feu au sol sous ses pieds, ni une grenade posée derrière lui.
- **Chiens** : 3 par Nonos. Tuer un chien rapporte 0 € à l'adversaire.
- **Minigun** : 500 €. Les dégâts montent à 1, 2 puis 3 et ne retombent plus quand l'unité bouge. Le palier repart de 1 à chaque manche, à l'achat ou quand l'arme change de main.
- **Double pistolet** : 2 dégâts quand il tire en surveillance.
- **Lance-flammes** : le feu (le tir et la traînée) ignore l'armure. Il dure toujours 2 tours.
- **AWP** : elle ne tire pas si un ennemi est adjacent (les 8 cases autour d'elle) ; à 2 cases ou plus, elle tire.
- **Tir à travers les alliés** : un allié ne bloque pas la ligne de tir et n'est jamais touché. Un ennemi arrête toujours le tir. Les chiens alliés ne bloquent pas non plus.
- Argent : élimination +50 € (+75 € dès la manche 2), couteau +150 € (+225 €), chien 0 €.

## 3. Où est quoi (dossier `cerveau`)
- `src/` : le cerveau en Rust (moteur de règles `engine.rs`, IA `ai.rs`, économie et styles `econ.rs`, serveur `main.rs`).
- `js/` : moteur JavaScript d'entraînement (`engine.cjs`), vérification (`verifier.cjs`), tests des règles (`regles.cjs`), matchs contre Omega (`match.cjs`), bench des styles (`styles.cjs`), serveur de jeu local (`jouer.cjs`).
- `site/` : version locale du site avec Barry joué par le cerveau (`JOUER.bat`).
- `site_en_ligne/` : ancienne version des fichiers du site (périmée, voir section 7).
- `styles.txt` : poids des styles d'armes (recalculé avec les règles du 12 décembre).
- `parties/` : tes parties enregistrées (`partie-*.jsonl`).
- `LISEZMOI.txt` : mode d'emploi détaillé.

## 4. Comment lancer
1. Dézipper `cerveau.zip` dans `C:\JerryBarryIA\cerveau`.
2. Fermer tout ancien serveur : `Stop-Process -Name cerveau,node -Force -ErrorAction SilentlyContinue`.
3. Dans le dossier : `cargo build --release` (il faut voir « Finished »).
4. `JOUER.bat`, puis Ctrl+F5 dans le navigateur.
5. Les parties sont enregistrées dans `parties\`. Les envoyer pour analyse.

Vérifications : `node js\verifier.cjs` (Rust contre JavaScript, doit donner 0 différence), `node js\regles.cjs` (24 tests de règles), `node js\empreinte.cjs verifier` (niveau normal inchangé), `node js\match.cjs 20` (cerveau contre Omega).

## 5. Ce que fait le cerveau
- Plan de jeu, économie (économiser ou tout dépenser), explications de ses choix.
- 10 styles d'armes (équilibre, pompe, assaut, awp, chiens, double, minigun, roquettes, blindage, pistolets et grenades), choisis à chaque manche selon leur taux de victoire et ce que l'adversaire porte.
- Chrono virtuel : Barry sent une urgence même quand le vrai chrono bouge peu.
- Kit de désamorçage placé au centre ou réparti sur les 2 sites.
- Il ne connaît jamais les achats ni le placement actuels de l'adversaire, seulement son équipement et son argent de début de manche.

## 6. Résultats
- Contre Omega : cerveau 14 matchs sur 14 avec les nouvelles règles (10 + 4).
- Contre toi : 3-0, 3-0, puis 3-2 (première fois que Barry prend des manches, avec les nouveaux styles).
- Bench des styles (nouvelles règles, 45 parties, une par paire) : le blindage domine (9 sur 9), le Nonos reste très faible (1 sur 9), la Pompe aussi (1 sur 9). Échantillon petit : relancer `node js\styles.cjs 2 8 24,12,12 2` sur le PC pour plus de précision.

## 7. Site en ligne (Vercel) et GitHub
- Projet : `jerry-contre-barry-online`, équipe `gaborleb-3168`, adresse https://jerry-contre-barry-online.vercel.app.
- Les règles du 12 décembre SONT EN LIGNE (déploiement de production dpl_9NReC2A3wGWf7KWudsB46KpmHPPn, le 12/12 au soir). Ancienne version de secours : dpl_EmdzfL5gmrCMt3u2Tdk4mZyH9QXx.
- Méthode : un script de build `regles1212.cjs` (dans le dépôt, `site/`) s'exécute après `harmonise.cjs` et `equilibrage.cjs` et corrige `public/index.html`, `public/omega-410-worker.js` et `lib/engine.js` (moteur du multijoueur).
- Dépôt GitHub : https://github.com/gaborleb-sketch/Jerry-Barry (public). PR n°1 = `regles1212.cjs` et `vercel.json`. Les scripts `harmonise.cjs`, `equilibrage.cjs`, `balance.cjs` ne sont que sur Vercel : ne pas redéployer depuis `main` sans eux.
- Le dossier `cerveau/` du dépôt contient cette IA (sans `target/` ni `parties/`). Les consignes pour les agents sont dans `AGENTS.md` et `CLAUDE.md` à la racine du dépôt.
- `site_en_ligne/` ici est périmé : le vrai site se construit depuis le dépôt et le script de build.

## 8. À faire
1. ~~Récupérer les scripts de build depuis Vercel, relier Vercel à GitHub~~ (fait le 12 décembre).
2. ~~Un seul moteur de règles partagé~~ (fait le 12 décembre, voir section 10).
3. Buff supplémentaire pour le Nonos (il reste très faible malgré 3 chiens). Idées : chiens à 5 de déplacement, chiens qui gardent la bombe, chiens immunisés à la fumée et au flash.
4. Réduire la passivité de Barry en défense (tours passés) et ne pas acheter de Minigun quand ses chances sont faibles.
5. Équilibrage possible : blindage dominant (Lourde 300 € ou déplacement réduit ?), Pompe faible.
6. Refonte graphique et lisibilité (Phaser + TypeScript, à côté de l'ancien site), quand tu donneras le go : bombe, kits et armes au sol bien visibles, liste « Au sol », badge de dégâts du Minigun (visible aussi sur l'ennemi).
7. Rejouer une partie complète avec la dernière version et envoyer le fichier de partie pour analyse.

## 8 bis. Niveau difficile (13 décembre 2026)
- Objectif : un niveau « cerveau difficile », le plus fort possible, sans changer le niveau normal actuel, qui sert de référence.
- PC : Ryzen 7 9800X3D (8 cœurs, SMT désactivé), 31 Go de mémoire, RTX 5080 16 Go, Rust 1.100.
- Étape 1 faite (branche `claude/cerveau-difficile`) : le code de l'IA est rangé en deux niveaux, `src/normal/` (gelé) et `src/difficile/` (copie de départ). `cerveau serve` = normal, `cerveau serve difficile` = difficile.
- Gel vérifié : `node js\empreinte.cjs verifier` rejoue 296 demandes enregistrées (4 parties contre Omega) ; l'ancien exécutable et le nouveau donnent exactement les mêmes réponses, et changer un seul poids du normal (0,25 → 0,26) est détecté.
- Étape 2 faite (branche `claude/arene`) : arène `node js\arene.cjs` (voir l'en-tête du fichier), copie rapide exacte du normal pour l'arène, recherche du difficile 6 fois plus rapide à décisions égales, recherche à 3 tours optionnelle, réglage automatique `node js\reglage.cjs`, `JOUER-DIFFICILE.bat`.
- Tes parties enregistrées : tu as gagné les 4 (3-0, 3-0, 3-2). Les plus grosses erreurs d'estimation de Barry arrivent après avoir posé la bombe (il croit tenir la case, tu désamorces ou tu l'élimines un par un).
- Mesures : Omega est trop faible pour juger (normal 8/8). Recherche 2 fois plus large +72 Elo (± 100), recherche à 3 tours −28 Elo (48 parties chacune).
- Étape 3 commencée : réglage automatique (500 essais) → poids gravés dans le difficile : +181 Elo contre le normal (200 parties). Avec la recherche 2 fois plus large (120,64,60) : 89 matchs gagnés sur 100, +356 Elo. `JOUER-DIFFICILE.bat` utilise maintenant cette réflexion large (la recherche à 3 tours, moins bonne, n'est plus utilisée).
- Changements de poids marquants : matériel ×1,55, menace ×0,34, tours_pose ×1,4, retake ×1,37, groupe ×1,5, pv ×1,37, armure ×1,25, corps ×0,78, couverture ×0,75, verrou ×0,83.
- Étapes suivantes (anciennes) : arène avec score Elo, recherche plus profonde, défauts connus (passivité en défense, Minigun), réglage automatique de l'évaluation, réseau de neurones plus tard (RTX 5080).

## 9. Règles de travail convenues
- Aucune modification de la production sans ton accord ; travail sur des branches et des pull requests, sans fusionner dans `main` sans ton accord.
- Chaque changement de règle est fait une seule fois, dans `site/regles/regles.js`. Une mécanique nouvelle est aussi recopiée dans `src/engine.rs`, puis vérifiée (0 différence).
- Ce journal est mis à jour à chaque série de changements.

## 10. Règles centralisées (12 décembre 2026)
- Les règles sont écrites une seule fois dans `site/regles/regles.js` (dépôt GitHub). Le site, Omega, le serveur des salons et le cerveau les utilisent.
- `js/engine.cjs` charge maintenant `regles.js` dans `js/gabarit-moteur.cjs`. `build.rs` génère les tables Rust (armes, prix, armures, économie, zones, véhicules, caisses) depuis `regles.js` à chaque compilation.
- Le dossier `cerveau` doit donc rester dans le dépôt, à côté de `site` (git clone ou Download ZIP du dépôt entier).
- Les variantes de règles d'entraînement (Molotov, prix des roquettes) sont supprimées : on n'entraîne que sur les règles officielles.
- `JOUER.bat` sert la page construite depuis `site/gabarits` avec la boîte « CERVEAU — pourquoi » ; l'ancienne copie `site/index.html` du cerveau est supprimée.
- Vérifications faites : parties générées identiques avant/après (graines 7 et 11), statistiques d'entraînement identiques, moteur Rust 0 différence, 1 match cerveau–Omega 3-1. GitHub refait `cargo build`, `js/regles.cjs` et `js/verifier.cjs` à chaque push.
