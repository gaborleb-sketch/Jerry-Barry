# Décisions du projet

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

## 13 décembre — Effets de combat côté navigateur

La vue consomme une seule fois chaque objet événement. Elle regroupe les pertes par case et par lot de rendu, avec le détail armure et PV si les deux états existent. Les minuteries d'affichage restent indépendantes du moteur.
