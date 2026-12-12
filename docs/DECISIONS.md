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
