# Sources du site

Ce dossier contient les 18 sources brutes du déploiement de production `dpl_9NReC2A3wGWf7KWudsB46KpmHPPn` (règles du 12 décembre). Chaque fichier a été téléchargé par l'API Vercel et vérifié contre son identifiant Vercel (SHA-1).

## Build

Vercel lance `buildCommand` de `vercel.json` :

1. `harmonise.cjs` (appelle `balance.cjs`) : chronos, économie, mallette, équilibrage du 8 décembre.
2. `equilibrage.cjs` : lance-roquettes 500 €, Molotov sur 4 cases.
3. `regles1212.cjs` : règles du 12 décembre.

Ces scripts **modifient sur place** `public/index.html`, `public/omega-410-worker.js` et `lib/engine.js`, par remplacement de texte. Il ne faut donc jamais les lancer sur une copie déjà compilée, ni enregistrer dans Git des fichiers déjà passés par le build.

## Vérifier le build

```bash
node outils/verifier-build.cjs
```

Le script copie `site/` dans un dossier temporaire, lance le build et compare le résultat à `build-reference/` (`index.html`, `omega-410-worker.js`, `engine.js`). Les copies `*-8-decembre.*` sont les fichiers servis avant les règles du 12 décembre.

## Lancer en local

L'interface seule peut être examinée avec un serveur HTTP sur `build-reference/` ou sur la sortie d'un build. Les salons en ligne demandent les API, `BLOB_READ_WRITE_TOKEN` et Vercel Blob : utiliser une page d'essai (Preview) avec un stockage Blob de test, jamais celui de la production.
