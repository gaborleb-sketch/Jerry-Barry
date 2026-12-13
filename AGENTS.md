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

- **Les règles du jeu sont écrites uniquement dans `site/regles/regles.js`.** Ne jamais recopier ou modifier une règle ailleurs (gabarits `site/gabarits/`, cerveau, nouvel affichage). Lire `site/regles/LISEZMOI.md` avant d'y toucher.
- Après tout changement de règles : `cd site && npm test` (80 parties de référence). Pour un changement voulu, régénérer la référence (`node tests/parties-reference.mjs generer`) dans la même pull request.
- L'IA Rust `cerveau/` : ses tables (armes, prix, zones, véhicules, caisses) sont générées depuis `regles.js` à la compilation. Un changement de *mécanique* doit aussi être recopié dans `cerveau/src/engine.rs` ; `cd cerveau && cargo build --release && node js/regles.cjs && node js/verifier.cjs` doit afficher 0 différence. La vérification GitHub (`.github/workflows/regles.yml`) refait ces contrôles.
- Le dépôt est public : tout agent (Claude, ChatGPT/Codex…) peut lire les règles à l'adresse https://github.com/gaborleb-sketch/Jerry-Barry/blob/main/site/regles/regles.js.
- La direction retenue est une migration progressive de l'affichage du jeu web vers Phaser + TypeScript, avec des cartes éditables dans Tiled. Cette migration n'est pas encore implémentée.
- Conserver le jeu accessible dans le navigateur et le déploiement Vercel pendant la migration. Ne pas remplacer le moteur de règles ni déployer en production sans instruction explicite.
- Le projet Vercel est relié au dépôt : toute fusion dans `main` part en production.
- Ne jamais ajouter au dépôt public de secrets Vercel, variables d'environnement, mots de passe, poids/checkpoints IA ou données de parties personnelles.
