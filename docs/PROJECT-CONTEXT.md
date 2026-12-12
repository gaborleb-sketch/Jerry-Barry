# Contexte commun du projet

Dernière mise à jour : 12 décembre 2026.

## Objectif

Jerry contre Barry est un jeu tactique au tour par tour sur grille, inspiré des jeux de pose tactique. Le projet comprend le jeu jouable en ligne, ses règles, un mode spectateur et une IA locale entraînée séparément avec PyTorch.

## État actuel du site

- URL publique : https://jerry-contre-barry-online.vercel.app
- Code et transfert : https://github.com/gaborleb-sketch/Jerry-Barry
- Le site publié utilise principalement `public/index.html`, avec une grille HTML/CSS de 17 × 17 et du JavaScript intégré.
- Le dépôt conserve une copie du site servi, des sources disponibles, les règles, les documents de transfert et les scripts IA.
- Voir `docs/ETAT-DU-TRANSFERT.md` pour les limites connues des sources Vercel et les prochaines étapes d'export.

## Direction technique convenue

Faire évoluer progressivement le jeu web vers une présentation 2D plus riche. Phaser + TypeScript est la piste retenue pour le rendu, les contrôles, les effets et les animations. Tiled est envisagé pour créer les cartes et exporter leurs données. Le moteur de règles doit rester séparé du rendu afin que le jeu web et l'entraînement IA appliquent les mêmes règles.

Cette direction ne signifie pas que la migration a commencé : avant de modifier le jeu, faire l'inventaire des règles et des interfaces consommées par le moteur, puis proposer une première tranche limitée et réversible.

## Invariants

1. Une seule implémentation de référence des règles du jeu.
2. Les données de map décrivent terrain, obstacles, sites et déploiement; elles ne contiennent pas de logique de règles dupliquée.
3. Le rendu peut changer sans changer les règles et les sauvegardes de parties.
4. Les secrets, checkpoints d'entraînement et replays locaux restent hors du dépôt public.
5. Toute fonctionnalité en ligne doit être vérifiée en développement avant une mise en production.
