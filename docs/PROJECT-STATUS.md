# État partagé du projet

Mis à jour le 12 décembre 2026.

## Maintenant

- Le site web est publié sur Vercel et son code/documentation sont dans le dépôt GitHub public.
- L'interface actuelle est une page web monolithique qui dessine la grille 17 × 17 en HTML/CSS.
- L'IA PyTorch est un projet local distinct. Les poids entraînés ne sont pas dans GitHub.
- La récupération des sources serveur Vercel complètes reste une étape séparée, décrite dans `docs/ETAT-DU-TRANSFERT.md`.

## Décision de direction

Le propriétaire souhaite améliorer l'aspect visuel et les outils de création de map sans quitter le web. La piste acceptée est Phaser + TypeScript pour le rendu et Tiled pour composer les cartes. Aucune migration n'a encore été codée.

## Prochaine tranche proposée

1. Inventorier l'interface actuelle entre rendu, commandes, état et moteur de règles.
2. Définir un format de map JSON qui préserve exactement la grille et les règles existantes.
3. Créer une scène Phaser de démonstration qui affiche une map actuelle et les unités; ne pas encore remplacer la partie publiée.
4. Comparer les règles et le rendu sur un scénario fixe avant d'étendre la migration.

Mettre cette page à jour après chaque changement de statut, décision ou livraison importante afin que chaque agent retrouve rapidement le contexte.
