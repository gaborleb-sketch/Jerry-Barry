# État partagé du projet

Mis à jour le 12 décembre 2026.

## Maintenant

- Le site web est publié sur Vercel et son code/documentation sont dans le dépôt GitHub public.
- L'interface actuelle est une page web monolithique qui dessine la grille 17 × 17 en HTML/CSS.
- L'IA PyTorch est un projet local distinct. Les poids entraînés ne sont pas dans GitHub.
- La récupération des sources serveur Vercel complètes reste une étape séparée, décrite dans `docs/ETAT-DU-TRANSFERT.md`.

## Règles du 12 décembre (déployées en production)

- Déploiement Vercel de production dpl_9NReC2A3wGWf7KWudsB46KpmHPPn. L'ancien déploiement de référence reste disponible : dpl_EmdzfL5gmrCMt3u2Tdk4mZyH9QXx.
- Les règles sont appliquées au build par `site/regles1212.cjs`, qui s'exécute après `harmonise.cjs` et `equilibrage.cjs`. Il corrige `public/index.html`, `public/omega-410-worker.js` et `lib/engine.js`, avec des vérifications strictes.
- `harmonise.cjs`, `equilibrage.cjs` et `balance.cjs` sont déployés sur Vercel mais ne sont pas encore dans ce dépôt. Un redéploiement depuis `main` sans eux échouerait ou perdrait l'équilibrage.
- Contenu : bouclier total sur ses 3 directions (sauf feu sous ses pieds et grenade derrière lui), chiens à 0 € et Nonos à 3 chiens, Minigun à 500 € avec paliers 1-2-3 conservés, Double à 2 dégâts en surveillance, feu du lance-flammes qui ignore l'armure, AWP bloquée seulement par un ennemi adjacent, tir à travers les alliés.
- L'IA Rust (« cerveau ») applique les mêmes règles, vérifiée contre le moteur JS (0 différence). Elle est en local, hors dépôt.

## Décision de direction

Le propriétaire souhaite améliorer l'aspect visuel et les outils de création de map sans quitter le web. La piste acceptée est Phaser + TypeScript pour le rendu et Tiled pour composer les cartes. Aucune migration n'a encore été codée.

## Prochaine tranche proposée

1. Inventorier l'interface actuelle entre rendu, commandes, état et moteur de règles.
2. Définir un format de map JSON qui préserve exactement la grille et les règles existantes.
3. Créer une scène Phaser de démonstration qui affiche une map actuelle et les unités; ne pas encore remplacer la partie publiée.
4. Comparer les règles et le rendu sur un scénario fixe avant d'étendre la migration.

Mettre cette page à jour après chaque changement de statut, décision ou livraison importante afin que chaque agent retrouve rapidement le contexte.
