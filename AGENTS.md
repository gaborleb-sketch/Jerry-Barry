# Consignes pour les agents de code

Avant toute intervention, lire `docs/PROJECT-CONTEXT.md`, `docs/PROJECT-STATUS.md` et `docs/DECISIONS.md`, puis vérifier l'état Git et les derniers commits.

## Coordination

- GitHub est la source de vérité commune. Une conversation ou des changements non commités dans un autre outil ne sont pas visibles ici.
- Travailler sur une branche dédiée, par exemple `codex/nom-de-tache` ou `claude/nom-de-tache`. Ne pas modifier directement `main`.
- Avant de coder, récupérer le dernier `main` et vérifier qu'aucune branche ne modifie les mêmes fichiers.
- Après le travail, pousser la branche et ouvrir une pull request. Ne pas fusionner dans `main` sans demande explicite de Gabin.
- Dans la pull request, décrire les changements, les vérifications exécutées et les points restant à faire.
- Mettre à jour `docs/PROJECT-STATUS.md` et `docs/DECISIONS.md` quand l'état ou une décision de projet change.

## Jeu et architecture

- Ne pas réécrire les règles en parallèle dans l'interface : le moteur de règles partagé doit rester la référence pour le jeu et l'entraînement.
- La direction retenue est une migration progressive de l'affichage du jeu web vers Phaser + TypeScript, avec des cartes éditables dans Tiled. Cette migration n'est pas encore implémentée.
- Conserver le jeu accessible dans le navigateur et le déploiement Vercel pendant la migration. Ne pas remplacer le moteur de règles ni déployer en production sans instruction explicite.
- Lire `docs/ETAT-DU-TRANSFERT.md` avant de travailler sur les sources Vercel : l'export actuel du dépôt ne contient pas encore tous les fichiers serveur bruts.
- Ne jamais ajouter au dépôt public de secrets Vercel, variables d'environnement, mots de passe, poids/checkpoints IA ou données de parties personnelles.
