# Sources du site

`public/index.html` et `public/omega-410-worker.js` sont des copies du contenu compilé et servi par le déploiement de production de référence du 12 décembre 2026. Leur empreinte diffère des identifiants Vercel source parce que `harmonise.cjs` applique les ajustements au build.

Fichiers sources vérifiés au 12 décembre : `lib/engine.js`, `lib/bridge.js`, `package.json`, `vercel.json`, les six images statiques. Les autres sources de production sont listées dans `docs/ETAT-DU-TRANSFERT.md`. Utiliser le script d’export Vercel avant de compiler ou déployer une version complète.

L’interface seule peut être examinée avec un serveur HTTP local. Les salons demandent les API, WebSocket, variables Vercel et Vercel Blob. Ne publie pas une version construite avec un `site/` incomplet.
