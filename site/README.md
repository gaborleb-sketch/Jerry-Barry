# Site Jerry contre Barry

Ce dossier est celui que Vercel déploie (Root Directory `site`).

## Les règles

Les règles du jeu sont écrites **une seule fois**, dans `regles/regles.js`. Mode d'emploi : `regles/LISEZMOI.md`.

## Build

Vercel lance `node construire.cjs` (voir `vercel.json`). Ce script insère `regles/regles.js` dans les gabarits de `gabarits/` et produit :

- `public/index.html` : la page de jeu ;
- `public/omega-410-worker.js` : l'IA Omega du navigateur ;
- `lib/engine.js` : le moteur du serveur des salons en ligne (`api/room.js`).

Ces trois fichiers sont générés et ne sont pas enregistrés dans Git.

## Tester

```bash
npm test
```

Reconstruit le site puis rejoue 80 parties de référence (`tests/parties-reference.mjs`) et signale tout écart de règles.

`build-reference/` contient la sortie exacte de l'ancienne production (12 décembre 2026), avant la centralisation. Les anciens scripts de build sont dans `../archives/build-avant-centralisation/`.

## Lancer en local

Après `node construire.cjs`, servir `public/` avec un serveur HTTP pour jouer en local. Les salons en ligne demandent les API, `BLOB_READ_WRITE_TOKEN` et Vercel Blob : utiliser une page d'essai (Preview), qui a son propre stockage Blob de test, jamais celui de la production.

## Adversaires en solo

Vercel compile le Cerveau Rust pour le navigateur avec `bash construire-vercel.sh`.
Pour lancer la même compilation en local avec Rust et Node installés :

```sh
rustup target add wasm32-unknown-unknown
node construire-cerveau.cjs
node construire.cjs
```

Servez ensuite `public/` avec un serveur HTTP local. Le menu propose
**Oméga (facile)** et **Cerveau Rust (normal)**. Le worker charge le module WebAssembly
au démarrage d’une partie en normal. Les deux utilisent les règles du dépôt.
