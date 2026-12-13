# Décisions du projet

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

## 13 décembre 2026 — Choix de l’adversaire en solo

- Oméga est proposé en facile et le Cerveau Rust en normal.
- Le Cerveau et ses poids de styles sont compilés en WebAssembly et s’exécutent dans un worker du navigateur. Les achats, le placement et les actions sont appliqués par le moteur du site.
- Le navigateur explore les mêmes candidats que le programme local par défaut (60, 32, 30). La recherche s’exécute sur un cœur dans le worker.
