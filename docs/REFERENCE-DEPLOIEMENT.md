# Référence du déploiement web

Référence observée le 12 décembre 2026.
Projet Vercel : `jerry-contre-barry-online`.
Déploiement : `dpl_EmdzfL5gmrCMt3u2Tdk4mZyH9QXx`.
Domaine public : https://jerry-contre-barry-online.vercel.app

## Origine et empreintes des fichiers bruts

L’API Vercel liste les sources sous `src/`. Chaque valeur à droite est l’identifiant de fichier retourné pour ce déploiement.

| Source brute | Identifiant Vercel |
| --- | --- |
| `src/api/realtime.js` | `4d8c7b0410e27499ed98386e0a310031fe053bac` |
| `src/api/room.js` | `a5fbec2964bf60e039affe8ca820aeb6592749e5` |
| `src/balance.cjs` | `e967b9c4b336949e47c645d0d083995f614f02c2` |
| `src/equilibrage.cjs` | `b81bf8f933a2e58441c70e2bba22bc9ee39234e3` |
| `src/harmonise.cjs` | `0c19df8ae0798656341b2c5105144ea1f81768ca` |
| `src/lib/bridge.js` | `94468c89db4ab967e0514110f21403fceac3b45a` |
| `src/lib/engine.js` | `cd217c185635617b5b16b4fd6a97f4ed2c2022ae` |
| `src/package.json` | `9c7b3ec7634df53767cfefe4d6c8c35697a6286c` |
| `src/public/car.svg` | `7ead5b50041479a7052cfb211d95608434b4ead0` |
| `src/public/crate.svg` | `259f3e07d7ad8c641ca05358b23b785fe4c89f3f` |
| `src/public/hangar.svg` | `c318447d9272c2bd998f232f3acb2ed441325507` |
| `src/public/icon.png` | `f1b66b97191f0de20accf63b9142c09c2b9e1010` |
| `src/public/index.html` | `ba1d07708142da466222984fad3959a6e8193c49` |
| `src/public/omega-410-worker.js` | `a8cb162b6919593eccbebf857ef8753c71960159` |
| `src/public/truck.svg` | `51df8f8a820dae17bf015753758e960a4eff8842` |
| `src/public/van.svg` | `edb3cda740ab3ef855f1870fbb9f178b6f974399` |
| `src/vercel.json` | `9a391b4d6328b561e194750f79b422d8befb44f3` |

## Copie compilée disponible ici

Les deux fichiers ci-dessous ont été téléchargés par URL HTTPS depuis le domaine public Vercel. Ils représentent le contenu servi au navigateur, après compilation et ajustements.

| Copie du dépôt | SHA-256 |
| --- | --- |
| `site/build-reference/index-8-decembre.html` | `a2f2add3d90526b41c9ec7db50fe5f0af9351249fa1839f7ffe78591c936d792` |
| `site/build-reference/omega-410-worker-8-decembre.js` | `673fbf402b786ee6d929470150e0cdc8d107be9ab6ce2f2477e841f4cdba9af2` |

Les empreintes SHA-256 décrivent les copies compilées locales. Les identifiants Vercel identifient les sources brutes. Ils ne sont pas interchangeables.

## Écart entre sources et build

Le HTML servi inclut le jeu et ses styles/scripts. Le worker servi inclut la logique Oméga. Le build modifie le contenu de certains fichiers. Pour reconstruire le déploiement, il faut toutes les sources, notamment les deux API, les trois scripts de compilation/règles et le moteur serveur. Récupère-les avec `outils/exporter_sources_vercel.py`, puis utilise un projet Preview avec un stockage Blob de test.

## Mise à jour du 12 décembre 2026 (règles du 12 décembre)

Production : `dpl_9NReC2A3wGWf7KWudsB46KpmHPPn`, 18 sources (ajout de `src/regles1212.cjs` `2675728f0a64abeb5ebfffa3e9d04bf5c9461d16`; `src/vercel.json` devient `f803d9c4222b7fd0e75a2d31c8029449db04b8cd`). Les autres identifiants ci-dessus sont inchangés. Les sources brutes sont dans `site/`, la sortie du build dans `site/build-reference/` :

| Sortie de build | SHA-256 |
| --- | --- |
| `site/build-reference/index.html` | `d55e981b96737f7932eb95a11fa8cb874cb07ad023e28c6e669b98dd71f2601f` |
| `site/build-reference/omega-410-worker.js` | `da8222b0287950396647969b7be90969edc3294889654f14244b83e25a30dfae` |
| `site/build-reference/engine.js` | `0bb2812fb0099c5709104cef52d45d3f5c142b4d77b3eb287f37cc829c8e694b` |
